"""Honest evaluation of the word recogniser on the custom webcam recordings.

Why this exists
---------------
`train_v2_models.py` reports accuracy from a split by *take*. That stops frames of
one recording leaking between train and test, but it does not tell you how the
model behaves for a **new person**, which is what real users are.

This script reports the strictest evaluation the data allows:

* If recordings come from 2+ signers: leave-one-signer-out (LOSO). Every signer is
  held out in turn, the model trains on the others. This is the number to quote.
* If there is only one signer: it says so, and reports leave-one-take-out accuracy
  clearly labelled as NOT signer-independent.

Usage (from the project root):
    python cv-module/evaluate_signer_independent.py
    python cv-module/evaluate_signer_independent.py --min-takes 3 --out docs/results/eval.json
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.metrics import accuracy_score, f1_score

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from shared.config import CUSTOM_WORDS_DIR  # noqa: E402


def _load_normalizer():
    """Import features_v2 directly so this script does not need TensorFlow."""
    path = PROJECT_ROOT / "cv-module" / "cv_service" / "features_v2.py"
    spec = importlib.util.spec_from_file_location("features_v2", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.normalize_word_v2_126


def load_takes(words_dir: Path, normalize):
    """Return list of dicts: label, signer, take_id, X (frames x 126)."""
    takes = []
    for json_path in sorted(words_dir.glob("*/*.json")):
        meta = json.loads(json_path.read_text(encoding="utf-8"))
        npy_path = json_path.with_suffix(".npy")
        if not npy_path.exists():
            continue
        arr = np.load(npy_path)
        if arr.ndim == 1:
            arr = arr.reshape(1, -1)
        takes.append(
            {
                "label": meta["label"],
                "signer": meta.get("signer", "unknown"),
                "take_id": meta.get("take_id", npy_path.stem),
                "X": np.stack([normalize(r) for r in arr]),
            }
        )
    return takes


def fit_predict(train, test):
    X = np.concatenate([t["X"] for t in train])
    y = np.concatenate([[t["label"]] * len(t["X"]) for t in train])
    clf = ExtraTreesClassifier(n_estimators=200, random_state=0, class_weight="balanced", n_jobs=-1)
    clf.fit(X, y)

    y_true, y_pred = [], []
    for t in test:
        # Take-level prediction: average class probabilities over the take's frames.
        probs = clf.predict_proba(t["X"]).mean(axis=0)
        y_pred.append(clf.classes_[int(np.argmax(probs))])
        y_true.append(t["label"])
    return y_true, y_pred


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--words-dir", type=Path, default=CUSTOM_WORDS_DIR)
    parser.add_argument("--min-takes", type=int, default=2, help="Drop words with fewer takes.")
    parser.add_argument("--out", type=Path, default=None, help="Write the report as JSON.")
    args = parser.parse_args()

    takes = load_takes(args.words_dir, _load_normalizer())
    if not takes:
        print(f"No recordings found in {args.words_dir}.")
        return 1

    per_word = Counter(t["label"] for t in takes)
    keep = {w for w, n in per_word.items() if n >= args.min_takes}
    takes = [t for t in takes if t["label"] in keep]
    signers = sorted({t["signer"] for t in takes})
    chance = 1.0 / max(len(keep), 1)

    report = {
        "num_takes": len(takes),
        "num_words": len(keep),
        "signers": signers,
        "chance_level": round(chance, 4),
        "words_dropped_for_too_few_takes": sorted(w for w in per_word if w not in keep),
    }

    y_true_all, y_pred_all = [], []
    if len(signers) >= 2:
        report["protocol"] = "leave-one-signer-out (signer-independent)"
        per_signer = {}
        for s in signers:
            train = [t for t in takes if t["signer"] != s]
            test = [t for t in takes if t["signer"] == s and t["label"] in {x["label"] for x in train}]
            if not test:
                continue
            yt, yp = fit_predict(train, test)
            per_signer[s] = round(accuracy_score(yt, yp), 4)
            y_true_all += yt
            y_pred_all += yp
        report["per_signer_accuracy"] = per_signer
    else:
        report["protocol"] = "leave-one-take-out (SAME signer: NOT signer-independent)"
        report["warning"] = (
            "Only one signer in the data. This number overstates real-world accuracy. "
            "Record at least 3 more people, then re-run for a signer-independent result."
        )
        by_word = defaultdict(list)
        for i, t in enumerate(takes):
            by_word[t["label"]].append(i)
        for i, held in enumerate(takes):
            if len(by_word[held["label"]]) < 2:
                continue
            train = [t for j, t in enumerate(takes) if j != i]
            yt, yp = fit_predict(train, [held])
            y_true_all += yt
            y_pred_all += yp

    if y_true_all:
        report["accuracy"] = round(accuracy_score(y_true_all, y_pred_all), 4)
        report["macro_f1"] = round(f1_score(y_true_all, y_pred_all, average="macro", zero_division=0), 4)
        report["evaluated_takes"] = len(y_true_all)
        wrong = Counter((a, b) for a, b in zip(y_true_all, y_pred_all) if a != b)
        report["top_confusions"] = [
            {"true": a, "predicted": b, "count": n} for (a, b), n in wrong.most_common(10)
        ]

    print(json.dumps(report, indent=2))
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\nSaved to {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
