"""Shared pytest fixtures for SignBridge tests."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CV_DIR = PROJECT_ROOT / "cv-module"
NLP_DIR = PROJECT_ROOT / "nlp-module"

for p in (str(PROJECT_ROOT), str(CV_DIR), str(NLP_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
os.environ.setdefault("KERAS_HOME", str(CV_DIR / ".keras_cache"))

from cv_service import load_models  # noqa: E402


@pytest.fixture(scope="session")
def shared_registry():
    """Load MediaPipe and ML models once per test session to avoid C-handle teardown bugs."""
    registry = load_models(load_sentence_lstm=True)
    yield registry
    if registry.landmark_extractor is not None:
        registry.landmark_extractor.close()
