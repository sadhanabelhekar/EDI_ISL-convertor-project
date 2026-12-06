"""Train separate experimental SignBridge hand + face + pose models."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CV_DIR = PROJECT_ROOT / "cv-module"

for path in (PROJECT_ROOT, CV_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import joblib
import numpy as np
import tensorflow as tf
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder

from cv_service.multimodal_features import build_multimodal_sequence_features, normalize_multimodal_frame
from shared.config import (
    MULTIMODAL_WORDS_DIR,
    MULTIMODAL_SENTENCES_DIR,
    MULTIMODAL_FEATURE_DIM,
    SEQUENCE_LENGTH,
    CV_MODELS_MULTIMODAL_DIR,
    WORD_MULTIMODAL_MODEL_PATH,
    WORD_MULTIMODAL_METADATA_PATH,
    SENTENCE_MULTIMODAL_MODEL_PATH,
    SENTENCE_MULTIMODAL_METADATA_PATH,
)

RANDOM_STATE = 42
MIN_WORD_TAKES_PER_CLASS = 2
MIN_SENTENCE_TAKES_PER_CLASS = 5


def _metadata(path: Path) -> dict[str, Any]:
    metadata_path = path.with_suffix(".json")
    if not metadata_path.exists():
        raise ValueError(f"Missing metadata file: {metadata_path}")
    with metadata_path.open("r", encoding="utf-8") as file:
        return json.load(file)


def _save_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as file:
        json.dump(payload, file, indent=2)


def _split_take_groups(
    labels: np.ndarray,
    groups: np.ndarray,
    test_fraction: float = 0.2,
) -> tuple[np.ndarray, np.ndarray]:
    """Split complete takes within each class; never split frames of one take."""
    rng = np.random.default_rng(RANDOM_STATE)
    train_indices: list[int] = []
    test_indices: list[int] = []

    for label in np.unique(labels):
        indices = np.where(labels == label)[0]
        unique_groups = np.unique(groups[indices])

        if len(unique_groups) < 2:
            raise ValueError(
                f"Class {label!r} needs at least 2 independent takes for evaluation."
            )

        shuffled = rng.permutation(unique_groups)
        count = max(1, round(len(shuffled) * test_fraction))
        count = min(count, len(shuffled) - 1)
        held_out = set(shuffled[:count].tolist())

        for index in indices:
            if groups[index] in held_out:
                test_indices.append(int(index))
            else:
                train_indices.append(int(index))

    return np.asarray(train_indices), np.asarray(test_indices)


def _load_word_data():
    samples, labels, groups, signers = [], [], [], []
    if not MULTIMODAL_WORDS_DIR.exists():
        raise ValueError("No multimodal word recordings directory exists.")

    for file in sorted(MULTIMODAL_WORDS_DIR.rglob("*.npy")):
        meta = _metadata(file)
        data = np.load(file, allow_pickle=False)

        if data.ndim != 2 or data.shape[1] != MULTIMODAL_FEATURE_DIM:
            raise ValueError(f"Invalid word feature shape in {file}: {data.shape}")

        take_id = str(meta.get("take_id", file.stem))
        label = str(meta.get("label", file.parent.name))
        signer = str(meta.get("signer", "unknown"))

        for frame in data:
            samples.append(normalize_multimodal_frame(frame))
            labels.append(label)
            groups.append(take_id)
            signers.append(signer)

    if not samples:
        raise ValueError("No multimodal word recordings found.")

    return (
        np.asarray(samples, dtype=np.float32),
        np.asarray(labels),
        np.asarray(groups),
        np.asarray(signers),
    )


def train_word_model() -> dict[str, Any]:
    X, labels, groups, signers = _load_word_data()

    take_counts = {
        label: len(np.unique(groups[labels == label]))
        for label in np.unique(labels)
    }
    eligible = {
        label for label, count in take_counts.items()
        if count >= MIN_WORD_TAKES_PER_CLASS
    }
    keep = np.asarray([label in eligible for label in labels])

    X, labels, groups, signers = (
        X[keep], labels[keep], groups[keep], signers[keep]
    )

    if len(np.unique(labels)) < 2:
        raise ValueError(
            "Need at least 2 word classes with 2 or more independent takes each."
        )

    encoder = LabelEncoder()
    y = encoder.fit_transform(labels)

    train_idx, test_idx = _split_take_groups(y, groups)
    model = ExtraTreesClassifier(
        n_estimators=400,
        random_state=RANDOM_STATE,
        class_weight="balanced",
        min_samples_leaf=1,
        n_jobs=-1,
    )
    model.fit(X[train_idx], y[train_idx])

    predictions = model.predict(X[test_idx])
    accuracy = float(accuracy_score(y[test_idx], predictions))
    report = classification_report(
        y[test_idx],
        predictions,
        labels=np.arange(len(encoder.classes_)),
        target_names=encoder.classes_,
        output_dict=True,
        zero_division=0,
    )
    matrix = confusion_matrix(
        y[test_idx], predictions, labels=np.arange(len(encoder.classes_))
    ).tolist()

    # Final deployable model is fitted on all eligible recordings.
    model.fit(X, y)

    CV_MODELS_MULTIMODAL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {"model": model, "label_encoder": encoder},
        WORD_MULTIMODAL_MODEL_PATH,
    )

    result = {
        "model_type": "ExtraTrees_multimodal",
        "feature_dim": MULTIMODAL_FEATURE_DIM,
        "classes": encoder.classes_.tolist(),
        "samples": int(len(X)),
        "takes": int(len(np.unique(groups))),
        "signers": sorted(np.unique(signers).tolist()),
        "takes_per_class": take_counts,
        "split": "recording/take-level, stratified by class",
        "test_accuracy": accuracy,
        "classification_report": report,
        "confusion_matrix": matrix,
        "warning": "Recording-independent evaluation; signer independence is not guaranteed.",
    }
    _save_json(WORD_MULTIMODAL_METADATA_PATH, result)
    return result


def _load_sentence_data():
    sequences, labels, groups, signers = [], [], [], []

    if not MULTIMODAL_SENTENCES_DIR.exists():
        raise ValueError("No multimodal sentence recordings directory exists.")

    for file in sorted(MULTIMODAL_SENTENCES_DIR.rglob("*.npy")):
        meta = _metadata(file)
        data = np.load(file, allow_pickle=False)

        expected = (SEQUENCE_LENGTH, MULTIMODAL_FEATURE_DIM)
        if data.shape != expected:
            raise ValueError(f"Invalid sentence shape in {file}: {data.shape}")

        label = str(meta.get("sentence", file.parent.name))
        sequences.append(data.astype(np.float32))
        labels.append(label)
        groups.append(str(meta.get("take_id", file.stem)))
        signers.append(str(meta.get("signer", "unknown")))

    if not sequences:
        raise ValueError("No multimodal sentence recordings found.")

    return (
        np.asarray(sequences, dtype=np.float32),
        np.asarray(labels),
        np.asarray(groups),
        np.asarray(signers),
    )


def _build_sentence_model(num_classes: int) -> tf.keras.Model:
    inputs = tf.keras.Input(
        shape=(SEQUENCE_LENGTH, MULTIMODAL_FEATURE_DIM * 2)
    )
    x = tf.keras.layers.Conv1D(
        96, kernel_size=3, padding="same", activation="relu"
    )(inputs)
    x = tf.keras.layers.Dropout(0.25)(x)
    x = tf.keras.layers.Bidirectional(
        tf.keras.layers.LSTM(48, return_sequences=True)
    )(x)
    x = tf.keras.layers.Bidirectional(
        tf.keras.layers.LSTM(32)
    )(x)
    x = tf.keras.layers.Dense(64, activation="relu")(x)
    x = tf.keras.layers.Dropout(0.35)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)

    model = tf.keras.Model(inputs, outputs)
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.001),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def train_sentence_model() -> dict[str, Any]:
    sequences, labels, groups, signers = _load_sentence_data()

    take_counts = {
        label: len(np.unique(groups[labels == label]))
        for label in np.unique(labels)
    }
    eligible = {
        label for label, count in take_counts.items()
        if count >= MIN_SENTENCE_TAKES_PER_CLASS
    }
    keep = np.asarray([label in eligible for label in labels])
    sequences, labels, groups, signers = (
        sequences[keep], labels[keep], groups[keep], signers[keep]
    )

    if len(np.unique(labels)) < 2:
        raise ValueError(
            "Need at least 2 sentence classes with 5 or more independent takes each."
        )

    encoder = LabelEncoder()
    y = encoder.fit_transform(labels)

    trainval_idx, test_idx = _split_take_groups(y, groups, 0.2)

    # Validation is also separated by complete takes.
    train_relative, val_relative = _split_take_groups(
        y[trainval_idx], groups[trainval_idx], 0.2
    )
    train_idx = trainval_idx[train_relative]
    val_idx = trainval_idx[val_relative]

    X = np.asarray(
        [build_multimodal_sequence_features(seq) for seq in sequences],
        dtype=np.float32,
    )

    tf.keras.utils.set_random_seed(RANDOM_STATE)
    model = _build_sentence_model(len(encoder.classes_))
    early_stop = tf.keras.callbacks.EarlyStopping(
        monitor="val_loss",
        patience=12,
        restore_best_weights=True,
    )

    model.fit(
        X[train_idx],
        y[train_idx],
        validation_data=(X[val_idx], y[val_idx]),
        epochs=120,
        batch_size=16,
        callbacks=[early_stop],
        verbose=1,
    )

    test_loss, test_accuracy = model.evaluate(
        X[test_idx], y[test_idx], verbose=0
    )
    predictions = np.argmax(model.predict(X[test_idx], verbose=0), axis=1)

    report = classification_report(
        y[test_idx],
        predictions,
        labels=np.arange(len(encoder.classes_)),
        target_names=encoder.classes_,
        output_dict=True,
        zero_division=0,
    )
    matrix = confusion_matrix(
        y[test_idx], predictions, labels=np.arange(len(encoder.classes_))
    ).tolist()

    # Train final deployable model on all eligible sequences.
    tf.keras.utils.set_random_seed(RANDOM_STATE)
    final_model = _build_sentence_model(len(encoder.classes_))
    final_model.fit(
        X, y, epochs=max(1, len(model.history.epoch)), batch_size=16, verbose=1
    )

    CV_MODELS_MULTIMODAL_DIR.mkdir(parents=True, exist_ok=True)
    final_model.save(SENTENCE_MULTIMODAL_MODEL_PATH)

    unique_signers = sorted(np.unique(signers).tolist())
    signer_independent = len(unique_signers) >= 2

    result = {
        "model_type": "Conv1D_BiLSTM_multimodal",
        "raw_feature_dim": MULTIMODAL_FEATURE_DIM,
        "training_feature_dim": MULTIMODAL_FEATURE_DIM * 2,
        "sequence_length": SEQUENCE_LENGTH,
        "classes": encoder.classes_.tolist(),
        "samples": int(len(X)),
        "takes": int(len(np.unique(groups))),
        "signers": unique_signers,
        "takes_per_class": take_counts,
        "split": "recording/take-level train/validation/test",
        "signer_independent_evaluation": False,
        "signer_independent_possible": signer_independent,
        "test_accuracy": float(test_accuracy),
        "test_loss": float(test_loss),
        "classification_report": report,
        "confusion_matrix": matrix,
        "warning": "Test results are recording-independent, not signer-independent.",
    }
    _save_json(SENTENCE_MULTIMODAL_METADATA_PATH, result)
    return result


def main() -> None:
    CV_MODELS_MULTIMODAL_DIR.mkdir(parents=True, exist_ok=True)
    results = {}

    for name, function in (
        ("word", train_word_model),
        ("sentence", train_sentence_model),
    ):
        try:
            results[name] = function()
            print(f"\n{name.upper()} TRAINING COMPLETE")
            print(json.dumps(results[name], indent=2))
        except Exception as exc:
            results[name] = {"status": "not_trained", "reason": str(exc)}
            print(f"\n{name.upper()} NOT TRAINED: {exc}")

    _save_json(CV_MODELS_MULTIMODAL_DIR / "training_summary.json", results)


if __name__ == "__main__":
    main()
