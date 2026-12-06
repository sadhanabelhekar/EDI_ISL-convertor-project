"""Experimental multimodal hand, face and upper-body landmark extraction.

This module is deliberately separate from landmarks.py so existing
hand-only models and feature dimensions remain unchanged.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision as mp_vision

from shared.config import FACE_LANDMARKER_TASK_PATH as FACE_MODEL_PATH, POSE_LANDMARKER_TASK_PATH as POSE_MODEL_PATH, MULTIMODAL_FEATURE_DIM
from cv_service.landmarks import HandLandmarkExtractor



# Stable facial points covering brows, eyes, nose and mouth.
FACE_INDICES = [
    70, 105, 107, 336, 334, 300,
    33, 133, 159, 145, 362, 263, 386, 374,
    61, 291, 13, 14, 78, 308, 1, 168,
]

# Nose, ears, shoulders, elbows, wrists and hips.
POSE_INDICES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24]



@dataclass
class MultimodalExtractionResult:
    features: np.ndarray
    hand_detected: bool
    face_detected: bool
    pose_detected: bool
    num_hands: int
    feature_dim: int
    face_landmarks_norm: list[list[float]]
    pose_landmarks_norm: list[list[float]]
    hand_landmarks_norm: list[list[list[float]]]

class MultimodalLandmarkExtractor:
    """Extract hand, face and upper-body features from one BGR image."""

    def __init__(self) -> None:
        for path in (FACE_MODEL_PATH, POSE_MODEL_PATH):
            if not path.exists():
                raise FileNotFoundError(f"Required MediaPipe model missing: {path}")

        self.hand_extractor = HandLandmarkExtractor()

        base = mp_python.BaseOptions

        face_options = mp_vision.FaceLandmarkerOptions(
            base_options=base(model_asset_path=str(FACE_MODEL_PATH)),
            running_mode=mp_vision.RunningMode.IMAGE,
            num_faces=1,
            min_face_detection_confidence=0.5,
            min_face_presence_confidence=0.5,
        )
        pose_options = mp_vision.PoseLandmarkerOptions(
            base_options=base(model_asset_path=str(POSE_MODEL_PATH)),
            running_mode=mp_vision.RunningMode.IMAGE,
            num_poses=1,
            min_pose_detection_confidence=0.5,
            min_pose_presence_confidence=0.5,
        )

        self.face_detector = mp_vision.FaceLandmarker.create_from_options(
            face_options
        )
        self.pose_detector = mp_vision.PoseLandmarker.create_from_options(
            pose_options
        )
        self.lock = threading.Lock()

    @staticmethod
    def _face_features(face_landmarks) -> np.ndarray:
        """Normalize selected face points around the nose and face width."""
        if not face_landmarks:
            return np.zeros(66, dtype=np.float32)

        points = face_landmarks[0]
        left_cheek = points[234]
        right_cheek = points[454]
        nose = points[1]

        scale = max(
            float(np.sqrt(
                (right_cheek.x - left_cheek.x) ** 2
                + (right_cheek.y - left_cheek.y) ** 2
            )),
            1e-6,
        )

        values = []
        for index in FACE_INDICES:
            point = points[index]
            values.extend([
                (point.x - nose.x) / scale,
                (point.y - nose.y) / scale,
                (point.z - nose.z) / scale,
            ])

        return np.asarray(values, dtype=np.float32)

    @staticmethod
    def _pose_features(pose_landmarks) -> np.ndarray:
        """Normalize upper-body points around shoulder centre and width."""
        if not pose_landmarks:
            return np.zeros(33, dtype=np.float32)

        points = pose_landmarks[0]
        left_shoulder = points[11]
        right_shoulder = points[12]

        center_x = (left_shoulder.x + right_shoulder.x) / 2.0
        center_y = (left_shoulder.y + right_shoulder.y) / 2.0
        center_z = (left_shoulder.z + right_shoulder.z) / 2.0

        scale = max(
            float(np.sqrt(
                (right_shoulder.x - left_shoulder.x) ** 2
                + (right_shoulder.y - left_shoulder.y) ** 2
            )),
            1e-6,
        )

        values = []
        for index in POSE_INDICES:
            point = points[index]
            values.extend([
                (point.x - center_x) / scale,
                (point.y - center_y) / scale,
                (point.z - center_z) / scale,
            ])

        return np.asarray(values, dtype=np.float32)

    def extract_from_bgr(self, frame_bgr: np.ndarray) -> MultimodalExtractionResult:
        if frame_bgr is None or frame_bgr.size == 0:
            raise ValueError("Empty frame passed to multimodal extractor.")

        hand_result = self.hand_extractor.extract_from_bgr(frame_bgr)
        hand_landmarks_norm = hand_result.landmarks_norm

        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)

        with self.lock:
            face_result = self.face_detector.detect(mp_image)
            pose_result = self.pose_detector.detect(mp_image)

        face_detected = bool(face_result.face_landmarks)
        pose_detected = bool(pose_result.pose_landmarks)
        face_landmarks_norm = (
            [[float(point.x), float(point.y)] for point in face_result.face_landmarks[0]]
            if face_detected else []
        )
        pose_landmarks_norm = (
            [[float(point.x), float(point.y)] for point in pose_result.pose_landmarks[0]]
            if pose_detected else []
        )

        face_features = self._face_features(face_result.face_landmarks)
        pose_features = self._pose_features(pose_result.pose_landmarks)

        features = np.concatenate([
            hand_result.sentence_features,
            face_features,
            pose_features,
            np.asarray(
                [float(face_detected), float(pose_detected)],
                dtype=np.float32,
            ),
        ]).astype(np.float32)

        if features.shape != (MULTIMODAL_FEATURE_DIM,):
            raise RuntimeError(
                f"Unexpected feature shape: {features.shape}"
            )

        return MultimodalExtractionResult(
            features=features,
            hand_detected=hand_result.hand_detected,
            face_detected=face_detected,
            pose_detected=pose_detected,
            num_hands=hand_result.num_hands,
            feature_dim=int(features.shape[0]),
            face_landmarks_norm=face_landmarks_norm,
            pose_landmarks_norm=pose_landmarks_norm,
            hand_landmarks_norm=hand_landmarks_norm,
        )

    def close(self) -> None:
        with self.lock:
            self.face_detector.close()
            self.pose_detector.close()
        self.hand_extractor.close()
