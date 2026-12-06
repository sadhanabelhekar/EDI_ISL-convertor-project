"""Preprocessing for 227-dimensional hand + face + pose features."""

from __future__ import annotations

import numpy as np

from shared.config import (
    MULTIMODAL_FEATURE_DIM,
    MULTIMODAL_SEQUENCE_FEATURE_DIM,
    SEQUENCE_LENGTH,
)
from cv_service.features_v2 import normalize_word_v2_126


HAND_SLICE = slice(0, 126)
FACE_SLICE = slice(126, 192)
POSE_SLICE = slice(192, 225)
FACE_FLAG = 225
POSE_FLAG = 226


def normalize_multimodal_frame(features: np.ndarray) -> np.ndarray:
    """Normalize hand landmarks while preserving normalized face and pose data."""
    frame = np.asarray(features, dtype=np.float32).reshape(-1)

    if frame.shape != (MULTIMODAL_FEATURE_DIM,):
        raise ValueError(
            f"Expected {MULTIMODAL_FEATURE_DIM} features, got {frame.shape}"
        )

    if not np.all(np.isfinite(frame)):
        raise ValueError("Multimodal features contain NaN or infinite values.")

    result = frame.copy()

    # Reuse the validated hand-only normalization for the first 126 values.
    result[HAND_SLICE] = normalize_word_v2_126(frame[HAND_SLICE])

    # Face and pose are already normalized around their anatomical anchors.
    # Keep them only when their corresponding detector succeeded.
    face_present = frame[FACE_FLAG] >= 0.5
    pose_present = frame[POSE_FLAG] >= 0.5

    if not face_present:
        result[FACE_SLICE] = 0.0

    if not pose_present:
        result[POSE_SLICE] = 0.0

    result[FACE_FLAG] = float(face_present)
    result[POSE_FLAG] = float(pose_present)

    return result.astype(np.float32)


def normalize_multimodal_sequence(sequence: np.ndarray) -> np.ndarray:
    """Normalize a fixed-length (20, 227) multimodal sequence."""
    seq = np.asarray(sequence, dtype=np.float32)

    expected_shape = (SEQUENCE_LENGTH, MULTIMODAL_FEATURE_DIM)
    if seq.shape != expected_shape:
        raise ValueError(
            f"Expected sequence shape {expected_shape}, got {seq.shape}"
        )

    if not np.all(np.isfinite(seq)):
        raise ValueError("Sequence contains NaN or infinite values.")

    return np.stack(
        [normalize_multimodal_frame(frame) for frame in seq]
    ).astype(np.float32)


def build_multimodal_sequence_features(sequence: np.ndarray) -> np.ndarray:
    """Build (20, 454) features: normalized position + valid temporal deltas."""
    positions = normalize_multimodal_sequence(sequence)
    deltas = np.zeros_like(positions)

    for index in range(1, SEQUENCE_LENGTH):
        previous = positions[index - 1]
        current = positions[index]

        # Calculate movement only when the relevant landmarks exist
        # in both consecutive frames.
        if np.any(previous[HAND_SLICE]) and np.any(current[HAND_SLICE]):
            deltas[index, HAND_SLICE] = (
                current[HAND_SLICE] - previous[HAND_SLICE]
            )

        if previous[FACE_FLAG] and current[FACE_FLAG]:
            deltas[index, FACE_SLICE] = (
                current[FACE_SLICE] - previous[FACE_SLICE]
            )

        if previous[POSE_FLAG] and current[POSE_FLAG]:
            deltas[index, POSE_SLICE] = (
                current[POSE_SLICE] - previous[POSE_SLICE]
            )

        # Preserve detector transitions as temporal information.
        deltas[index, FACE_FLAG:POSE_FLAG + 1] = (
            current[FACE_FLAG:POSE_FLAG + 1]
            - previous[FACE_FLAG:POSE_FLAG + 1]
        )

    result = np.concatenate([positions, deltas], axis=1)

    expected_output = (SEQUENCE_LENGTH, MULTIMODAL_SEQUENCE_FEATURE_DIM)
    if result.shape != expected_output:
        raise RuntimeError(
            f"Unexpected multimodal sequence shape: {result.shape}"
        )

    return result.astype(np.float32)
