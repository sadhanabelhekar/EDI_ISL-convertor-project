"""Shared pytest fixtures for SignBridge tests.

Heavy computer-vision dependencies are imported only by tests that request
``shared_registry``. This keeps NLP and security tests lightweight.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CV_DIR = PROJECT_ROOT / "cv-module"
NLP_DIR = PROJECT_ROOT / "nlp-module"
for path in (PROJECT_ROOT, CV_DIR, NLP_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
os.environ.setdefault("KERAS_HOME", str(CV_DIR / ".keras_cache"))


@pytest.fixture(scope="session")
def shared_registry():
    """Load real CV models only for integration tests that explicitly need them."""
    from cv_service import load_models

    registry = load_models(load_sentence_lstm=True)
    yield registry
    if registry.landmark_extractor is not None:
        registry.landmark_extractor.close()
