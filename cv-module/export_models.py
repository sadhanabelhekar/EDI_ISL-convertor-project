"""Export deployable CV model artifacts using the existing training pipelines.

This script preserves stage6_train_classifier.py and stage8_train_lstm.py
untouched while saving the trained models and exact class label mappings
needed for real-time inference.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# Ensure Keras cache is writable even inside restricted environments
os.environ.setdefault("KERAS_HOME", str(PROJECT_ROOT / "cv-module" / ".keras_cache"))

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import tensorflow as tf

from shared.config import (
    LANDMARKS_DATA_DIR,
    SENTENCE_FEATURE_DIM,
    SENTENCE_LSTM_METADATA_PATH,
    SENTENCE_LSTM_MODEL_PATH,
    SEQUENCE_DATA_DIR,
    SEQUENCE_LENGTH,
    WORD_RF_METADATA_PATH,
    WORD_RF_MODEL_PATH,
)

MIN_SAMPLES_PER_WORD = 8

ONLY_SENTENCES = [
    "thank you so much", "nice to meet you", "you are welcome",
    "how are things", "can i help you", "can you repeat that please",
    "could you please talk slower", "i do not agree", "what do you think",
    "what you want", "what happened", "what are you doing",
    "i really appreciate it", "tell me truth", "try to understand",
    "that is so kind of you",
]


def export_word_rf() -> None:
    """Train and save the 23-word Random Forest model matching stage6_train_classifier.py."""
    X, y = [], []
    class_counts: dict[str, int] = {}

    for filename in sorted(os.listdir(LANDMARKS_DATA_DIR)):
        if not filename.endswith(".npy"):
            continue
        word = filename[:-4]
        data = np.load(LANDMARKS_DATA_DIR / filename)
        if len(data) < MIN_SAMPLES_PER_WORD:
            continue
        class_counts[word] = int(len(data))
        for row in data:
            X.append(row)
            y.append(word)

    X_arr = np.array(X, dtype=np.float32)
    y_arr = np.array(y)

    X_train, X_test, y_train, y_test = train_test_split(
        X_arr, y_arr, test_size=0.2, random_state=42, stratify=y_arr
    )

    eval_clf = RandomForestClassifier(
        n_estimators=100, random_state=42, class_weight="balanced"
    )
    eval_clf.fit(X_train, y_train)
    eval_acc = float(accuracy_score(y_test, eval_clf.predict(X_test)))

    # Fit deployable model on all available samples after recording honest 80/20 eval
    deploy_clf = RandomForestClassifier(
        n_estimators=100, random_state=42, class_weight="balanced"
    )
    deploy_clf.fit(X_arr, y_arr)

    joblib.dump(deploy_clf, WORD_RF_MODEL_PATH)
    metadata = {
        "model_type": "RandomForestClassifier",
        "feature_dim": int(X_arr.shape[1]),
        "min_samples_per_word": MIN_SAMPLES_PER_WORD,
        "classes": list(deploy_clf.classes_),
        "num_classes": len(deploy_clf.classes_),
        "total_samples": int(len(X_arr)),
        "eval_split_accuracy": round(eval_acc, 4),
        "class_counts": class_counts,
        "preprocessing": "raw_mediapipe_hand_landmarks_21x3_first_hand",
    }
    with open(WORD_RF_METADATA_PATH, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    print(
        f"[Word RF] Saved {WORD_RF_MODEL_PATH.name} "
        f"({metadata['num_classes']} classes, 80/20 eval acc={eval_acc * 100:.1f}%)"
    )


def _augment_sequence(seq: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    real_frames = np.any(seq != 0, axis=1)
    pts = seq.reshape(SEQUENCE_LENGTH, -1, 3).copy()

    angle = np.deg2rad(rng.uniform(-10, 10))
    c, s = np.cos(angle), np.sin(angle)
    rot = np.array([[c, -s], [s, c]])
    pts[:, :, :2] = pts[:, :, :2] @ rot.T

    pts *= rng.uniform(0.9, 1.1)
    pts += rng.normal(0, 0.005, pts.shape)

    out = pts.reshape(SEQUENCE_LENGTH, SENTENCE_FEATURE_DIM)
    out[~real_frames] = 0.0

    k = int(rng.integers(0, 3))
    if k > 0:
        out = np.vstack([out[k:], np.zeros((k, SENTENCE_FEATURE_DIM))])
    return out


def _augment_training_set(
    X_train: np.ndarray, y_train: np.ndarray, copies: int = 8, seed: int = 42
) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    X_new, y_new = [X_train], [y_train]
    for _ in range(copies):
        X_new.append(np.array([_augment_sequence(s, rng) for s in X_train]))
        y_new.append(y_train)
    return np.concatenate(X_new), np.concatenate(y_new)


def export_sentence_lstm() -> None:
    """Train and save the 2-hand 16-sentence LSTM matching stage8_train_lstm.py."""
    labels_file = SEQUENCE_DATA_DIR / "labels.json"
    with open(labels_file, "r", encoding="utf-8") as fh:
        labels_map = json.load(fh)

    X, y_text = [], []
    for filename, sentence in labels_map.items():
        if sentence not in ONLY_SENTENCES:
            continue
        seq = np.load(SEQUENCE_DATA_DIR / filename)
        if seq.shape != (SEQUENCE_LENGTH, SENTENCE_FEATURE_DIM):
            continue
        X.append(seq)
        y_text.append(sentence)

    X_arr = np.array(X, dtype=np.float32)
    encoder = LabelEncoder()
    y_arr = encoder.fit_transform(y_text)
    num_classes = len(encoder.classes_)

    X_train, X_test, y_train, y_test = train_test_split(
        X_arr, y_arr, test_size=0.2, random_state=42, stratify=y_arr
    )
    X_aug, y_aug = _augment_training_set(X_train, y_train, copies=8, seed=42)

    tf.keras.backend.clear_session()
    model = tf.keras.models.Sequential([
        tf.keras.layers.Input(shape=(SEQUENCE_LENGTH, SENTENCE_FEATURE_DIM)),
        tf.keras.layers.Masking(mask_value=0.0),
        tf.keras.layers.LSTM(64, return_sequences=True),
        tf.keras.layers.LSTM(32),
        tf.keras.layers.Dense(32, activation="relu"),
        tf.keras.layers.Dropout(0.3),
        tf.keras.layers.Dense(num_classes, activation="softmax"),
    ])
    model.compile(
        optimizer="adam",
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    model.fit(X_aug, y_aug, epochs=60, batch_size=32, verbose=0)

    y_pred = np.argmax(model.predict(X_test, verbose=0), axis=1)
    eval_acc = float(accuracy_score(y_test, y_pred))

    model.save(SENTENCE_LSTM_MODEL_PATH)
    metadata = {
        "model_type": "KerasSequentialLSTM",
        "sequence_length": SEQUENCE_LENGTH,
        "feature_dim": SENTENCE_FEATURE_DIM,
        "classes": list(encoder.classes_),
        "num_classes": num_classes,
        "total_sequences": int(len(X_arr)),
        "eval_split_accuracy": round(eval_acc, 4),
        "preprocessing": "two_hand_wrist_relative_20x126",
    }
    with open(SENTENCE_LSTM_METADATA_PATH, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    print(
        f"[Sentence LSTM] Saved {SENTENCE_LSTM_MODEL_PATH.name} "
        f"({num_classes} classes, 80/20 eval acc={eval_acc * 100:.1f}%)"
    )


if __name__ == "__main__":
    export_word_rf()
    export_sentence_lstm()
