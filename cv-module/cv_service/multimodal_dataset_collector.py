"""Separate dataset collector for experimental hand + face + pose features."""

from __future__ import annotations

import json
import re
import time
from pathlib import Path
from typing import Any

import numpy as np

from shared.config import (
    MULTIMODAL_WORDS_DIR,
    MULTIMODAL_SENTENCES_DIR,
    MULTIMODAL_FEATURE_DIM,
    SEQUENCE_LENGTH,
)
from cv_service.multimodal_landmarks import MultimodalLandmarkExtractor


def _safe_name(value: str) -> str:
    name = re.sub(r"[^a-zA-Z0-9_-]+", "_", value.strip()).strip("_")
    if not name:
        raise ValueError("A valid label or sentence is required.")
    return name[:80]


class MultimodalDatasetCollector:
    """Collect multimodal recordings without mixing them with hand-only data."""

    def __init__(self, extractor: MultimodalLandmarkExtractor) -> None:
        self.extractor = extractor
        MULTIMODAL_WORDS_DIR.mkdir(parents=True, exist_ok=True)
        MULTIMODAL_SENTENCES_DIR.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def _take_id() -> str:
        return time.strftime("%Y%m%d_%H%M%S") + f"_{time.time_ns() % 1_000_000:06d}"

    def record_word_frames(
        self, label: str, frames: list[np.ndarray], signer: str = "default"
    ) -> dict[str, Any]:
        label = _safe_name(label)
        if not frames:
            raise ValueError("No frames were provided.")

        features = []
        face_count = 0
        pose_count = 0
        for frame in frames:
            result = self.extractor.extract_from_bgr(frame)
            if result.hand_detected:
                features.append(result.features.astype(np.float32))
                face_count += int(result.face_detected)
                pose_count += int(result.pose_detected)

        if not features:
            raise ValueError("No hand detections found; recording was not saved.")

        take_id = self._take_id()
        label_dir = MULTIMODAL_WORDS_DIR / label
        label_dir.mkdir(parents=True, exist_ok=True)
        arr = np.stack(features).astype(np.float32)
        np.save(label_dir / f"{take_id}.npy", arr)

        metadata = {
            "kind": "word",
            "label": label,
            "take_id": take_id,
            "signer": signer,
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "feature_dim": MULTIMODAL_FEATURE_DIM,
            "frames_received": len(frames),
            "frames_saved": len(features),
            "frames_with_face": face_count,
            "frames_with_pose": pose_count,
        }
        with open(label_dir / f"{take_id}.json", "w", encoding="utf-8") as fh:
            json.dump(metadata, fh, indent=2)
        return {"success": True, **metadata}

    def record_sentence_take(
        self, sentence: str, frames: list[np.ndarray], signer: str = "default"
    ) -> dict[str, Any]:
        sentence = sentence.strip()
        if not sentence or not frames:
            raise ValueError("A sentence and at least one frame are required.")

        extracted = [
            self.extractor.extract_from_bgr(frame)
            for frame in frames
        ]
        hand_count = sum(result.hand_detected for result in extracted)
        minimum = max(4, len(frames) // 3)
        if hand_count < minimum:
            raise ValueError(
                f"Insufficient hand detections: {hand_count}/{len(frames)}; "
                f"at least {minimum} are required."
            )

        arr = np.stack([r.features for r in extracted]).astype(np.float32)
        indices = np.linspace(0, len(arr) - 1, SEQUENCE_LENGTH).round().astype(int)
        sequence = arr[indices]

        slug = _safe_name(sentence)
        sentence_dir = MULTIMODAL_SENTENCES_DIR / slug
        sentence_dir.mkdir(parents=True, exist_ok=True)
        take_id = self._take_id()
        np.save(sentence_dir / f"{take_id}.npy", sequence)

        metadata = {
            "kind": "sentence",
            "sentence": sentence,
            "take_id": take_id,
            "signer": signer,
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "feature_dim": MULTIMODAL_FEATURE_DIM,
            "sequence_length": SEQUENCE_LENGTH,
            "frames_received": len(frames),
            "frames_with_hand": int(hand_count),
            "frames_with_face": int(sum(r.face_detected for r in extracted)),
            "frames_with_pose": int(sum(r.pose_detected for r in extracted)),
        }
        with open(sentence_dir / f"{take_id}.json", "w", encoding="utf-8") as fh:
            json.dump(metadata, fh, indent=2)
        return {"success": True, **metadata}
