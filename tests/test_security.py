"""CORS policy tests: the local API must not be callable from arbitrary websites."""

from __future__ import annotations

import pytest

from pipeline.app import create_app


class _FakePipeline:
    def health(self):
        return {"status": "ok", "models": {}}


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setenv("SIGNBRIDGE_EXTENSION_ID", "a" * 32)
    app = create_app(pipeline=_FakePipeline())
    app.config["TESTING"] = True
    return app.test_client()


def _origin_header(client, origin):
    resp = client.get("/api/health", headers={"Origin": origin})
    assert resp.status_code == 200
    return resp.headers.get("Access-Control-Allow-Origin")


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "chrome-extension://" + "a" * 32,
    ],
)
def test_trusted_origins_allowed(client, origin):
    assert _origin_header(client, origin) == origin


@pytest.mark.parametrize(
    "origin",
    ["https://evil.example.com", "http://localhost.evil.com", "http://127.0.0.1.evil.com:5000"],
)
def test_foreign_origins_not_allowed(client, origin):
    assert _origin_header(client, origin) is None


def test_unconfigured_extension_origin_is_not_trusted(monkeypatch):
    monkeypatch.delenv("SIGNBRIDGE_EXTENSION_ID", raising=False)
    monkeypatch.delenv("SIGNBRIDGE_CORS_ORIGINS", raising=False)
    app = create_app(pipeline=_FakePipeline())
    response = app.test_client().get(
        "/api/health", headers={"Origin": "chrome-extension://" + "b" * 32}
    )
    assert response.headers.get("Access-Control-Allow-Origin") is None


def test_predict_rejects_invalid_confidence_before_model_call(client):
    response = client.post("/api/predict", json={
        "image": "ZmFrZQ==", "confidence_threshold": 1.5
    })
    assert response.status_code == 400
    assert response.get_json()["code"] == "INVALID_THRESHOLD"


def test_predict_rejects_invalid_mode_before_model_call(client):
    response = client.post("/api/predict", json={
        "image": "ZmFrZQ==", "mode": "video"
    })
    assert response.status_code == 400
    assert response.get_json()["code"] == "INVALID_MODE"


def test_predict_rejects_non_object_json(client):
    response = client.post("/api/predict", data='["not", "an", "object"]',
                           content_type="application/json")
    assert response.status_code == 400
    assert response.get_json()["code"] == "MISSING_IMAGE"
