"""Integration tests for the SignBridge Flask API endpoints."""

from __future__ import annotations

import base64
from dataclasses import replace
from pathlib import Path

import cv2
import numpy as np

from pipeline.app import create_app
from pipeline.history_store import HistoryStore
from pipeline.translator_pipeline import SignBridgePipeline


class _NoopTTS:
    def is_speaking(self) -> bool:
        return False

    def speak(self, text: str):
        if not text.strip():
            raise ValueError("Cannot speak an empty sentence.")
        return {"success": True, "speaking": True, "text": text, "engine": "mock_test"}

    def stop(self):
        return {"success": True, "speaking": False}


def _make_test_client(tmp_path: Path, shared_registry):
    store = HistoryStore(file_path=tmp_path / "history.json")
    pipeline = SignBridgePipeline(
        registry=shared_registry,
        history_store=store,
        tts_service=_NoopTTS(),
    )
    app = create_app(pipeline=pipeline)
    app.config["TESTING"] = True
    return app.test_client()


def test_health_and_translate_and_history_flow(tmp_path: Path, shared_registry):
    client = _make_test_client(tmp_path, shared_registry)

    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    health_data = health_resp.get_json()
    assert health_data["status"] == "ok"
    assert health_data["models"]["word_rf"]["loaded"] is True
    assert health_data["models"]["word_v2"]["loaded"] is True
    assert health_data["models"]["sentence_v2"]["loaded"] is True

    tr_resp = client.post(
        "/api/translate",
        json={"gloss_sequence": ["I", "WATER", "WANT"], "save_history": True, "source": "test"},
    )
    assert tr_resp.status_code == 200
    tr_data = tr_resp.get_json()
    assert tr_data["text"] == "I want water."
    assert tr_data["history_entry"] is not None

    hist_resp = client.get("/api/history")
    assert hist_resp.status_code == 200
    hist_data = hist_resp.get_json()
    assert hist_data["count"] == 1
    assert hist_data["items"][0]["text"] == "I want water."

    speak_resp = client.post("/api/speak", json={"text": "I want water."})
    assert speak_resp.status_code == 200
    assert speak_resp.get_json()["speaking"] is True

    stop_resp = client.post("/api/speak/stop")
    assert stop_resp.status_code == 200
    assert stop_resp.get_json()["speaking"] is False

    del_resp = client.delete("/api/history")
    assert del_resp.status_code == 200
    assert client.get("/api/history").get_json()["count"] == 0


def test_dataset_and_gloss_sync_and_errors(tmp_path: Path, shared_registry):
    client = _make_test_client(tmp_path, shared_registry)

    ds_resp = client.get("/api/dataset/summary")
    assert ds_resp.status_code == 200
    assert ds_resp.get_json()["totals"]["word_classes"] >= 40

    samples_resp = client.get("/api/dataset/samples?kind=word")
    assert samples_resp.status_code == 200
    assert samples_resp.get_json()["success"] is True

    sync_resp = client.post(
        "/api/predict/glosses",
        json={"session_id": "s1", "gloss_sequence": ["I", "AGREE"]},
    )
    assert sync_resp.status_code == 200
    assert sync_resp.get_json()["gloss_sequence"] == ["I", "AGREE"]

    assert client.post("/api/predict", json={}).status_code == 400
    assert client.post("/api/dataset/check-hand", json={}).status_code == 400
    assert client.post("/api/translate", json={"gloss_sequence": []}).status_code == 400
    assert client.post("/api/speak", json={"text": "   "}).status_code == 400

    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")

    chk_resp = client.post("/api/dataset/check-hand", json={"image": b64})
    assert chk_resp.status_code == 200
    assert chk_resp.get_json()["hand_detected"] is False

    pred_resp = client.post("/api/predict", json={"image": b64, "mode": "word", "model_version": "v2"})
    assert pred_resp.status_code == 200
    assert pred_resp.get_json()["hand_detected"] is False

    rec_resp = client.post("/api/dataset/record-word", json={"label": "MEETING", "images": [b64]})
    assert rec_resp.status_code == 400


def test_v1_fallback_when_v2_unavailable(tmp_path: Path, shared_registry):
    v1_only_registry = replace(
        shared_registry,
        word_v2_model=None,
        word_v2_metadata={},
        sentence_v2_model=None,
        sentence_v2_metadata={},
    )
    client = _make_test_client(tmp_path, v1_only_registry)

    health = client.get("/api/health").get_json()
    assert health["models"]["word_rf"]["loaded"] is True
    assert health["models"]["word_v2"]["loaded"] is False

    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")

    # Auto mode (omitted model_version) falls back to v1 cleanly
    auto_resp = client.post("/api/predict", json={"image": b64, "mode": "word"})
    assert auto_resp.status_code == 200
    assert auto_resp.get_json()["model_version"] == "v1"

    # Explicit v1 remains functional
    v1_resp = client.post("/api/predict", json={"image": b64, "mode": "word", "model_version": "v1"})
    assert v1_resp.status_code == 200
    assert v1_resp.get_json()["model_version"] == "v1"


def test_api_gloss_sync_boundary_and_nlp_hardening(tmp_path: Path, shared_registry, monkeypatch):
    import cv_service.predictor as predictor_mod
    from shared.config import SENTENCE_INACTIVITY_TIMEOUT_SECONDS

    clock = [10.0]
    monkeypatch.setattr(predictor_mod.time, "monotonic", lambda: clock[0])

    client = _make_test_client(tmp_path, shared_registry)

    # Seed session glosses via sync endpoint and translate with hardened rules
    sync_resp = client.post(
        "/api/predict/glosses",
        json={"session_id": "web_dashboard", "gloss_sequence": ["SHARE", "I", "SCREEN"]},
    )
    assert sync_resp.status_code == 200
    assert sync_resp.get_json()["gloss_sequence"] == ["SHARE", "I", "SCREEN"]

    tr_resp = client.post(
        "/api/translate",
        json={"gloss_sequence": sync_resp.get_json()["gloss_sequence"], "save_history": False},
    )
    assert tr_resp.status_code == 200
    assert tr_resp.get_json()["text"] == "Please share my screen."

    # Simulate inactivity boundary on blank frame after timeout
    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")

    clock[0] = 10.0 + SENTENCE_INACTIVITY_TIMEOUT_SECONDS + 0.5
    pred_resp = client.post(
        "/api/predict",
        json={"image": b64, "mode": "word", "session_id": "web_dashboard", "model_version": "v2"},
    )
    assert pred_resp.status_code == 200
    pred_data = pred_resp.get_json()
    assert pred_data["sentence_boundary"] is True
    assert pred_data["completed_gloss_sequence"] == ["SHARE", "I", "SCREEN"]
    assert pred_data["gloss_sequence"] == []


def test_preview_multimodal_landmarks_endpoint(tmp_path: Path, shared_registry):
    client = _make_test_client(tmp_path, shared_registry)

    assert client.post("/api/dataset/preview-multimodal", json={}).status_code == 400

    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")

    resp = client.post("/api/dataset/preview-multimodal", json={"image": b64})
    assert resp.status_code in (200, 503)
    data = resp.get_json()
    if resp.status_code == 200:
        assert data["success"] is True
        assert data["feature_dim"] == 227
        assert data["hand_detected"] is False
    else:
        assert data["code"] == "EXTRACTOR_UNAVAILABLE"
