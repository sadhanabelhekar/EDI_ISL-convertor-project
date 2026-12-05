"""CORS policy tests: the local API must not be callable from arbitrary websites."""

from __future__ import annotations

import pytest

from pipeline.app import create_app


class _FakePipeline:
    def health(self):
        return {"status": "ok", "models": {}}


@pytest.fixture()
def client():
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
