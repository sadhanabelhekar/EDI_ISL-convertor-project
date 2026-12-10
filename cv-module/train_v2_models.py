"""Train and honestly evaluate SignBridge v2 models.

Uses canonical normalized word features (normalize_word_v2_126) and
252-dim position+velocity sequence features on genuine ISL-CSLRT data plus
any genuine user recordings in data/custom_recordings/.

Evaluation guarantees:
- Word v2 uses group-aware splitting by take_id so frames from the same
  custom burst take never appear in both training and testing.
- Sentence v2 splits trainval into separate train and validation sets for
  EarlyStopping; the held-out 80/20 test set is never used for model selection
  or early stopping.
- Never overwrites v1 models (word_rf_model.joblib / lstm_sentence_2hand_model.keras).
"""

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
for p in (str(PROJECT_ROOT), str(CV_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

os.environ.setdefault("KERAS_HOME", str(CV_DIR / ".keras_cache"))

import joblib
import numpy as np
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold, cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.svm import SVC
import tensorflow as tf

from cv_service.features_v2 import build_sequence_v2_features, normalize_word_v2_126
from shared.config import (
    CUSTOM_SENTENCES_DIR,
    CUSTOM_WORDS_DIR,
    CV_MODELS_V2_DIR,
    LANDMARKS_DATA_DIR,
    SENTENCE_V2_FEATURE_DIM,
    SENTENCE_V2_METADATA_PATH,
    SENTENCE_V2_MODEL_PATH,
    SEQUENCE_DATA_DIR,
    SEQUENCE_LENGTH,
    WORD_V2_METADATA_PATH,
    WORD_V2_MODEL_PATH,
)

MIN_SAMPLES_PER_WORD = 8
MIN_TAKES_PER_SENTENCE = 4

ONLY_BASELINE_SENTENCES = {
    "thank you so much", "nice to meet you", "you are welcome",
    "how are things", "can i help you", "can you repeat that please",
    "could you please talk slower", "i do not agree", "what do you think",
    "what you want", "what happened", "what are you doing",
    "i really appreciate it", "tell me truth", "try to understand",
    "that is so kind of you",
}


def group_aware_train_test_split(
    X: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Split samples by group_id per class so no take_id appears in both train and test."""
    rng = np.random.default_rng(random_state)
    train_indices: list[int] = []
    test_indices: list[int] = []

    for label in sorted(set(y.tolist())):
        label_mask = y == label
        label_groups = sorted(set(groups[label_mask].tolist()))
        if len(label_groups) <= 1:
            # Single take/group: keep exclusively in train so the take isn't split
            train_indices.extend(np.where(label_mask)[0].tolist())
            continue

        perm = rng.permutation(label_groups)
        n_test_groups = max(1, int(round(len(label_groups) * test_size)))
        if n_test_groups >= len(label_groups):
            n_test_groups = len(label_groups) - 1

        test_grp_set = set(perm[:n_test_groups].tolist())
        for idx in np.where(label_mask)[0].tolist():
            if groups[idx] in test_grp_set:
                test_indices.append(idx)
            else:
                train_indices.append(idx)

    if not test_indices:
        raise RuntimeError("Group-aware split produced an empty test set.")

    train_idx = np.asarray(sorted(train_indices), dtype=int)
    test_idx = np.asarray(sorted(test_indices), dtype=int)
    return X[train_idx], X[test_idx], y[train_idx], y[test_idx]


def train_word_v2() -> dict[str, Any]:
    """Train and benchmark normalized 126-dim word classifiers with group-aware splits."""
    CV_MODELS_V2_DIR.mkdir(parents=True, exist_ok=True)

    # List of (feature_126, group_id, is_custom)
    records_by_class: dict[str, list[tuple[np.ndarray, str, bool]]] = {}

    # 1. Existing ISL-CSLRT static landmarks (each frame is a distinct image sample)
    if LANDMARKS_DATA_DIR.exists():
        for fname in sorted(os.listdir(LANDMARKS_DATA_DIR)):
            if not fname.endswith(".npy"):
                continue
            label = fname[:-4]
            arr = np.load(LANDMARKS_DATA_DIR / fname)
            if arr.ndim == 1:
                arr = arr.reshape(1, -1)
            for idx, row in enumerate(arr):
                if not np.all(np.isfinite(row)) or not np.any(row != 0):
                    continue
                records_by_class.setdefault(label, []).append(
                    (normalize_word_v2_126(row), f"corpus:{label}:{idx}", False)
                )

    # 2. Genuine custom webcam recordings (all frames in one take share take_id group)
    custom_frames_used = 0
    if CUSTOM_WORDS_DIR.exists():
        for label_dir in sorted(CUSTOM_WORDS_DIR.iterdir()):
            if not label_dir.is_dir():
                continue
            label = label_dir.name
            for npy_file in sorted(label_dir.glob("*.npy")):
                take_id = npy_file.stem
                arr = np.load(npy_file)
                if arr.ndim == 1:
                    arr = arr.reshape(1, -1)
                group_id = f"custom:{label}:{take_id}"
                for row in arr:
                    if not np.all(np.isfinite(row)) or not np.any(row != 0):
                        continue
                    records_by_class.setdefault(label, []).append(
                        (normalize_word_v2_126(row), group_id, True)
                    )
                    custom_frames_used += 1

    X, y, groups = [], [], []
    class_counts: dict[str, int] = {}
    excluded: dict[str, int] = {}
    for label in sorted(records_by_class.keys()):
        samples = records_by_class[label]
        if len(samples) < MIN_SAMPLES_PER_WORD:
            excluded[label] = len(samples)
            continue
        class_counts[label] = len(samples)
        for feat, gid, _ in samples:
            X.append(feat)
            y.append(label)
            groups.append(gid)

    if len(class_counts) < 2:
        raise RuntimeError("Need at least 2 word classes with >= 8 genuine samples to train v2.")

    X_arr = np.asarray(X, dtype=np.float32)
    y_arr = np.asarray(y)
    groups_arr = np.asarray(groups)

    X_train, X_test, y_train, y_test = group_aware_train_test_split(
        X_arr, y_arr, groups_arr, test_size=0.2, random_state=42
    )

    candidates = {
        "RandomForest": RandomForestClassifier(
            n_estimators=200, random_state=42, class_weight="balanced"
        ),
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=300, random_state=42, class_weight="balanced"
        ),
        "SVM_RBF": make_pipeline(
            StandardScaler(),
            SVC(
                kernel="rbf",
                C=5.0,
                gamma="scale",
                probability=True,
                class_weight="balanced",
                random_state=42,
            ),
        ),
    }

    # Fixed model: held-out test recordings are not used for model selection.
    best_name = "ExtraTrees"
    best_clf = ExtraTreesClassifier(
        n_estimators=300, random_state=42, class_weight="balanced"
    )
    best_clf.fit(X_train, y_train)
    y_test_pred = best_clf.predict(X_test)
    split_acc = float(accuracy_score(y_test, y_test_pred))

    evaluation_classes = sorted(set(y_test.tolist()))
    train_only_classes = sorted(set(y_train.tolist()) - set(y_test.tolist()))
    test_samples_per_class = {
        label: int(np.sum(y_test == label)) for label in evaluation_classes
    }
    benchmarks = {
        best_name: {
            "cv5_accuracy": None,
            "split_80_20_accuracy": round(split_acc, 4),
        }
    }

    print(
        f"[Word v2] {best_name}: independent group-aware test accuracy="
        f"{split_acc * 100:.1f}%"
    )
    print(
        f"[Word v2] Test coverage: {len(evaluation_classes)}/{len(class_counts)} "
        f"classes; training-only classes: {train_only_classes}"
    )

    # Evaluate detailed precision/recall/F1 and confusion matrix on the 80/20 test split
    sorted_labels = sorted(class_counts.keys())
    cls_report = classification_report(
        y_test, y_test_pred, labels=sorted_labels, output_dict=True, zero_division=0
    )
    cm = confusion_matrix(y_test, y_test_pred, labels=sorted_labels).tolist()
    print("\n[Word v2] 80/20 Test Classification Report:")
    print(classification_report(y_test, y_test_pred, labels=sorted_labels, zero_division=0))

    # Fit final deployable model on all genuine samples
    best_clf.fit(X_arr, y_arr)
    joblib.dump(best_clf, WORD_V2_MODEL_PATH, compress=3)

    classes = (
        list(best_clf.classes_)
        if hasattr(best_clf, "classes_")
        else list(best_clf.named_steps["svc"].classes_)
    )

    metadata = {
        "model_version": "v2",
        "model_origin": "unified_64_hand_v2",
        "selected_model": best_name,
        "feature_dim": int(X_arr.shape[1]),
        "preprocessing": "canonical_word_v2_wrist_centered_palm_scale_126",
        "split_strategy": "group_aware_by_take_id",
        "num_classes": len(classes),
        "classes": classes,
        "total_samples": int(len(X_arr)),
        "custom_samples_included": custom_frames_used,
        "eval_split_accuracy": benchmarks[best_name]["split_80_20_accuracy"],
        "cv5_accuracy": None,
        "evaluation_classes": evaluation_classes,
        "train_only_classes": train_only_classes,
        "test_samples_per_class": test_samples_per_class,
        "evaluation_note": "Fixed ExtraTrees; held-out recordings not used for model selection.",
        "benchmarks": benchmarks,
        "class_counts": class_counts,
        "classification_report": cls_report,
        "confusion_matrix": {"labels": sorted_labels, "matrix": cm},
        "excluded_classes_under_threshold": len(excluded),
    }
    with open(WORD_V2_METADATA_PATH, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    print(
        f"[Word v2] Selected {best_name} -> saved {WORD_V2_MODEL_PATH.name} "
        f"({len(classes)} classes, group-aware test accuracy="
        f"{metadata['eval_split_accuracy'] * 100:.1f}%)"
    )
    return metadata


def _augment_seq_252(seq_126: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    """Apply realistic camera angle/scale jitter on raw 126-dim sequence, then extract 252-dim."""
    real_frames = np.any(seq_126 != 0, axis=1)
    pts = seq_126.reshape(SEQUENCE_LENGTH, -1, 3).copy()

    angle = np.deg2rad(rng.uniform(-10, 10))
    c, s = np.cos(angle), np.sin(angle)
    rot = np.array([[c, -s], [s, c]])
    pts[:, :, :2] = pts[:, :, :2] @ rot.T

    pts *= rng.uniform(0.9, 1.1)
    pts += rng.normal(0, 0.004, pts.shape)

    aug_126 = pts.reshape(SEQUENCE_LENGTH, 126)
    aug_126[~real_frames] = 0.0

    k = int(rng.integers(0, 3))
    if k > 0:
        aug_126 = np.vstack([aug_126[k:], np.zeros((k, 126), dtype=np.float32)])
    return build_sequence_v2_features(aug_126)


def split_train_val_takes(
    X_trainval: np.ndarray, y_trainval: np.ndarray, random_state: int = 42
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Split trainval takes into disjoint train and validation subsets for EarlyStopping."""
    counts = np.bincount(y_trainval)
    min_count = int(np.min(counts[counts > 0]))
    if min_count >= 2 and len(X_trainval) >= 2 * len(set(y_trainval.tolist())):
        val_size = max(len(set(y_trainval.tolist())), int(round(0.2 * len(X_trainval))))
        val_size = min(val_size, len(X_trainval) - len(set(y_trainval.tolist())))
        return train_test_split(
            X_trainval,
            y_trainval,
            test_size=val_size,
            random_state=random_state,
            stratify=y_trainval,
        )

    # Fallback when some class has only 1 take in trainval: hold out 1 take from classes with >=2
    rng = np.random.default_rng(random_state)
    train_idx, val_idx = [], []
    for cls in sorted(set(y_trainval.tolist())):
        idxs = np.where(y_trainval == cls)[0]
        if len(idxs) >= 2:
            pick = int(rng.choice(idxs))
            val_idx.append(pick)
            train_idx.extend([int(i) for i in idxs if i != pick])
        else:
            train_idx.extend([int(i) for i in idxs])
    return X_trainval[train_idx], X_trainval[val_idx], y_trainval[train_idx], y_trainval[val_idx]


def train_sentence_v2() -> dict[str, Any]:
    """Train and evaluate the v2 Conv1D+BiLSTM sentence classifier without test-set leakage."""
    CV_MODELS_V2_DIR.mkdir(parents=True, exist_ok=True)

    seqs_by_sentence: dict[str, list[np.ndarray]] = {}

    # 1. Existing ISL-CSLRT sentence sequences
    labels_file = SEQUENCE_DATA_DIR / "labels.json"
    if labels_file.exists():
        with open(labels_file, "r", encoding="utf-8") as fh:
            labels_map = json.load(fh)
        for fname, sentence in sorted(labels_map.items()):
            sent = str(sentence).strip().lower()
            if sent not in ONLY_BASELINE_SENTENCES:
                continue
            arr = np.load(SEQUENCE_DATA_DIR / fname)
            if arr.shape == (SEQUENCE_LENGTH, 126):
                seqs_by_sentence.setdefault(sent, []).append(arr.astype(np.float32))

    # 2. Genuine custom recorded sentence takes
    custom_takes_used = 0
    if CUSTOM_SENTENCES_DIR.exists():
        for slug_dir in sorted(CUSTOM_SENTENCES_DIR.iterdir()):
            if not slug_dir.is_dir():
                continue
            sent_name = slug_dir.name.replace("_", " ")
            meta_files = sorted(slug_dir.glob("*.json"))
            if meta_files:
                try:
                    with open(meta_files[0], "r", encoding="utf-8") as fh:
                        sent_name = json.load(fh).get("sentence", sent_name).strip().lower()
                except Exception:
                    pass
            for npy_file in sorted(slug_dir.glob("*.npy")):
                arr = np.load(npy_file)
                if arr.shape == (SEQUENCE_LENGTH, 126):
                    seqs_by_sentence.setdefault(sent_name, []).append(arr.astype(np.float32))
                    custom_takes_used += 1

    raw_X, y_text, class_counts = [], [], {}
    for sent in sorted(seqs_by_sentence.keys()):
        takes = seqs_by_sentence[sent]
        if len(takes) < MIN_TAKES_PER_SENTENCE:
            continue
        class_counts[sent] = len(takes)
        for t in takes:
            raw_X.append(t)
            y_text.append(sent)

    if len(class_counts) < 2:
        raise RuntimeError("Need at least 2 sentence classes to train v2.")

    raw_X_arr = np.asarray(raw_X, dtype=np.float32)
    encoder = LabelEncoder()
    y_arr = encoder.fit_transform(y_text)
    num_classes = len(encoder.classes_)

    # 1. Held-out 80/20 test set (NEVER touched during training or EarlyStopping)
    X_trainval_raw, X_test_raw, y_trainval, y_test = train_test_split(
        raw_X_arr, y_arr, test_size=0.2, random_state=42, stratify=y_arr
    )

    # 2. Separate train vs validation subsets from trainval for EarlyStopping
    X_train_raw, X_val_raw, y_train, y_val = split_train_val_takes(
        X_trainval_raw, y_trainval, random_state=42
    )

    X_val_feat = np.asarray(
        [build_sequence_v2_features(s) for s in X_val_raw], dtype=np.float32
    )
    X_test_feat = np.asarray(
        [build_sequence_v2_features(s) for s in X_test_raw], dtype=np.float32
    )

    rng = np.random.default_rng(42)
    X_aug_list = [np.asarray([build_sequence_v2_features(s) for s in X_train_raw], dtype=np.float32)]
    y_aug_list = [y_train]
    for _ in range(8):
        X_aug_list.append(
            np.asarray([_augment_seq_252(s, rng) for s in X_train_raw], dtype=np.float32)
        )
        y_aug_list.append(y_train)

    X_train_feat = np.concatenate(X_aug_list)
    y_train_aug = np.concatenate(y_aug_list)

    tf.keras.backend.clear_session()
    model = tf.keras.models.Sequential([
        tf.keras.layers.Input(shape=(SEQUENCE_LENGTH, SENTENCE_V2_FEATURE_DIM)),
        tf.keras.layers.Conv1D(64, kernel_size=3, padding="same", activation="relu"),
        tf.keras.layers.BatchNormalization(),
        tf.keras.layers.Dropout(0.2),
        tf.keras.layers.Bidirectional(tf.keras.layers.LSTM(48, return_sequences=True)),
        tf.keras.layers.GlobalAveragePooling1D(),
        tf.keras.layers.Dense(48, activation="relu"),
        tf.keras.layers.Dropout(0.35),
        tf.keras.layers.Dense(num_classes, activation="softmax"),
    ])
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    early_stop = tf.keras.callbacks.EarlyStopping(
        monitor="val_loss", patience=10, restore_best_weights=True
    )
    model.fit(
        X_train_feat,
        y_train_aug,
        validation_data=(X_val_feat, y_val),
        epochs=60,
        batch_size=16,
        callbacks=[early_stop],
        verbose=0,
    )

    y_pred = np.argmax(model.predict(X_test_feat, verbose=0), axis=1)
    eval_acc = float(accuracy_score(y_test, y_pred))
    cls_names = list(encoder.classes_)
    cls_report = classification_report(
        y_test, y_pred, target_names=cls_names, output_dict=True, zero_division=0
    )
    cm = confusion_matrix(y_test, y_pred).tolist()
    print("\n[Sentence v2] Held-Out 80/20 Test Classification Report:")
    print(classification_report(y_test, y_pred, target_names=cls_names, zero_division=0))

    model.save(SENTENCE_V2_MODEL_PATH)
    metadata = {
        "model_version": "v2",
        "model_type": "Conv1D_BiLSTM_GlobalAvgPool",
        "sequence_length": SEQUENCE_LENGTH,
        "feature_dim": SENTENCE_V2_FEATURE_DIM,
        "preprocessing": "two_hand_palm_normalized_pos_plus_velocity_20x252",
        "validation_strategy": "disjoint_train_val_for_early_stopping_and_heldout_test",
        "classes": cls_names,
        "num_classes": num_classes,
        "total_sequences": int(len(raw_X_arr)),
        "train_takes": int(len(X_train_raw)),
        "val_takes": int(len(X_val_raw)),
        "test_takes": int(len(X_test_raw)),
        "custom_takes_included": custom_takes_used,
        "eval_split_accuracy": round(eval_acc, 4),
        "class_counts": class_counts,
        "classification_report": cls_report,
        "confusion_matrix": {"labels": cls_names, "matrix": cm},
    }
    with open(SENTENCE_V2_METADATA_PATH, "w", encoding="utf-8") as fh:
        json.dump(metadata, fh, indent=2)

    print(
        f"[Sentence v2] Saved {SENTENCE_V2_MODEL_PATH.name} "
        f"({num_classes} classes, held-out 80/20 test={eval_acc * 100:.1f}%)"
    )
    return metadata


if __name__ == "__main__":
    train_word_v2()
    train_sentence_v2()
