"""Unit and integration tests for the SignBridge CV service (v1 & v2)."""

from __future__ import annotations

import base64
import json

import cv2
import numpy as np
import pytest

import train_v2_models
from cv_service import SignPredictor
from cv_service.dataset_collector import DatasetCollector
from cv_service.features_v2 import (
    build_sequence_v2_features,
    normalize_single_hand_63,
    normalize_word_v2_126,
)
from cv_service.landmarks import LandmarkExtractionResult
from cv_service.model_loader import ModelRegistry
import cv_service.predictor as predictor_mod
from shared.config import (
    DATA_DIR,
    DUPLICATE_COOLDOWN_SECONDS,
    OSCILLATION_SUPPRESSION_SECONDS,
    SENTENCE_INACTIVITY_TIMEOUT_SECONDS,
)


def _encode_bgr_to_base64(frame: np.ndarray) -> str:
    ok, buf = cv2.imencode(".jpg", frame)
    assert ok
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")


def test_models_load_successfully(shared_registry):
    summary = shared_registry.health_summary()
    assert summary["hand_landmarker"]["loaded"] is True
    assert summary["word_rf"]["loaded"] is True
    assert summary["word_rf"]["num_classes"] == 23
    assert summary["sentence_lstm"]["loaded"] is True
    assert summary["sentence_lstm"]["num_classes"] == 16
    assert summary["word_v2"]["loaded"] is True
    assert summary["word_v2"]["num_classes"] >= 23
    assert summary["sentence_v2"]["loaded"] is True
    assert summary["sentence_v2"]["num_classes"] >= 16


def test_features_v2_translation_and_scale_invariance():
    rng = np.random.default_rng(7)
    base = rng.uniform(0.2, 0.5, size=(21, 3)).astype(np.float32)
    shifted_scaled = base * 1.8 + np.array([0.35, -0.12, 0.05], dtype=np.float32)

    n1 = normalize_single_hand_63(base.reshape(63))
    n2 = normalize_single_hand_63(shifted_scaled.reshape(63))
    assert np.allclose(n1, n2, atol=1e-5)

    seq = np.zeros((20, 126), dtype=np.float32)
    seq[:, :63] = base.reshape(1, 63)
    seq_v2 = build_sequence_v2_features(seq)
    assert seq_v2.shape == (20, 252)


def test_word_v2_left_right_single_and_two_hand_alignment(shared_registry):
    rng = np.random.default_rng(11)
    hand_a = rng.uniform(0.1, 0.8, size=63).astype(np.float32)
    hand_b = rng.uniform(0.1, 0.8, size=63).astype(np.float32)
    hand_b[:3] = hand_b[:3] + 0.01  # ensure non-zero wrist-centered coords

    # Single hand in 63-dim, Left-only 126-dim, and Right-only 126-dim must align identically in slot 0
    feat_63 = normalize_word_v2_126(hand_a)
    feat_left_only = normalize_word_v2_126(np.concatenate([hand_a, np.zeros(63, dtype=np.float32)]))
    feat_right_only = normalize_word_v2_126(np.concatenate([np.zeros(63, dtype=np.float32), hand_a]))

    assert np.allclose(feat_63, feat_left_only, atol=1e-6)
    assert np.allclose(feat_63, feat_right_only, atol=1e-6)
    assert np.allclose(feat_right_only[63:], np.zeros(63, dtype=np.float32))

    # Two-hand input must preserve both slot 0 (Left) and slot 1 (Right)
    feat_two = normalize_word_v2_126(np.concatenate([hand_a, hand_b]))
    assert np.any(feat_two[:63] != 0)
    assert np.any(feat_two[63:] != 0)
    assert np.allclose(feat_two[:63], feat_left_only[:63], atol=1e-6)

    # Verify live predictor aligns Right-only and Left-only single-hand extractions identically for v2
    predictor = SignPredictor(shared_registry)
    left_ext = LandmarkExtractionResult(
        hand_detected=True,
        num_hands=1,
        word_features=hand_a,
        sentence_features=np.concatenate([hand_a, np.zeros(63, dtype=np.float32)]),
        landmarks_norm=[],
    )
    right_ext = LandmarkExtractionResult(
        hand_detected=True,
        num_hands=1,
        word_features=hand_a,
        sentence_features=np.concatenate([np.zeros(63, dtype=np.float32), hand_a]),
        landmarks_norm=[],
    )
    res_l = predictor._predict_word(left_ext, session_id="align_l", model_version="v2", confidence_threshold=0.0)
    res_r = predictor._predict_word(right_ext, session_id="align_r", model_version="v2", confidence_threshold=0.0)
    assert res_l["raw_label"] == res_r["raw_label"]
    assert res_l["confidence"] == res_r["confidence"]


def test_group_aware_and_train_val_splits_prevent_leakage():
    # 3 classes x 3 takes x 5 frames = 45 samples
    X, y, groups = [], [], []
    rng = np.random.default_rng(99)
    for cls in ("A", "B", "C"):
        for take in range(3):
            gid = f"custom:{cls}:take_{take}"
            for _ in range(5):
                X.append(rng.normal(size=126).astype(np.float32))
                y.append(cls)
                groups.append(gid)

    X_arr = np.asarray(X, dtype=np.float32)
    y_arr = np.asarray(y)
    g_arr = np.asarray(groups)

    X_tr, X_te, y_tr, y_te = train_v2_models.group_aware_train_test_split(
        X_arr, y_arr, g_arr, test_size=0.2, random_state=42
    )
    assert len(X_tr) + len(X_te) == len(X_arr)
    assert set(y_te.tolist()) == {"A", "B", "C"}

    # Recover group assignments by matching exact rows
    tr_rows = {row.tobytes() for row in X_tr}
    te_rows = {row.tobytes() for row in X_te}
    train_groups = {g_arr[i] for i in range(len(X_arr)) if X_arr[i].tobytes() in tr_rows}
    test_groups = {g_arr[i] for i in range(len(X_arr)) if X_arr[i].tobytes() in te_rows}
    assert train_groups.isdisjoint(test_groups)

    # Verify train/val split keeps disjoint takes
    X_s = rng.normal(size=(24, 20, 126)).astype(np.float32)
    y_s = np.array([0] * 6 + [1] * 6 + [2] * 6 + [3] * 6)
    X_t, X_v, y_t, y_v = train_v2_models.split_train_val_takes(X_s, y_s, random_state=42)
    assert len(X_t) + len(X_v) == len(X_s)
    assert len(set(y_v.tolist())) == 4
    t_bytes = {row.tobytes() for row in X_t}
    v_bytes = {row.tobytes() for row in X_v}
    assert t_bytes.isdisjoint(v_bytes)


def test_blank_frame_reports_no_hand(shared_registry):
    predictor = SignPredictor(shared_registry)
    blank = np.zeros((240, 320, 3), dtype=np.uint8)

    for ver in ("v1", "v2"):
        res = predictor.predict_frame(blank, mode="word", session_id=f"test_blank_{ver}", model_version=ver)
        assert res["success"] is True
        assert res["hand_detected"] is False
        assert res["accepted"] is False
        assert res["gloss"] is None
        assert res["confidence"] == 0.0


def test_real_dataset_frame_word_prediction_and_debounce(shared_registry):
    index_path = DATA_DIR / "dataset_index.json"
    if not index_path.exists():
        return

    with open(index_path, "r", encoding="utf-8") as fh:
        idx = json.load(fh)

    water_paths = [
        DATA_DIR / rel
        for entry in idx.get("word_level_signs", [])
        if entry.get("gloss") == "WATER"
        for rel in entry.get("frame_paths", [])
        if (DATA_DIR / rel).exists()
    ]
    assert len(water_paths) >= 2

    predictor = SignPredictor(shared_registry)

    # 1. Verify low-confidence rejection at default 0.30 threshold (e.g., WATER (1).jpg ~0.2867)
    low_frame = cv2.imread(str(water_paths[0]))
    assert low_frame is not None
    low_b64 = _encode_bgr_to_base64(low_frame)
    low_1 = predictor.predict_base64(low_b64, mode="word", session_id="test_low", model_version="v2")
    low_2 = predictor.predict_base64(low_b64, mode="word", session_id="test_low", model_version="v2")
    assert low_1["hand_detected"] is True
    if low_1["confidence"] < 0.30:
        assert low_1["accepted"] is False
        assert low_2["accepted"] is False
        assert "Low confidence" in low_2["message"]

    # 2. Find a clear WATER frame (>= 0.30) and verify stability voting + duplicate suppression
    accepted_b64 = None
    for path in water_paths[1:]:
        frame = cv2.imread(str(path))
        if frame is None:
            continue
        b64 = _encode_bgr_to_base64(frame)
        probe = predictor.predict_base64(b64, mode="word", session_id="test_probe", model_version="v2")
        if probe["hand_detected"] and probe["confidence"] >= 0.30:
            accepted_b64 = b64
            break

    assert accepted_b64 is not None
    r1 = predictor.predict_base64(accepted_b64, mode="word", session_id="test_real", model_version="v2")
    r2 = predictor.predict_base64(accepted_b64, mode="word", session_id="test_real", model_version="v2")
    r3 = predictor.predict_base64(accepted_b64, mode="word", session_id="test_real", model_version="v2")

    assert r1["hand_detected"] is True
    assert r1["accepted"] is False
    assert r2["hand_detected"] is True
    assert r2["accepted"] is True
    assert r2["confidence"] >= 0.30
    assert r2["gloss"] is not None
    assert len(r2["top_predictions"]) == 3
    assert r3["is_duplicate"] is True
    assert r3["accepted"] is False


def test_dataset_collector_rejects_empty_frames(shared_registry):
    collector = DatasetCollector(shared_registry.landmark_extractor)
    summary = collector.get_summary()
    assert summary["success"] is True
    assert summary["totals"]["word_classes"] >= 23

    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    b64 = _encode_bgr_to_base64(blank)
    with pytest.raises(ValueError, match="No hand was detected"):
        collector.record_word_frames("MEETING", [b64], signer="test")


class _StubWordV2Model:
    """Maps normalized feature sign/bucket back to deterministic class probabilities."""

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        # Stub extractor encodes wrist=marker, rest=marker+1; after normalization all markers map identically,
        # so encode class index cleanly in landmarks? Wait: pass distinct hand shapes per marker!
        val = float(X[0, 6])
        if val < -0.5:
            return np.array([[0.90, 0.05, 0.05]], dtype=np.float32)
        if val > 0.5:
            return np.array([[0.05, 0.90, 0.05]], dtype=np.float32)
        return np.array([[0.05, 0.05, 0.90]], dtype=np.float32)


class _ShapeStubExtractor:
    """Produces distinct normalized landmark geometries for markers 1 (HELLO), 2 (WATER), 3 (MEETING)."""

    def extract_from_bgr(self, frame_bgr: np.ndarray) -> LandmarkExtractionResult:
        marker = int(frame_bgr[0, 0, 0])
        if marker == 0:
            return LandmarkExtractionResult(
                hand_detected=False,
                num_hands=0,
                word_features=None,
                sentence_features=None,
                landmarks_norm=[],
            )
        hand = np.zeros(63, dtype=np.float32)
        hand[3:6] = np.array([1.0, 0.0, 0.0], dtype=np.float32)  # scale reference
        if marker == 1:
            hand[6] = -1.0  # class 0: HELLO
        elif marker == 2:
            hand[6] = 1.0  # class 1: WATER
        else:
            hand[6] = 0.0  # class 2: MEETING
        return LandmarkExtractionResult(
            hand_detected=True,
            num_hands=1,
            word_features=hand,
            sentence_features=np.concatenate([hand, np.zeros(63, dtype=np.float32)]),
            landmarks_norm=[],
        )


def _make_stub_predictor() -> SignPredictor:
    registry = ModelRegistry(
        landmark_extractor=_ShapeStubExtractor(),
        word_v2_model=_StubWordV2Model(),
        word_v2_metadata={"classes": ["HELLO", "WATER", "MEETING"]},
    )
    return SignPredictor(registry)


def _marker_frame(marker: int) -> np.ndarray:
    return np.full((8, 8, 3), marker, dtype=np.uint8)


def test_word_sentence_boundary_preserves_completed_and_resets(monkeypatch):
    clock = [1.0]
    monkeypatch.setattr(predictor_mod.time, "monotonic", lambda: clock[0])
    predictor = _make_stub_predictor()

    # Accept HELLO
    for _ in range(2):
        res = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_bound", model_version="v2")
    assert res["accepted"] is True
    assert res["gloss_sequence"] == ["HELLO"]

    # Advance slightly and accept WATER
    clock[0] = 2.0
    predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_bound", model_version="v2")
    clock[0] = 2.25
    res2 = predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_bound", model_version="v2")
    assert res2["accepted"] is True
    assert res2["gloss_sequence"] == ["HELLO", "WATER"]
    assert res2["sentence_boundary"] is False

    # Pause longer than SENTENCE_INACTIVITY_TIMEOUT_SECONDS with no hand
    clock[0] = 2.25 + SENTENCE_INACTIVITY_TIMEOUT_SECONDS + 0.25
    boundary_res = predictor.predict_frame(_marker_frame(0), mode="word", session_id="s_bound", model_version="v2")
    assert boundary_res["sentence_boundary"] is True
    assert boundary_res["completed_gloss_sequence"] == ["HELLO", "WATER"]
    assert boundary_res["gloss_sequence"] == []

    # Next poll should NOT fire another boundary and new sign starts a fresh sequence
    clock[0] += 0.25
    predictor.predict_frame(_marker_frame(3), mode="word", session_id="s_bound", model_version="v2")
    clock[0] += 0.25
    fresh = predictor.predict_frame(_marker_frame(3), mode="word", session_id="s_bound", model_version="v2")
    assert fresh["sentence_boundary"] is False
    assert fresh["accepted"] is True
    assert fresh["gloss_sequence"] == ["MEETING"]


def test_word_transition_flicker_and_oscillation_suppression(monkeypatch):
    clock = [1.0]
    monkeypatch.setattr(predictor_mod.time, "monotonic", lambda: clock[0])
    predictor = _make_stub_predictor()

    # Accept A = HELLO at t=1.0
    predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_osc", model_version="v2")
    clock[0] = 1.25
    r_a = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_osc", model_version="v2")
    assert r_a["accepted"] is True

    # Interleaved transition flicker WATER -> MEETING -> WATER must not accept WATER prematurely
    clock[0] = 1.5
    f1 = predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_osc", model_version="v2")
    clock[0] = 1.75
    f2 = predictor.predict_frame(_marker_frame(3), mode="word", session_id="s_osc", model_version="v2")
    clock[0] = 2.0
    f3 = predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_osc", model_version="v2")
    assert f1["accepted"] is False
    assert f2["accepted"] is False
    assert f3["accepted"] is False

    # A second consecutive WATER stabilizes and accepts B = WATER at t=2.25
    clock[0] = 2.25
    r_b = predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_osc", model_version="v2")
    assert r_b["accepted"] is True
    assert r_b["gloss_sequence"] == ["HELLO", "WATER"]

    # Immediate A -> B -> A flicker back to HELLO within OSCILLATION_SUPPRESSION_SECONDS is suppressed
    clock[0] = 2.5
    predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_osc", model_version="v2")
    clock[0] = 2.75
    osc_res = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_osc", model_version="v2")
    assert osc_res["accepted"] is False
    assert osc_res["is_duplicate"] is True
    assert osc_res["gloss_sequence"] == ["HELLO", "WATER"]


def test_word_legitimate_repeat_after_cooldown_and_release(monkeypatch):
    clock = [1.0]
    monkeypatch.setattr(predictor_mod.time, "monotonic", lambda: clock[0])
    predictor = _make_stub_predictor()

    # Accept HELLO at t=1.25
    predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    clock[0] = 1.25
    r1 = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    assert r1["accepted"] is True

    # Release hand and wait past DUPLICATE_COOLDOWN_SECONDS -> re-signing HELLO is accepted again
    clock[0] = 2.0
    predictor.predict_frame(_marker_frame(0), mode="word", session_id="s_rep", model_version="v2")
    clock[0] = 1.25 + DUPLICATE_COOLDOWN_SECONDS + 0.5
    predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    clock[0] += 0.25
    r_repeat = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    assert r_repeat["accepted"] is True
    assert r_repeat["is_duplicate"] is False

    # Accept WATER, then wait past OSCILLATION_SUPPRESSION_SECONDS -> legitimate A -> B -> A is allowed
    clock[0] += 0.25
    predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_rep", model_version="v2")
    clock[0] += 0.25
    r_w = predictor.predict_frame(_marker_frame(2), mode="word", session_id="s_rep", model_version="v2")
    assert r_w["accepted"] is True
    assert r_w["gloss_sequence"] == ["HELLO", "WATER"]

    # Advance past OSCILLATION_SUPPRESSION_SECONDS since HELLO (staying below sentence inactivity timeout since WATER)
    clock[0] = (1.25 + DUPLICATE_COOLDOWN_SECONDS + 0.75) + OSCILLATION_SUPPRESSION_SECONDS + 0.25
    predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    clock[0] += 0.25
    r_aba = predictor.predict_frame(_marker_frame(1), mode="word", session_id="s_rep", model_version="v2")
    assert r_aba["sentence_boundary"] is False
    assert r_aba["accepted"] is True
    assert r_aba["gloss_sequence"] == ["HELLO", "WATER", "HELLO"]
