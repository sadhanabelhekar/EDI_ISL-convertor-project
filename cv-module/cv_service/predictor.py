"""Real-time CV gesture prediction with confidence gating, debouncing, and v1/v2 support."""

from __future__ import annotations

import threading
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any
from types import SimpleNamespace

import numpy as np

from shared.config import (
    DUPLICATE_COOLDOWN_SECONDS,
    OSCILLATION_SUPPRESSION_SECONDS,
    SENTENCE_CONFIDENCE_THRESHOLD,
    SENTENCE_INACTIVITY_TIMEOUT_SECONDS,
    SEQUENCE_LENGTH,
    STABILITY_MIN_VOTES,
    STABILITY_WINDOW_SIZE,
    WORD_CONFIDENCE_THRESHOLD,
    WORD_V2_CONFIDENCE_THRESHOLD,
)
from shared.vocab_loader import normalize_cv_label_to_glosses
from .features_v2 import build_sequence_v2_features, normalize_word_v2_126
from .multimodal_features import (
    build_multimodal_sequence_features,
    normalize_multimodal_frame,
)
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
    recent_accepts: deque[tuple[str, float]] = field(
        default_factory=lambda: deque(maxlen=4)
    )
    hand_released_since_last: bool = True
    gloss_sequence: list[str] = field(default_factory=list)
    last_completed_glosses: list[str] = field(default_factory=list)
    sentence_frames: deque[np.ndarray] = field(
        default_factory=lambda: deque(maxlen=SEQUENCE_LENGTH)
    )
    multimodal_sentence_frames: deque[np.ndarray] = field(
        default_factory=lambda: deque(maxlen=SEQUENCE_LENGTH)
    )


def _top_k_predictions(classes: list[str], probs: np.ndarray, k: int = 3) -> list[dict[str, Any]]:
    top_indices = np.argsort(probs)[::-1][:k]
    return [
        {
            "label": str(classes[idx]) if idx < len(classes) else f"CLASS_{idx}",
            "confidence": round(float(probs[idx]), 4),
        }
        for idx in top_indices
    ]


class SignPredictor:
    """Stateful multi-session predictor for SignBridge v1 and v2 models."""

    def __init__(
        self,
        registry: ModelRegistry,
        inactivity_timeout: float | None = None,
        oscillation_suppression_seconds: float | None = None,
    ) -> None:
        self.registry = registry
        self.multimodal_extractor = None
        self._sessions: dict[str, SessionBuffer] = {}
        self._lock = threading.Lock()
        self._inactivity_timeout = (
            SENTENCE_INACTIVITY_TIMEOUT_SECONDS
            if inactivity_timeout is None
            else float(inactivity_timeout)
        )
        self._oscillation_window = (
            OSCILLATION_SUPPRESSION_SECONDS
            if oscillation_suppression_seconds is None
            else float(oscillation_suppression_seconds)
        )

    def _get_session(self, session_id: str) -> SessionBuffer:
        if session_id not in self._sessions:
            self._sessions[session_id] = SessionBuffer()
        return self._sessions[session_id]

    def reset_session(self, session_id: str = "default") -> None:
        with self._lock:
            self._sessions[session_id] = SessionBuffer()

    def set_gloss_sequence(self, glosses: list[str], session_id: str = "default") -> list[str]:
        with self._lock:
            session = self._get_session(session_id)
            session.gloss_sequence = [str(g).strip() for g in glosses if str(g).strip()]
            if session.gloss_sequence:
                session.last_accepted_at = time.monotonic()
            else:
                session.last_accepted_label = None
                session.last_accepted_at = 0.0
                session.recent_accepts.clear()
                session.recent_labels.clear()
            return list(session.gloss_sequence)

    def _maybe_finalize_sentence_on_inactivity(
        self, session: SessionBuffer, now: float
    ) -> tuple[bool, list[str]]:
        if (
            self._inactivity_timeout > 0
            and session.gloss_sequence
            and session.last_accepted_at > 0.0
            and (now - session.last_accepted_at) >= self._inactivity_timeout
        ):
            completed = list(session.gloss_sequence)
            session.last_completed_glosses = completed
            session.gloss_sequence = []
            session.recent_labels.clear()
            session.last_accepted_label = None
            session.last_accepted_at = 0.0
            session.recent_accepts.clear()
            session.hand_released_since_last = True
            return True, completed
        return False, []

    @staticmethod
    def _recent_accept_timestamp(session: SessionBuffer, label: str) -> float | None:
        for lbl, ts in reversed(session.recent_accepts):
            if lbl == label:
                return ts
        return None

    def get_gloss_sequence(self, session_id: str = "default") -> list[str]:
        with self._lock:
            return list(self._get_session(session_id).gloss_sequence)

    def _resolve_model_version(self, mode: str, requested: str | None) -> str:
        if requested in ("v1", "v2", "multimodal"):
            return requested
        if mode == "word" and self.registry.word_v2_model is not None:
            return "v2"
        if mode == "sentence" and self.registry.sentence_v2_model is not None:
            return "v2"
        return "v1"

    def predict_base64(
        self,
        image_b64: str,
        mode: str = "word",
        session_id: str = "default",
        reset_sequence: bool = False,
        model_version: str | None = None,
        confidence_threshold: float | None = None,
    ) -> dict[str, Any]:
        """Decode a base64 image frame and run inference."""
        frame_bgr = decode_base64_image(image_b64)
        return self.predict_frame(
            frame_bgr=frame_bgr,
            mode=mode,
            session_id=session_id,
            reset_sequence=reset_sequence,
            model_version=model_version,
            confidence_threshold=confidence_threshold,
        )

    def predict_frame(
        self,
        frame_bgr: np.ndarray,
        mode: str = "word",
        session_id: str = "default",
        reset_sequence: bool = False,
        model_version: str | None = None,
        confidence_threshold: float | None = None,
    ) -> dict[str, Any]:
        """Run MediaPipe hand detection and model prediction on a BGR frame."""
        resolved_version = self._resolve_model_version(mode, model_version)

        if resolved_version != "multimodal" and self.registry.landmark_extractor is None:
            raise RuntimeError(
                self.registry.errors.get(
                    "hand_landmarker", "MediaPipe HandLandmarker is not initialized."
                )
            )

        if reset_sequence:
            self.reset_session(session_id)

        if resolved_version == "multimodal":
            if self.multimodal_extractor is None:
                raise RuntimeError("Multimodal landmark extractor is not initialized.")
            multimodal = self.multimodal_extractor.extract_from_bgr(frame_bgr)
            extraction = SimpleNamespace(
                hand_detected=multimodal.hand_detected,
                num_hands=multimodal.num_hands,
                landmarks_norm=multimodal.hand_landmarks_norm,
                word_features=multimodal.features,
                sentence_features=multimodal.features,
                face_detected=multimodal.face_detected,
                pose_detected=multimodal.pose_detected,
                face_landmarks_norm=multimodal.face_landmarks_norm,
                pose_landmarks_norm=multimodal.pose_landmarks_norm,
            )
        else:
            extraction = self.registry.landmark_extractor.extract_from_bgr(frame_bgr)

        if mode == "sentence":
            return self._predict_sentence(
                extraction, session_id, resolved_version, confidence_threshold
            )
        if mode == "word":
            return self._predict_word(
                extraction, session_id, resolved_version, confidence_threshold
            )
        raise ValueError(f"Unsupported prediction mode: '{mode}'. Expected 'word' or 'sentence'.")

    def _predict_word(
        self,
        extraction: Any,
        session_id: str,
        model_version: str,
        confidence_threshold: float | None,
    ) -> dict[str, Any]:
        if model_version == "multimodal":
            model = self.registry.word_multimodal_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get(
                        "word_multimodal", "Multimodal word model is not loaded."
                    )
                )
            classes = list(self.registry.word_multimodal_metadata.get("classes") or [])
            threshold = (
                float(confidence_threshold)
                if confidence_threshold is not None
                else WORD_V2_CONFIDENCE_THRESHOLD
            )
        elif model_version == "v2":
            model = self.registry.word_v2_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get("word_v2", "v2 word model is not loaded.")
                )
            classes = list(
                self.registry.word_v2_metadata.get("classes")
                or getattr(model, "classes_", [])
            )
            threshold = (
                float(confidence_threshold)
                if confidence_threshold is not None
                else WORD_V2_CONFIDENCE_THRESHOLD
            )
        else:
            model = self.registry.word_rf_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get("word_rf", "Word Random Forest model is not loaded.")
                )
            classes = list(model.classes_)
            threshold = (
                float(confidence_threshold)
                if confidence_threshold is not None
                else WORD_CONFIDENCE_THRESHOLD
            )

        with self._lock:
            session = self._get_session(session_id)
            now = time.monotonic()
            sentence_boundary, completed_gloss_sequence = self._maybe_finalize_sentence_on_inactivity(
                session, now
            )

            def _word_response(
                *,
                hand_detected: bool,
                num_hands: int,
                landmarks_pixel: list[Any],
                raw_label: str | None,
                gloss: str | None,
                confidence: float,
                top_predictions: list[dict[str, Any]],
                accepted: bool,
                is_duplicate: bool,
                sequence_progress: dict[str, int],
                message: str,
            ) -> dict[str, Any]:
                return {
                    "success": True,
                    "mode": "word",
                    "model_version": model_version,
                    "hand_detected": hand_detected,
                    "num_hands": num_hands,
                    "landmarks_pixel": landmarks_pixel,
                    "face_landmarks_norm": getattr(extraction, "face_landmarks_norm", []),
                    "pose_landmarks_norm": getattr(extraction, "pose_landmarks_norm", []),
                    "raw_label": raw_label,
                    "gloss": gloss,
                    "confidence": confidence,
                    "top_predictions": top_predictions,
                    "accepted": accepted,
                    "is_duplicate": is_duplicate,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sentence_boundary": sentence_boundary,
                    "completed_gloss_sequence": list(completed_gloss_sequence),
                    "sequence_progress": sequence_progress,
                    "direct_sentence": None,
                    "message": message,
                }

            if not extraction.hand_detected or extraction.word_features is None:
                session.recent_labels.clear()
                session.hand_released_since_last = True
                return _word_response(
                    hand_detected=False,
                    num_hands=0,
                    landmarks_pixel=[],
                    raw_label=None,
                    gloss=None,
                    confidence=0.0,
                    top_predictions=[],
                    accepted=False,
                    is_duplicate=False,
                    sequence_progress={"current": 1, "required": 1},
                    message=(
                        "Pause boundary reached â€” previous sentence completed. Show your hand for the next sentence."
                        if sentence_boundary
                        else "No hand detected. Please show your hand clearly in the frame."
                    ),
                )

            if model_version == "multimodal":
                feat = normalize_multimodal_frame(
                    extraction.word_features
                ).reshape(1, -1)
            elif model_version == "v2":
                feat = normalize_word_v2_126(extraction.sentence_features).reshape(1, -1)
            else:
                feat = extraction.word_features.reshape(1, -1)

            probs = model.predict_proba(feat)[0]
            best_idx = int(np.argmax(probs))
            confidence = float(probs[best_idx])
            raw_label = str(classes[best_idx])
            mapped_glosses = normalize_cv_label_to_glosses(raw_label)
            primary_gloss = mapped_glosses[0] if mapped_glosses else raw_label
            top_preds = _top_k_predictions(classes, probs, k=3)

            if confidence < threshold:
                session.recent_labels.clear()
                return _word_response(
                    hand_detected=True,
                    num_hands=extraction.num_hands,
                    landmarks_pixel=extraction.landmarks_norm,
                    raw_label=raw_label,
                    gloss=primary_gloss,
                    confidence=round(confidence, 4),
                    top_predictions=top_preds,
                    accepted=False,
                    is_duplicate=False,
                    sequence_progress={"current": 1, "required": 1},
                    message=f"Low confidence ({confidence * 100:.0f}%). Hold the sign steady.",
                )

            same_as_last = session.last_accepted_label == raw_label
            within_cooldown = (now - session.last_accepted_at) < DUPLICATE_COOLDOWN_SECONDS
            if same_as_last and (within_cooldown or not session.hand_released_since_last):
                return _word_response(
                    hand_detected=True,
                    num_hands=extraction.num_hands,
                    landmarks_pixel=extraction.landmarks_norm,
                    raw_label=raw_label,
                    gloss=primary_gloss,
                    confidence=round(confidence, 4),
                    top_predictions=top_preds,
                    accepted=False,
                    is_duplicate=True,
                    sequence_progress={"current": 1, "required": 1},
                    message=f"Held '{primary_gloss}' (duplicate ignored).",
                )

            prev_accept_at = self._recent_accept_timestamp(session, raw_label)
            if (
                not same_as_last
                and prev_accept_at is not None
                and (now - prev_accept_at) < self._oscillation_window
            ):
                session.recent_labels.clear()
                return _word_response(
                    hand_detected=True,
                    num_hands=extraction.num_hands,
                    landmarks_pixel=extraction.landmarks_norm,
                    raw_label=raw_label,
                    gloss=primary_gloss,
                    confidence=round(confidence, 4),
                    top_predictions=top_preds,
                    accepted=False,
                    is_duplicate=True,
                    sequence_progress={"current": 1, "required": 1},
                    message=f"Suppressed rapid flicker back to '{primary_gloss}'.",
                )

            session.recent_labels.append(raw_label)
            trailing_streak = 0
            for lbl in reversed(session.recent_labels):
                if lbl == raw_label:
                    trailing_streak += 1
                else:
                    break

            if trailing_streak < STABILITY_MIN_VOTES:
                return _word_response(
                    hand_detected=True,
                    num_hands=extraction.num_hands,
                    landmarks_pixel=extraction.landmarks_norm,
                    raw_label=raw_label,
                    gloss=primary_gloss,
                    confidence=round(confidence, 4),
                    top_predictions=top_preds,
                    accepted=False,
                    is_duplicate=False,
                    sequence_progress={"current": trailing_streak, "required": STABILITY_MIN_VOTES},
                    message=f"Stabilizing sign '{primary_gloss}' ({trailing_streak}/{STABILITY_MIN_VOTES})...",
                )

            session.last_accepted_label = raw_label
            session.last_accepted_at = now
            session.recent_accepts.append((raw_label, now))
            session.hand_released_since_last = False
            session.recent_labels.clear()

            for tok in mapped_glosses:
                if not session.gloss_sequence or session.gloss_sequence[-1] != tok:
                    session.gloss_sequence.append(tok)

            return _word_response(
                hand_detected=True,
                num_hands=extraction.num_hands,
                landmarks_pixel=extraction.landmarks_norm,
                raw_label=raw_label,
                gloss=primary_gloss,
                confidence=round(confidence, 4),
                top_predictions=top_preds,
                accepted=True,
                is_duplicate=False,
                sequence_progress={"current": 1, "required": 1},
                message=f"Recognized: {primary_gloss}",
            )

    def _predict_sentence(
        self,
        extraction: Any,
        session_id: str,
        model_version: str,
        confidence_threshold: float | None,
    ) -> dict[str, Any]:
        if model_version == "multimodal":
            model = self.registry.sentence_multimodal_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get(
                        "sentence_multimodal", "Multimodal sentence model is not loaded."
                    )
                )
            classes = self.registry.sentence_multimodal_metadata.get("classes", [])
        elif model_version == "v2":
            model = self.registry.sentence_v2_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get("sentence_v2", "v2 sentence model is not loaded.")
                )
            classes = self.registry.sentence_v2_metadata.get("classes", [])
        else:
            model = self.registry.sentence_lstm_model
            if model is None:
                raise RuntimeError(
                    self.registry.errors.get("sentence_lstm", "Sentence LSTM model is not loaded.")
                )
            classes = self.registry.sentence_lstm_metadata.get("classes", [])

        threshold = (
            float(confidence_threshold)
            if confidence_threshold is not None
            else SENTENCE_CONFIDENCE_THRESHOLD
        )

        with self._lock:
            session = self._get_session(session_id)

            frame_buffer = (
                session.multimodal_sentence_frames
                if model_version == "multimodal"
                else session.sentence_frames
            )
            if extraction.hand_detected or len(frame_buffer) > 0:
                frame_buffer.append(extraction.sentence_features)

            buf_len = len(frame_buffer)
            if buf_len < SEQUENCE_LENGTH:
                return {
                    "success": True,
                    "mode": "sentence",
                    "model_version": model_version,
                    "hand_detected": extraction.hand_detected,
                    "num_hands": extraction.num_hands,
                    "landmarks_pixel": extraction.landmarks_norm,
                    "face_landmarks_norm": getattr(extraction, "face_landmarks_norm", []),
                    "pose_landmarks_norm": getattr(extraction, "pose_landmarks_norm", []),
                    "raw_label": None,
                    "gloss": None,
                    "confidence": 0.0,
                    "top_predictions": [],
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

            seq_arr = np.array(frame_buffer, dtype=np.float32)
            frame_buffer.clear()

            if not np.any(seq_arr != 0):
                return {
                    "success": True,
                    "mode": "sentence",
                    "model_version": model_version,
                    "hand_detected": False,
                    "num_hands": 0,
                    "landmarks_pixel": [],
                    "face_landmarks_norm": getattr(extraction, "face_landmarks_norm", []),
                    "pose_landmarks_norm": getattr(extraction, "pose_landmarks_norm", []),
                    "raw_label": None,
                    "gloss": None,
                    "confidence": 0.0,
                    "top_predictions": [],
                    "accepted": False,
                    "is_duplicate": False,
                    "gloss_sequence": list(session.gloss_sequence),
                    "sequence_progress": {"current": 0, "required": SEQUENCE_LENGTH},
                    "direct_sentence": None,
                    "message": "No hand motion detected in sequence.",
                }

            if model_version == "multimodal":
                model_input = build_multimodal_sequence_features(
                    seq_arr
                ).reshape(1, SEQUENCE_LENGTH, -1)
            elif model_version == "v2":
                model_input = build_sequence_v2_features(seq_arr).reshape(1, SEQUENCE_LENGTH, -1)
            else:
                model_input = seq_arr.reshape(1, SEQUENCE_LENGTH, -1)

            probs = model.predict(model_input, verbose=0)[0]
            best_idx = int(np.argmax(probs))
            confidence = float(probs[best_idx])
            predicted_sentence = (
                classes[best_idx] if best_idx < len(classes) else f"CLASS_{best_idx}"
            )
            top_preds = _top_k_predictions(classes, probs, k=3)
            accepted = confidence >= threshold

            return {
                "success": True,
                "mode": "sentence",
                "model_version": model_version,
                "hand_detected": extraction.hand_detected,
                "num_hands": extraction.num_hands,
                "landmarks_pixel": extraction.landmarks_norm,
                "face_landmarks_norm": getattr(extraction, "face_landmarks_norm", []),
                "pose_landmarks_norm": getattr(extraction, "pose_landmarks_norm", []),
                "raw_label": predicted_sentence,
                "gloss": predicted_sentence,
                "confidence": round(confidence, 4),
                "top_predictions": top_preds,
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

