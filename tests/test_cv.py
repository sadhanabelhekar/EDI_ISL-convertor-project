"""Unit and integration tests for the SignBridge CV service."""

from __future__ import annotations

import base64
import json
from pathlib import Path

import cv2
import numpy as np

from cv_service import SignPredictor
from shared.config import DATA_DIR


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


def test_blank_frame_reports_no_hand(shared_registry):
    predictor = SignPredictor(shared_registry)
    blank = np.zeros((240, 320, 3), dtype=np.uint8)

    res = predictor.predict_frame(blank, mode="word", session_id="test_blank")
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

    sample_frame_path = None
    for entry in idx.get("word_level_signs", []):
        if entry.get("gloss") == "WATER" and entry.get("frame_paths"):
            for rel in entry["frame_paths"]:
                cand = DATA_DIR / rel
                if cand.exists():
                    sample_frame_path = cand
                    break
        if sample_frame_path is not None:
            break

    assert sample_frame_path is not None
    frame = cv2.imread(str(sample_frame_path))
    assert frame is not None

    predictor = SignPredictor(shared_registry)
    b64 = _encode_bgr_to_base64(frame)

    # Stability window requires 2 votes; second frame should accept, third should debounce
    r1 = predictor.predict_base64(b64, mode="word", session_id="test_real")
    r2 = predictor.predict_base64(b64, mode="word", session_id="test_real")
    r3 = predictor.predict_base64(b64, mode="word", session_id="test_real")

    assert r1["hand_detected"] is True
    assert r2["hand_detected"] is True
    assert r2["accepted"] is True
    assert r2["gloss"] is not None
    assert r2["confidence"] > 0.35
    assert r3["is_duplicate"] is True
    assert r3["accepted"] is False
