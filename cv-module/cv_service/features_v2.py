"""Scale- and translation-invariant hand landmark feature extractors (v2).

Keeps v1 63-dim raw and 126-dim wrist-relative extractors in landmarks.py intact
while providing normalized 126-dim static features and 252-dim temporal
(position + velocity) sequence features for improved accuracy.
"""

from __future__ import annotations

import numpy as np

from shared.config import SENTENCE_V2_FEATURE_DIM, SEQUENCE_LENGTH, WORD_V2_FEATURE_DIM


def normalize_single_hand_63(vec63: np.ndarray) -> np.ndarray:
    """Center a 63-dim (21x3) hand landmark vector at wrist and divide by palm size."""
    arr = np.asarray(vec63, dtype=np.float32).reshape(21, 3)
    if not np.any(arr):
        return np.zeros(63, dtype=np.float32)

    wrist = arr[0].copy()
    centered = arr - wrist
    # Distance from wrist (0) to middle finger MCP (9) gives stable palm scale
    palm_scale = float(np.linalg.norm(centered[9]))
    if palm_scale < 0.05:
        # Fallback to max landmark norm if palm appears foreshortened
        max_norm = float(np.max(np.linalg.norm(centered, axis=1)))
        palm_scale = max(max_norm, 0.05)
    normalized = centered / palm_scale
    return normalized.reshape(63).astype(np.float32)


def normalize_two_hand_126(vec126: np.ndarray) -> np.ndarray:
    """Normalize a 126-dim two-hand vector (Left 63 + Right 63) per present hand."""
    arr = np.asarray(vec126, dtype=np.float32).reshape(-1)
    if arr.shape[0] == 63:
        left_norm = normalize_single_hand_63(arr)
        return np.concatenate([left_norm, np.zeros(63, dtype=np.float32)]).astype(np.float32)
    if arr.shape[0] != WORD_V2_FEATURE_DIM:
        raise ValueError(f"Expected 63 or {WORD_V2_FEATURE_DIM} features, got {arr.shape[0]}")

    left_norm = normalize_single_hand_63(arr[:63])
    right_norm = normalize_single_hand_63(arr[63:])
    return np.concatenate([left_norm, right_norm]).astype(np.float32)


def normalize_word_v2_126(vec: np.ndarray) -> np.ndarray:
    """Canonicalize static word features into 126-dim regardless of Left/Right hand.

    - Single-hand inputs (63-dim, Left-only 126-dim, or Right-only 126-dim) are
      always placed into slot 0 ([0:63]) with zeros in slot 1 ([63:126]),
      matching single-hand ISL-CSLRT corpus landmarks.
    - Two-hand inputs preserve Left in slot 0 ([0:63]) and Right in slot 1 ([63:126]).
    """
    arr = np.asarray(vec, dtype=np.float32).reshape(-1)
    if arr.shape[0] == 63:
        return np.concatenate([
            normalize_single_hand_63(arr),
            np.zeros(63, dtype=np.float32),
        ]).astype(np.float32)
    if arr.shape[0] != WORD_V2_FEATURE_DIM:
        raise ValueError(f"Expected 63 or {WORD_V2_FEATURE_DIM} features, got {arr.shape[0]}")

    left_raw = arr[:63]
    right_raw = arr[63:]
    has_left = bool(np.any(left_raw != 0))
    has_right = bool(np.any(right_raw != 0))

    if has_left and has_right:
        return np.concatenate([
            normalize_single_hand_63(left_raw),
            normalize_single_hand_63(right_raw),
        ]).astype(np.float32)
    if has_left:
        return np.concatenate([
            normalize_single_hand_63(left_raw),
            np.zeros(63, dtype=np.float32),
        ]).astype(np.float32)
    if has_right:
        return np.concatenate([
            normalize_single_hand_63(right_raw),
            np.zeros(63, dtype=np.float32),
        ]).astype(np.float32)
    return np.zeros(WORD_V2_FEATURE_DIM, dtype=np.float32)


def build_sequence_v2_features(seq_20x126: np.ndarray) -> np.ndarray:
    """Convert a (20, 126) landmark sequence into (20, 252) [pos_norm, delta_pos]."""
    seq = np.asarray(seq_20x126, dtype=np.float32)
    if seq.shape != (SEQUENCE_LENGTH, 126):
        raise ValueError(f"Expected sequence shape ({SEQUENCE_LENGTH}, 126), got {seq.shape}")

    norm_pos = np.vstack([normalize_two_hand_126(row) for row in seq])
    deltas = np.zeros_like(norm_pos)
    deltas[1:] = norm_pos[1:] - norm_pos[:-1]

    # Zero out delta on frames where hand presence drops out
    active = np.any(norm_pos != 0, axis=1)
    for t in range(1, SEQUENCE_LENGTH):
        if not (active[t] and active[t - 1]):
            deltas[t] = 0.0

    out = np.concatenate([norm_pos, deltas], axis=1)
    assert out.shape == (SEQUENCE_LENGTH, SENTENCE_V2_FEATURE_DIM)
    return out.astype(np.float32)
