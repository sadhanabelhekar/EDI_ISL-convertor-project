"""Integration tests for the SignBridge Flask API endpoints."""

from __future__ import annotations

import base64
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

    # 1. Health
    health_resp = client.get("/api/health")
    assert health_resp.status_code == 200
    health_data = health_resp.get_json()
    assert health_data["status"] == "ok"
    assert health_data["models"]["word_rf"]["loaded"] is True

    # 2. Translate + save history
    tr_resp = client.post(
        "/api/translate",
        json={"gloss_sequence": ["I", "WATER", "WANT"], "save_history": True, "source": "test"},
    )
    assert tr_resp.status_code == 200
    tr_data = tr_resp.get_json()
    assert tr_data["text"] == "I want water."
    assert tr_data["history_entry"] is not None

    # 3. Get history
    hist_resp = client.get("/api/history")
    assert hist_resp.status_code == 200
    hist_data = hist_resp.get_json()
    assert hist_data["count"] == 1
    assert hist_data["items"][0]["text"] == "I want water."

    # 4. Speak & Stop
    speak_resp = client.post("/api/speak", json={"text": "I want water."})
    assert speak_resp.status_code == 200
    assert speak_resp.get_json()["speaking"] is True

    stop_resp = client.post("/api/speak/stop")
    assert stop_resp.status_code == 200
    assert stop_resp.get_json()["speaking"] is False

    # 5. Clear history
    del_resp = client.delete("/api/history")
    assert del_resp.status_code == 200
    assert client.get("/api/history").get_json()["count"] == 0


def test_error_handling(tmp_path: Path, shared_registry):
    client = _make_test_client(tmp_path, shared_registry)

    assert client.post("/api/predict", json={}).status_code == 400
    assert client.post("/api/translate", json={"gloss_sequence": []}).status_code == 400
    assert client.post("/api/speak", json={"text": "   "}).status_code == 400

    blank = np.zeros((120, 160, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", blank)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    pred_resp = client.post("/api/predict", json={"image": b64, "mode": "word"})
    assert pred_resp.status_code == 200
    assert pred_resp.get_json()["hand_detected"] is False
