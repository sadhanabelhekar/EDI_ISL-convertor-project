"""Model loading and health metadata for SignBridge CV models."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from shared.config import (
    CV_MODULE_DIR,
    HAND_LANDMARKER_TASK_PATH,
    SENTENCE_LSTM_METADATA_PATH,
    SENTENCE_LSTM_MODEL_PATH,
    WORD_RF_METADATA_PATH,
    WORD_RF_MODEL_PATH,
)
from .landmarks import HandLandmarkExtractor


@dataclass
class ModelRegistry:
    """Holds loaded CV models, metadata, and any startup load errors."""

    landmark_extractor: HandLandmarkExtractor | None = None
    word_rf_model: Any = None
    word_rf_metadata: dict[str, Any] = field(default_factory=dict)
    sentence_lstm_model: Any = None
    sentence_lstm_metadata: dict[str, Any] = field(default_factory=dict)
    errors: dict[str, str] = field(default_factory=dict)

    def health_summary(self) -> dict[str, Any]:
        """Return model readiness status for /api/health."""
        return {
            "hand_landmarker": {
                "loaded": self.landmark_extractor is not None,
                "error": self.errors.get("hand_landmarker"),
            },
            "word_rf": {
                "loaded": self.word_rf_model is not None,
                "num_classes": self.word_rf_metadata.get("num_classes", 0),
                "classes": self.word_rf_metadata.get("classes", []),
                "eval_split_accuracy": self.word_rf_metadata.get("eval_split_accuracy"),
                "error": self.errors.get("word_rf"),
            },
            "sentence_lstm": {
                "loaded": self.sentence_lstm_model is not None,
                "num_classes": self.sentence_lstm_metadata.get("num_classes", 0),
                "classes": self.sentence_lstm_metadata.get("classes", []),
                "input_shape": [
                    self.sentence_lstm_metadata.get("sequence_length", 20),
                    self.sentence_lstm_metadata.get("feature_dim", 126),
                ],
                "eval_split_accuracy": self.sentence_lstm_metadata.get("eval_split_accuracy"),
                "error": self.errors.get("sentence_lstm"),
            },
        }


def _load_json(path: Path) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def load_models(load_sentence_lstm: bool = True) -> ModelRegistry:
    """Load MediaPipe HandLandmarker, Random Forest word model, and optional 2-hand LSTM."""
    registry = ModelRegistry()

    # 1. MediaPipe HandLandmarker
    try:
        registry.landmark_extractor = HandLandmarkExtractor(HAND_LANDMARKER_TASK_PATH)
    except Exception as exc:
        registry.errors["hand_landmarker"] = str(exc)

    # 2. Word-level Random Forest
    try:
        if not WORD_RF_MODEL_PATH.exists():
            raise FileNotFoundError(
                f"Word model not found at {WORD_RF_MODEL_PATH}. Run cv-module/export_models.py first."
            )
        import joblib

        registry.word_rf_model = joblib.load(WORD_RF_MODEL_PATH)
        if WORD_RF_METADATA_PATH.exists():
            registry.word_rf_metadata = _load_json(WORD_RF_METADATA_PATH)
        else:
            registry.word_rf_metadata = {
                "classes": list(registry.word_rf_model.classes_),
                "num_classes": len(registry.word_rf_model.classes_),
            }
    except Exception as exc:
        registry.errors["word_rf"] = str(exc)

    # 3. Sentence-level 2-hand LSTM
    if load_sentence_lstm:
        try:
            if not SENTENCE_LSTM_MODEL_PATH.exists():
                raise FileNotFoundError(
                    f"Sentence LSTM model not found at {SENTENCE_LSTM_MODEL_PATH}."
                )
            if not SENTENCE_LSTM_METADATA_PATH.exists():
                raise FileNotFoundError(
                    f"Sentence LSTM metadata not found at {SENTENCE_LSTM_METADATA_PATH}."
                )

            os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
            os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
            os.environ.setdefault("KERAS_HOME", str(CV_MODULE_DIR / ".keras_cache"))

            import tensorflow as tf

            registry.sentence_lstm_model = tf.keras.models.load_model(
                str(SENTENCE_LSTM_MODEL_PATH)
            )
            registry.sentence_lstm_metadata = _load_json(SENTENCE_LSTM_METADATA_PATH)
        except Exception as exc:
            registry.errors["sentence_lstm"] = str(exc)

    return registry
