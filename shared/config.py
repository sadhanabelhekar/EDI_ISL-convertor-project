"""Centralized paths and runtime configuration for SignBridge."""

from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

SHARED_DIR = PROJECT_ROOT / "shared"
CV_MODULE_DIR = PROJECT_ROOT / "cv-module"
CV_MODELS_DIR = CV_MODULE_DIR / "models"
LANDMARKS_DATA_DIR = CV_MODELS_DIR / "landmarks_data"
SEQUENCE_DATA_DIR = CV_MODELS_DIR / "sequence_data"

NLP_MODULE_DIR = PROJECT_ROOT / "nlp-module"
PIPELINE_DIR = PROJECT_ROOT / "pipeline"
DATA_DIR = PROJECT_ROOT / "data"
TESTS_DIR = PROJECT_ROOT / "tests"

# Shared JSON data files
VOCABULARY_PATH = SHARED_DIR / "vocabulary.json"
VOCABULARY_V2_PATH = SHARED_DIR / "vocabulary_v2.json"
VOCABULARY_MAPPING_PATH = SHARED_DIR / "vocabulary_mapping.json"
SIGN_GLOSSES_CSV_PATH = DATA_DIR / "ISL_Corpus_sign_glosses.csv"

# Custom genuine dataset recordings
CUSTOM_RECORDINGS_DIR = DATA_DIR / "custom_recordings"
CUSTOM_WORDS_DIR = CUSTOM_RECORDINGS_DIR / "words"
CUSTOM_SENTENCES_DIR = CUSTOM_RECORDINGS_DIR / "sentences"

# Model artifacts (v1 baseline — preserved untouched)
HAND_LANDMARKER_TASK_PATH = CV_MODELS_DIR / "hand_landmarker.task"
WORD_RF_MODEL_PATH = CV_MODELS_DIR / "word_rf_model.joblib"
WORD_RF_METADATA_PATH = CV_MODELS_DIR / "word_rf_metadata.json"
SENTENCE_LSTM_MODEL_PATH = CV_MODELS_DIR / "lstm_sentence_2hand_model.keras"
SENTENCE_LSTM_METADATA_PATH = CV_MODELS_DIR / "lstm_sentence_2hand_metadata.json"
LEGACY_SENTENCE_LSTM_PATH = CV_MODELS_DIR / "lstm_sentence_model.keras"

# Model artifacts (v2 improved — versioned separately)
CV_MODELS_V2_DIR = CV_MODELS_DIR / "v2"
WORD_V2_MODEL_PATH = CV_MODELS_V2_DIR / "word_v2_model.joblib"
WORD_V2_METADATA_PATH = CV_MODELS_V2_DIR / "word_v2_metadata.json"
SENTENCE_V2_MODEL_PATH = CV_MODELS_V2_DIR / "sentence_v2_model.keras"
SENTENCE_V2_METADATA_PATH = CV_MODELS_V2_DIR / "sentence_v2_metadata.json"

# History persistence
HISTORY_FILE_PATH = PIPELINE_DIR / "translation_history.json"

# CV inference thresholds
WORD_CONFIDENCE_THRESHOLD = 0.35
WORD_V2_CONFIDENCE_THRESHOLD = 0.30
SENTENCE_CONFIDENCE_THRESHOLD = 0.45
SEQUENCE_LENGTH = 20
WORD_FEATURE_DIM = 63
SENTENCE_FEATURE_DIM = 126
WORD_V2_FEATURE_DIM = 126
SENTENCE_V2_FEATURE_DIM = 252
DUPLICATE_COOLDOWN_SECONDS = 2.0
OSCILLATION_SUPPRESSION_SECONDS = 2.5
SENTENCE_INACTIVITY_TIMEOUT_SECONDS = 5.0
STABILITY_WINDOW_SIZE = 3
STABILITY_MIN_VOTES = 2

# Server defaults
API_HOST = "127.0.0.1"
API_PORT = 5000

# Experimental multimodal pipeline (hand + face + pose)
MULTIMODAL_FEATURE_DIM = 227
MULTIMODAL_SEQUENCE_FEATURE_DIM = MULTIMODAL_FEATURE_DIM * 2

MULTIMODAL_RECORDINGS_DIR = DATA_DIR / "multimodal_recordings"
MULTIMODAL_WORDS_DIR = MULTIMODAL_RECORDINGS_DIR / "words"
MULTIMODAL_SENTENCES_DIR = MULTIMODAL_RECORDINGS_DIR / "sentences"

FACE_LANDMARKER_TASK_PATH = CV_MODELS_DIR / "face_landmarker.task"
POSE_LANDMARKER_TASK_PATH = CV_MODELS_DIR / "pose_landmarker_lite.task"

CV_MODELS_MULTIMODAL_DIR = CV_MODELS_DIR / "multimodal"
WORD_MULTIMODAL_MODEL_PATH = CV_MODELS_MULTIMODAL_DIR / "word_multimodal_model.joblib"
WORD_MULTIMODAL_METADATA_PATH = CV_MODELS_MULTIMODAL_DIR / "word_multimodal_metadata.json"
SENTENCE_MULTIMODAL_MODEL_PATH = CV_MODELS_MULTIMODAL_DIR / "sentence_multimodal_model.keras"
SENTENCE_MULTIMODAL_METADATA_PATH = CV_MODELS_MULTIMODAL_DIR / "sentence_multimodal_metadata.json"
