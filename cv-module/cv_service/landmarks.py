"""MediaPipe HandLandmarker wrapper and feature extractors.

Preprocesses frames identically to stage4_extract_landmarks.py (63-dim raw
landmarks for word classification) and stage8_extract_sequences.py (126-dim
two-hand wrist-relative landmarks for sentence LSTM classification).
"""

from __future__ import annotations

import base64
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

from shared.config import HAND_LANDMARKER_TASK_PATH, SENTENCE_FEATURE_DIM, WORD_FEATURE_DIM


@dataclass
class LandmarkExtractionResult:
    """Extracted landmarks and features for a single image frame."""

    hand_detected: bool
    num_hands: int
    word_features: np.ndarray | None
    sentence_features: np.ndarray
    landmarks_norm: list[list[list[float]]]


def decode_base64_image(image_data: str) -> np.ndarray:
    """Decode a base64 (optionally data-URL prefixed) image into a BGR ndarray."""
    if not image_data or not isinstance(image_data, str):
        raise ValueError("Image payload is empty or not a string.")

    encoded = image_data.split(",", 1)[1] if "," in image_data else image_data
    try:
        raw_bytes = base64.b64decode(encoded, validate=True)
    except Exception as exc:
        raise ValueError(f"Invalid base64 image data: {exc}") from exc

    arr = np.frombuffer(raw_bytes, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        raise ValueError("Could not decode image bytes into a valid frame.")
    return frame


class HandLandmarkExtractor:
    """Thread-safe MediaPipe HandLandmarker extractor in IMAGE mode."""

    def __init__(self, model_path: Path = HAND_LANDMARKER_TASK_PATH) -> None:
        if not model_path.exists():
            raise FileNotFoundError(
                f"MediaPipe hand landmarker model missing at {model_path}"
            )
        base_options = mp_python.BaseOptions(model_asset_path=str(model_path))
        options = mp_vision.HandLandmarkerOptions(
            base_options=base_options,
            num_hands=2,
            running_mode=mp_vision.RunningMode.IMAGE,
            min_hand_detection_confidence=0.5,
            min_hand_presence_confidence=0.5,
        )
        self._detector = mp_vision.HandLandmarker.create_from_options(options)
        self._lock = threading.Lock()

    def extract_from_bgr(self, frame_bgr: np.ndarray) -> LandmarkExtractionResult:
        """Detect hands in a BGR frame and compute both word and sentence feature vectors."""
        if frame_bgr is None or frame_bgr.size == 0:
            raise ValueError("Empty frame passed to landmark extractor.")

        rgb_frame = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)

        with self._lock:
            result = self._detector.detect(mp_image)

        if not result.hand_landmarks:
            return LandmarkExtractionResult(
                hand_detected=False,
                num_hands=0,
                word_features=None,
                sentence_features=np.zeros(SENTENCE_FEATURE_DIM, dtype=np.float32),
                landmarks_norm=[],
            )

        # Word mode features: exact 63-dim raw coordinates of the first detected hand
        first_hand = result.hand_landmarks[0]
        word_coords: list[float] = []
        for point in first_hand:
            word_coords.extend([point.x, point.y, point.z])
        word_features = np.array(word_coords, dtype=np.float32)
        if word_features.shape[0] != WORD_FEATURE_DIM:
            word_features = None

        # Sentence mode features: 126-dim Left/Right wrist-relative coordinates
        slots: list[Any] = [None, None]
        handedness_list = result.handedness or []
        for idx, hand in enumerate(result.hand_landmarks):
            if idx < len(handedness_list) and handedness_list[idx]:
                cat_name = handedness_list[idx][0].category_name
                wanted = 0 if cat_name == "Left" else 1
            else:
                wanted = 0 if idx == 0 else 1
            if slots[wanted] is not None:
                wanted = 1 - wanted
            if slots[wanted] is None:
                slots[wanted] = hand

        sent_coords: list[float] = []
        for hand in slots:
            if hand is None:
                sent_coords.extend([0.0] * 63)
            else:
                wrist = hand[0]
                for point in hand:
                    sent_coords.extend([
                        point.x - wrist.x,
                        point.y - wrist.y,
                        point.z - wrist.z,
                    ])

        landmarks_norm = [
            [[round(pt.x, 4), round(pt.y, 4)] for pt in hand]
            for hand in result.hand_landmarks
        ]

        return LandmarkExtractionResult(
            hand_detected=True,
            num_hands=len(result.hand_landmarks),
            word_features=word_features,
            sentence_features=np.array(sent_coords, dtype=np.float32),
            landmarks_norm=landmarks_norm,
        )

    def close(self) -> None:
        with self._lock:
            self._detector.close()
