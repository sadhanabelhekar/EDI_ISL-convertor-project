"""Real-time CV gesture prediction with confidence gating and debouncing."""

from __future__ import annotations

import threading
import time
from collections import Counter, deque
from dataclasses import dataclass, field
from typing import Any

import numpy as np

from shared.config import (
    DUPLICATE_COOLDOWN_SECONDS,
    SENTENCE_CONFIDENCE_THRESHOLD,
    SEQUENCE_LENGTH,
    STABILITY_MIN_VOTES,
    STABILITY_WINDOW_SIZE,
    WORD_CONFIDENCE_THRESHOLD,
)
from shared.vocab_loader import normalize_cv_label_to_glosses
from .landmarks import decode_base64_image
from .model_loader import ModelRegistry


@dataclass
class SessionBuffer:
    """Tracks per-session stability voting, duplicate suppression, and LSTM frame buffer."""

    recent_labels: deque[str] = field(
        default_factory=lambda: deque(maxlen=STABILITY_WINDOW_SIZE)
    )
    last_accepted_label: str | None = None
    last_accepted_at: float = 0.0
    hand_released_since_last: bool = True
    gloss_sequence: list[str] = field(default_factory=list)
    sentence_frames: deque[np.ndarray] = field(
        default_factory=lambda: deque(maxlen=SEQUENCE_LENGTH)
    )


class SignPredictor:
    """Stateful multi-session predictor for SignBridge word and sentence models."""

    def __init__(self, registry: ModelRegistry) -> None:
        self.registry = registry
        self._sessions: dict[str, SessionBuffer] = {}
        self._lock = threading.Lock()

    def _get_session(self, session_id: str) -> SessionBuffer:
        if session_id not in self._sessions:
            self._sessions[session_id] = SessionBuffer()
        return self._sessions[session_id]

    def reset_session(self, session_id: str = "default") -> None:
        with self._lock:
            self._sessions[session_id] = SessionBuffer()

    def get_gloss_sequence(self, session_id: str = "default") -> list[str]:
        with self._lock:
            return list(self._get_session(session_id).gloss_sequence)

    def predict_base64(
        self,
        image_b64: str,
        mode: str = "word",
        session_id: str = "default",
        reset_sequence: bool = False,
    ) -> dict[str, Any]:
        """Decode a base64 image frame and run inference."""
        frame_bgr = decode_base64_image(image_b64)
        return self.predict_frame(
            frame_bgr=frame_bgr,
            mode=mode,
            session_id=session_id,
            reset_sequence=reset_sequence,
        )

    def predict_frame(
        self,
        frame_bgr: np.ndarray,
        mode: str = "word",
        session_id: str = "default",
        reset_sequence: bool = False,
    ) -> dict[str, Any]:
        """Run MediaPipe hand detection and model prediction on a BGR frame."""
        if self.registry.landmark_extractor is None:
            raise RuntimeError(
                self.registry.errors.get(
                    "hand_landmarker", "MediaPipe HandLandmarker is not initialized."
                )
            )

        if reset_sequence:
            self.reset_session(session_id)

        extraction = self.registry.landmark_extractor.extract_from_bgr(frame_bgr)

        if mode == "sentence":
            return self._predict_sentence(extraction, session_id)
        if mode == "word":
            return self._predict_word(extraction, session_id)
        raise ValueError(f"Unsupported prediction mode: '{mode}'. Expected 'word' or 'sentence'.")

    def _predict_word(self, extraction: Any, session_id: str) -> dict[str, Any]:
        if self.registry.word_rf_model is None:
            raise RuntimeError(
                self.registry.errors.get("word_rf", "Word Random Forest model is not loaded.")
            )

        with self._lock:
            session = self._get_session(session_id)

            if not extraction.hand_detected or extraction.word_features is None:
                session.recent_labels.clear()
                session.hand_released_since_last = True
                return {
                    "success": True,
                    "mode": "word",
                    "hand_detected": False,
                    "num_hands": 0,
                    "landmarks_pixel": [],
                    "raw_label": None,
                    "gloss": None,
                    "confidence": 0.0,
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": 1, "required": 1},
                    "direct_sentence": None,
                    "message": "No hand detected. Please show your hand clearly in the frame.",
                }

            probs = self.registry.word_rf_model.predict_proba(
                extraction.word_features.reshape(1, -1)
            )[0]
            best_idx = int(np.argmax(probs))
            confidence = float(probs[best_idx])
            raw_label = str(self.registry.word_rf_model.classes_[best_idx])
            mapped_glosses = normalize_cv_label_to_glosses(raw_label)
            primary_gloss = mapped_glosses[0] if mapped_glosses else raw_label

            if confidence < WORD_CONFIDENCE_THRESHOLD:
                session.recent_labels.clear()
                return {
                    "success": True,
                    "mode": "word",
                    "hand_detected": True,
                    "num_hands": extraction.num_hands,
                    "landmarks_pixel": extraction.landmarks_norm,
                    "raw_label": raw_label,
                    "gloss": primary_gloss,
                    "confidence": round(confidence, 4),
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": 1, "required": 1},
                    "direct_sentence": None,
                    "message": f"Low confidence ({confidence * 100:.0f}%). Hold the sign steady.",
                }

            now = time.monotonic()

            # Suppress repeated detections of the same gesture while held or within cooldown
            same_as_last = session.last_accepted_label == raw_label
            within_cooldown = (now - session.last_accepted_at) < DUPLICATE_COOLDOWN_SECONDS
            if same_as_last and (within_cooldown or not session.hand_released_since_last):
                return {
                    "success": True,
                    "mode": "word",
                    "hand_detected": True,
                    "num_hands": extraction.num_hands,
                    "landmarks_pixel": extraction.landmarks_norm,
                    "raw_label": raw_label,
                    "gloss": primary_gloss,
                    "confidence": round(confidence, 4),
                    "accepted": False,
                    "is_duplicate": True,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": 1, "required": 1},
                    "direct_sentence": None,
                    "message": f"Held '{primary_gloss}' (duplicate ignored).",
                }

            session.recent_labels.append(raw_label)
            counts = Counter(session.recent_labels)
            top_voted, votes = counts.most_common(1)[0]

            if top_voted != raw_label or votes < STABILITY_MIN_VOTES:
                return {
                    "success": True,
                    "mode": "word",
                    "hand_detected": True,
                    "num_hands": extraction.num_hands,
                    "landmarks_pixel": extraction.landmarks_norm,
                    "raw_label": raw_label,
                    "gloss": primary_gloss,
                    "confidence": round(confidence, 4),
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": votes, "required": STABILITY_MIN_VOTES},
                    "direct_sentence": None,
                    "message": f"Stabilizing sign '{primary_gloss}' ({votes}/{STABILITY_MIN_VOTES})...",
                }

            # Accept gesture and append canonical gloss(es)
            session.last_accepted_label = raw_label
            session.last_accepted_at = now
            session.hand_released_since_last = False
            session.recent_labels.clear()

            for tok in mapped_glosses:
                if not session.gloss_sequence or session.gloss_sequence[-1] != tok:
                    session.gloss_sequence.append(tok)

            return {
                "success": True,
                "mode": "word",
                "hand_detected": True,
                "num_hands": extraction.num_hands,
                "landmarks_pixel": extraction.landmarks_norm,
                "raw_label": raw_label,
                "gloss": primary_gloss,
                "confidence": round(confidence, 4),
                "accepted": True,
                "is_duplicate": False,
                "gloss_sequence": list(session.gloss_sequence),
                "sequence_progress": {"current": 1, "required": 1},
                "direct_sentence": None,
                "message": f"Recognized: {primary_gloss}",
            }

    def _predict_sentence(self, extraction: Any, session_id: str) -> dict[str, Any]:
        if self.registry.sentence_lstm_model is None:
            raise RuntimeError(
                self.registry.errors.get("sentence_lstm", "Sentence LSTM model is not loaded.")
            )

        classes = self.registry.sentence_lstm_metadata.get("classes", [])
        with self._lock:
            session = self._get_session(session_id)

            if extraction.hand_detected:
                session.sentence_frames.append(extraction.sentence_features)
            elif len(session.sentence_frames) > 0:
                # Pad short pauses inside a signing sequence, but don't fill an empty buffer with zeros
                session.sentence_frames.append(extraction.sentence_features)

            buf_len = len(session.sentence_frames)
            if buf_len < SEQUENCE_LENGTH:
                return {
                    "success": True,
                    "mode": "sentence",
                    "hand_detected": extraction.hand_detected,
                    "num_hands": extraction.num_hands,
                    "landmarks_pixel": extraction.landmarks_norm,
                    "raw_label": None,
                    "gloss": None,
                    "confidence": 0.0,
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": buf_len, "required": SEQUENCE_LENGTH},
                    "direct_sentence": None,
                    "message": (
                        f"Collecting motion sequence ({buf_len}/{SEQUENCE_LENGTH} frames)..."
                        if extraction.hand_detected
                        else "No hand detected. Show hands to start sentence capture."
                    ),
                }

            seq_arr = np.array(session.sentence_frames, dtype=np.float32)
            # Clear buffer after inference so next sentence starts fresh
            session.sentence_frames.clear()

            if not np.any(seq_arr != 0):
                return {
                    "success": True,
                    "mode": "sentence",
                    "hand_detected": False,
                    "num_hands": 0,
                    "landmarks_pixel": [],
                    "raw_label": None,
                    "gloss": None,
                    "confidence": 0.0,
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": 0, "required": SEQUENCE_LENGTH},
                    "direct_sentence": None,
                    "message": "No hand motion detected in sequence.",
                }

            probs = self.registry.sentence_lstm_model.predict(
                seq_arr.reshape(1, SEQUENCE_LENGTH, -1), verbose=0
            )[0]
            best_idx = int(np.argmax(probs))
            confidence = float(probs[best_idx])
            predicted_sentence = (
                classes[best_idx] if best_idx < len(classes) else f"CLASS_{best_idx}"
            )

            accepted = confidence >= SENTENCE_CONFIDENCE_THRESHOLD
            return {
                "success": True,
                "mode": "sentence",
                "hand_detected": extraction.hand_detected,
                "num_hands": extraction.num_hands,
                "landmarks_pixel": extraction.landmarks_norm,
                "raw_label": predicted_sentence,
                "gloss": predicted_sentence,
                "confidence": round(confidence, 4),
                "accepted": accepted,
                "is_duplicate": False,
                "gloss_sequence": list(session.gloss_sequence),
                "sequence_progress": {"current": SEQUENCE_LENGTH, "required": SEQUENCE_LENGTH},
                "direct_sentence": predicted_sentence if accepted else None,
                "message": (
                    f"Recognized sentence: {predicted_sentence}"
                    if accepted
                    else f"Low confidence ({confidence * 100:.0f}%). Try signing again."
                ),
            }
