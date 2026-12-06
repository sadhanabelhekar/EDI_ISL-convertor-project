"""Model loading and health metadata for SignBridge CV models (v1 & v2)."""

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
    SENTENCE_V2_METADATA_PATH,
    SENTENCE_V2_MODEL_PATH,
    WORD_RF_METADATA_PATH,
    WORD_RF_MODEL_PATH,
    WORD_V2_METADATA_PATH,
    WORD_V2_MODEL_PATH,
    WORD_MULTIMODAL_MODEL_PATH,
    WORD_MULTIMODAL_METADATA_PATH,
    SENTENCE_MULTIMODAL_MODEL_PATH,
    SENTENCE_MULTIMODAL_METADATA_PATH,
)
from .landmarks import HandLandmarkExtractor


@dataclass
class ModelRegistry:
    """Holds loaded v1 and v2 CV models, metadata, and any startup load errors."""

    landmark_extractor: HandLandmarkExtractor | None = None
    word_rf_model: Any = None
    word_rf_metadata: dict[str, Any] = field(default_factory=dict)
    sentence_lstm_model: Any = None
    sentence_lstm_metadata: dict[str, Any] = field(default_factory=dict)
    word_v2_model: Any = None
    word_v2_metadata: dict[str, Any] = field(default_factory=dict)
    sentence_v2_model: Any = None
    sentence_v2_metadata: dict[str, Any] = field(default_factory=dict)
    word_multimodal_model: Any = None
    word_multimodal_metadata: dict[str, Any] = field(default_factory=dict)
    sentence_multimodal_model: Any = None
    sentence_multimodal_metadata: dict[str, Any] = field(default_factory=dict)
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
            "word_v2": {
                "loaded": self.word_v2_model is not None,
                "selected_model": self.word_v2_metadata.get("selected_model"),
                "num_classes": self.word_v2_metadata.get("num_classes", 0),
                "classes": self.word_v2_metadata.get("classes", []),
                "eval_split_accuracy": self.word_v2_metadata.get("eval_split_accuracy"),
                "cv5_accuracy": self.word_v2_metadata.get("cv5_accuracy"),
                "custom_samples_included": self.word_v2_metadata.get("custom_samples_included", 0),
                "error": self.errors.get("word_v2"),
            },
            "word_multimodal": {
                "loaded": self.word_multimodal_model is not None,
                "classes": self.word_multimodal_metadata.get("classes", []),
                "test_accuracy": self.word_multimodal_metadata.get("test_accuracy"),
                "error": self.errors.get("word_multimodal"),
            },
            "sentence_multimodal": {
                "loaded": self.sentence_multimodal_model is not None,
                "classes": self.sentence_multimodal_metadata.get("classes", []),
                "test_accuracy": self.sentence_multimodal_metadata.get("test_accuracy"),
                "error": self.errors.get("sentence_multimodal"),
            },
            "sentence_v2": {
                "loaded": self.sentence_v2_model is not None,
                "model_type": self.sentence_v2_metadata.get("model_type"),
                "num_classes": self.sentence_v2_metadata.get("num_classes", 0),
                "classes": self.sentence_v2_metadata.get("classes", []),
                "input_shape": [
                    self.sentence_v2_metadata.get("sequence_length", 20),
                    self.sentence_v2_metadata.get("feature_dim", 252),
                ],
                "eval_split_accuracy": self.sentence_v2_metadata.get("eval_split_accuracy"),
                "custom_takes_included": self.sentence_v2_metadata.get("custom_takes_included", 0),
                "error": self.errors.get("sentence_v2"),
            },
        }


def _load_json(path: Path) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def reload_v2_models(registry: ModelRegistry, load_sentence: bool = True) -> ModelRegistry:
    """Load or reload v2 models in-place without recreating MediaPipe HandLandmarker."""
    registry.errors.pop("word_v2", None)
    registry.errors.pop("sentence_v2", None)

    try:
        if not WORD_V2_MODEL_PATH.exists():
            raise FileNotFoundError(
                f"v2 word model not found at {WORD_V2_MODEL_PATH}. Run train_v2_models.py first."
            )
        import joblib

        registry.word_v2_model = joblib.load(WORD_V2_MODEL_PATH)
        if WORD_V2_METADATA_PATH.exists():
            registry.word_v2_metadata = _load_json(WORD_V2_METADATA_PATH)
        else:
            registry.word_v2_metadata = {"classes": [], "num_classes": 0}
    except Exception as exc:
        registry.word_v2_model = None
        registry.errors["word_v2"] = str(exc)

    if load_sentence:
        try:
            if not SENTENCE_V2_MODEL_PATH.exists():
                raise FileNotFoundError(
                    f"v2 sentence model not found at {SENTENCE_V2_MODEL_PATH}."
                )
            if not SENTENCE_V2_METADATA_PATH.exists():
                raise FileNotFoundError(
                    f"v2 sentence metadata not found at {SENTENCE_V2_METADATA_PATH}."
                )

            os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
            os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
            os.environ.setdefault("KERAS_HOME", str(CV_MODULE_DIR / ".keras_cache"))

            import tensorflow as tf

            registry.sentence_v2_model = tf.keras.models.load_model(
                str(SENTENCE_V2_MODEL_PATH)
            )
            registry.sentence_v2_metadata = _load_json(SENTENCE_V2_METADATA_PATH)
        except Exception as exc:
            registry.sentence_v2_model = None
            registry.errors["sentence_v2"] = str(exc)

    return registry



def reload_multimodal_models(registry: ModelRegistry) -> ModelRegistry:
    """Load experimental multimodal models without affecting v1/v2 models."""
    import joblib

    for key in ("word_multimodal", "sentence_multimodal"):
        registry.errors.pop(key, None)

    try:
        if not WORD_MULTIMODAL_MODEL_PATH.exists():
            raise FileNotFoundError("Multimodal word model has not been trained yet.")
        saved = joblib.load(WORD_MULTIMODAL_MODEL_PATH)
        registry.word_multimodal_model = saved["model"]
        registry.word_multimodal_metadata = (
            _load_json(WORD_MULTIMODAL_METADATA_PATH)
            if WORD_MULTIMODAL_METADATA_PATH.exists()
            else {"classes": list(saved["label_encoder"].classes_)}
        )
    except Exception as exc:
        registry.word_multimodal_model = None
        registry.errors["word_multimodal"] = str(exc)

    try:
        if not SENTENCE_MULTIMODAL_MODEL_PATH.exists():
            raise FileNotFoundError("Multimodal sentence model has not been trained yet.")
        if not SENTENCE_MULTIMODAL_METADATA_PATH.exists():
            raise FileNotFoundError("Multimodal sentence metadata is missing.")

        os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
        os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
        os.environ.setdefault("KERAS_HOME", str(CV_MODULE_DIR / ".keras_cache"))
        import tensorflow as tf

        registry.sentence_multimodal_model = tf.keras.models.load_model(
            str(SENTENCE_MULTIMODAL_MODEL_PATH)
        )
        registry.sentence_multimodal_metadata = _load_json(
            SENTENCE_MULTIMODAL_METADATA_PATH
        )
    except Exception as exc:
        registry.sentence_multimodal_model = None
        registry.errors["sentence_multimodal"] = str(exc)

    return registry


def load_models(load_sentence_lstm: bool = True, load_v2: bool = True) -> ModelRegistry:
    """Load MediaPipe HandLandmarker, v1 models, and optional v2 models."""
    registry = ModelRegistry()

    # 1. MediaPipe HandLandmarker
    try:
        registry.landmark_extractor = HandLandmarkExtractor(HAND_LANDMARKER_TASK_PATH)
    except Exception as exc:
        registry.errors["hand_landmarker"] = str(exc)

    # 2. v1 Word-level Random Forest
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

    # 3. v1 Sentence-level 2-hand LSTM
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

    # 4. v2 Improved models (if available on disk)
    if load_v2:
        reload_v2_models(registry, load_sentence=load_sentence_lstm)

    # Experimental models are optional; missing files do not affect v1/v2.
    reload_multimodal_models(registry)

    return registry
