"""Genuine webcam ISL dataset collection and management service.

Records only real MediaPipe hand landmarks extracted from live webcam frames.
Never generates synthetic samples and never modifies original ISL-CSLRT data.
"""

from __future__ import annotations

import json
import os
import re
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

import numpy as np

from shared.config import (
    CUSTOM_SENTENCES_DIR,
    CUSTOM_WORDS_DIR,
    LANDMARKS_DATA_DIR,
    SEQUENCE_DATA_DIR,
    SEQUENCE_LENGTH,
)
from shared.vocab_loader import load_vocabulary_v2
from .landmarks import HandLandmarkExtractor, decode_base64_image

_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9_\- ]+")


def _sanitize_label(label: str) -> str:
    cleaned = _SAFE_NAME_RE.sub("", str(label or "").strip()).strip()
    cleaned = re.sub(r"\s+", " ", cleaned).upper()
    if not cleaned:
        raise ValueError("Word label cannot be empty.")
    return cleaned


def _slugify_sentence(sentence: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]+", "", str(sentence or "").strip().lower())
    cleaned = re.sub(r"\s+", "_", cleaned).strip("_")
    if not cleaned:
        raise ValueError("Sentence text cannot be empty.")
    return cleaned


def _resample_or_pad(sequence: list[np.ndarray], target_len: int = SEQUENCE_LENGTH) -> np.ndarray:
    arr = np.asarray(sequence, dtype=np.float32)
    if len(arr) > target_len:
        idx = np.linspace(0, len(arr) - 1, target_len).round().astype(int)
        return arr[idx]
    if len(arr) == target_len:
        return arr
    pad_rows = target_len - len(arr)
    return np.vstack([arr, np.zeros((pad_rows, arr.shape[1]), dtype=np.float32)])


class DatasetCollector:
    """Manages genuine webcam recordings for words and sentences."""

    def __init__(self, extractor: HandLandmarkExtractor | None) -> None:
        self._extractor = extractor
        CUSTOM_WORDS_DIR.mkdir(parents=True, exist_ok=True)
        CUSTOM_SENTENCES_DIR.mkdir(parents=True, exist_ok=True)

    def _require_extractor(self) -> HandLandmarkExtractor:
        if self._extractor is None:
            raise RuntimeError("MediaPipe HandLandmarker is not initialized.")
        return self._extractor

    def record_word_frames(
        self,
        label: str,
        images_b64: list[str],
        signer: str = "default",
    ) -> dict[str, Any]:
        """Extract and save genuine 126-dim landmarks from live webcam frames for a word."""
        extractor = self._require_extractor()
        norm_label = _sanitize_label(label)
        if not images_b64 or not isinstance(images_b64, list):
            raise ValueError("Provide at least one webcam frame in 'images'.")

        extracted: list[np.ndarray] = []
        hands_per_frame: list[int] = []
        for img_b64 in images_b64:
            frame_bgr = decode_base64_image(img_b64)
            res = extractor.extract_from_bgr(frame_bgr)
            if res.hand_detected:
                extracted.append(res.sentence_features)
                hands_per_frame.append(res.num_hands)

        if not extracted:
            raise ValueError(
                "No hand was detected in any captured frame. "
                "Ensure your hand is clearly visible and well lit."
            )

        arr = np.asarray(extracted, dtype=np.float32)
        target_dir = CUSTOM_WORDS_DIR / norm_label
        target_dir.mkdir(parents=True, exist_ok=True)

        now = datetime.now().astimezone()
        take_id = f"{now.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        npy_path = target_dir / f"{take_id}.npy"
        meta_path = target_dir / f"{take_id}.json"

        np.save(npy_path, arr)
        meta = {
            "kind": "word",
            "label": norm_label,
            "take_id": take_id,
            "signer": str(signer or "default").strip() or "default",
            "timestamp": now.isoformat(timespec="seconds"),
            "frames_submitted": len(images_b64),
            "frames_saved": int(arr.shape[0]),
            "feature_dim": int(arr.shape[1]),
            "avg_hands_detected": round(sum(hands_per_frame) / len(hands_per_frame), 2),
        }
        with open(meta_path, "w", encoding="utf-8") as fh:
            json.dump(meta, fh, indent=2)

        return {"success": True, "saved": meta}

    def record_sentence_take(
        self,
        sentence: str,
        images_b64: list[str],
        signer: str = "default",
    ) -> dict[str, Any]:
        """Extract and save a genuine (20, 126) landmark sequence for a sentence take."""
        extractor = self._require_extractor()
        clean_sentence = " ".join(str(sentence or "").strip().lower().split())
        slug = _slugify_sentence(clean_sentence)

        if not images_b64 or not isinstance(images_b64, list) or len(images_b64) < 8:
            raise ValueError("Sentence recording requires at least 8 webcam frames.")

        raw_seq: list[np.ndarray] = []
        detected_count = 0
        for img_b64 in images_b64:
            frame_bgr = decode_base64_image(img_b64)
            res = extractor.extract_from_bgr(frame_bgr)
            raw_seq.append(res.sentence_features)
            if res.hand_detected:
                detected_count += 1

        if detected_count < max(4, len(images_b64) // 3):
            raise ValueError(
                f"Only {detected_count}/{len(images_b64)} frames contained a hand. "
                "Please keep hands visible while signing the sentence."
            )

        seq_arr = _resample_or_pad(raw_seq, target_len=SEQUENCE_LENGTH)
        target_dir = CUSTOM_SENTENCES_DIR / slug
        target_dir.mkdir(parents=True, exist_ok=True)

        now = datetime.now().astimezone()
        take_id = f"{now.strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
        npy_path = target_dir / f"{take_id}.npy"
        meta_path = target_dir / f"{take_id}.json"

        np.save(npy_path, seq_arr)
        meta = {
            "kind": "sentence",
            "sentence": clean_sentence,
            "slug": slug,
            "take_id": take_id,
            "signer": str(signer or "default").strip() or "default",
            "timestamp": now.isoformat(timespec="seconds"),
            "frames_submitted": len(images_b64),
            "frames_with_hand": detected_count,
            "sequence_shape": list(seq_arr.shape),
        }
        with open(meta_path, "w", encoding="utf-8") as fh:
            json.dump(meta, fh, indent=2)

        return {"success": True, "saved": meta}

    def get_summary(self) -> dict[str, Any]:
        """Return combined counts of corpus samples + custom genuine recordings."""
        v2_vocab = load_vocabulary_v2()

        # Baseline word counts
        corpus_word_counts: dict[str, int] = {}
        if LANDMARKS_DATA_DIR.exists():
            for fname in os.listdir(LANDMARKS_DATA_DIR):
                if fname.endswith(".npy"):
                    label = fname[:-4]
                    arr = np.load(LANDMARKS_DATA_DIR / fname, mmap_mode="r")
                    corpus_word_counts[label] = int(len(arr))

        # Custom word counts (frames) & take lists
        custom_word_counts: dict[str, int] = {}
        custom_word_takes: dict[str, int] = {}
        if CUSTOM_WORDS_DIR.exists():
            for label_dir in sorted(CUSTOM_WORDS_DIR.iterdir()):
                if not label_dir.is_dir():
                    continue
                frames = 0
                takes = 0
                for npy_file in label_dir.glob("*.npy"):
                    arr = np.load(npy_file, mmap_mode="r")
                    frames += int(len(arr))
                    takes += 1
                if takes > 0:
                    custom_word_counts[label_dir.name] = frames
                    custom_word_takes[label_dir.name] = takes

        # Baseline sentence counts
        corpus_sent_counts: dict[str, int] = {}
        labels_json = SEQUENCE_DATA_DIR / "labels.json"
        if labels_json.exists():
            with open(labels_json, "r", encoding="utf-8") as fh:
                labels_map = json.load(fh)
            for sent_text in labels_map.values():
                key = str(sent_text).strip().lower()
                corpus_sent_counts[key] = corpus_sent_counts.get(key, 0) + 1

        # Custom sentence takes
        custom_sent_counts: dict[str, int] = {}
        if CUSTOM_SENTENCES_DIR.exists():
            for slug_dir in sorted(CUSTOM_SENTENCES_DIR.iterdir()):
                if not slug_dir.is_dir():
                    continue
                takes = list(slug_dir.glob("*.npy"))
                if not takes:
                    continue
                # Read sentence name from first metadata file if present
                sent_name = slug_dir.name.replace("_", " ")
                meta_files = sorted(slug_dir.glob("*.json"))
                if meta_files:
                    try:
                        with open(meta_files[0], "r", encoding="utf-8") as fh:
                            sent_name = json.load(fh).get("sentence", sent_name)
                    except Exception:
                        pass
                custom_sent_counts[sent_name] = len(takes)

        all_words = sorted(
            set(v2_vocab.get("baseline_words", []))
            | set(v2_vocab.get("meeting_words", []))
            | set(custom_word_counts.keys())
        )
        word_items = [
            {
                "label": w,
                "category": (
                    "baseline"
                    if w in v2_vocab.get("baseline_words", [])
                    else ("meeting" if w in v2_vocab.get("meeting_words", []) else "custom")
                ),
                "corpus_samples": corpus_word_counts.get(w, 0),
                "custom_samples": custom_word_counts.get(w, 0),
                "custom_takes": custom_word_takes.get(w, 0),
                "total_samples": corpus_word_counts.get(w, 0) + custom_word_counts.get(w, 0),
            }
            for w in all_words
        ]

        all_sentences = sorted(
            set(v2_vocab.get("baseline_sentences", []))
            | set(v2_vocab.get("meeting_sentences", []))
            | set(custom_sent_counts.keys())
        )
        sentence_items = [
            {
                "sentence": s,
                "category": (
                    "baseline"
                    if s in v2_vocab.get("baseline_sentences", [])
                    else ("meeting" if s in v2_vocab.get("meeting_sentences", []) else "custom")
                ),
                "corpus_takes": corpus_sent_counts.get(s, 0),
                "custom_takes": custom_sent_counts.get(s, 0),
                "total_takes": corpus_sent_counts.get(s, 0) + custom_sent_counts.get(s, 0),
            }
            for s in all_sentences
        ]

        return {
            "success": True,
            "words": word_items,
            "sentences": sentence_items,
            "totals": {
                "word_classes": len(word_items),
                "custom_word_frames": sum(custom_word_counts.values()),
                "sentence_classes": len(sentence_items),
                "custom_sentence_takes": sum(custom_sent_counts.values()),
            },
        }

    def delete_custom_take(self, kind: str, target: str, take_id: str) -> dict[str, Any]:
        """Delete a single custom recording inside data/custom_recordings/."""
        if not take_id or not re.fullmatch(r"[A-Za-z0-9_\-]+", take_id):
            raise ValueError("Invalid take_id.")

        if kind == "word":
            base_dir = CUSTOM_WORDS_DIR / _sanitize_label(target)
        elif kind == "sentence":
            base_dir = CUSTOM_SENTENCES_DIR / _slugify_sentence(target)
        else:
            raise ValueError("kind must be 'word' or 'sentence'.")

        npy_path = (base_dir / f"{take_id}.npy").resolve()
        meta_path = (base_dir / f"{take_id}.json").resolve()
        # Strict containment guard
        if CUSTOM_WORDS_DIR.resolve() not in npy_path.parents and CUSTOM_SENTENCES_DIR.resolve() not in npy_path.parents:
            raise ValueError("Invalid path outside custom_recordings.")

        deleted = False
        for p in (npy_path, meta_path):
            if p.exists():
                p.unlink()
                deleted = True
        return {"success": True, "deleted": deleted, "take_id": take_id}

    def check_hand(self, image_b64: str) -> dict[str, Any]:
        """Stateless hand detection check for live recording preview."""
        extractor = self._require_extractor()
        frame_bgr = decode_base64_image(image_b64)
        res = extractor.extract_from_bgr(frame_bgr)
        return {
            "success": True,
            "hand_detected": res.hand_detected,
            "num_hands": res.num_hands,
            "landmarks_pixel": res.landmarks_norm,
        }

    def list_custom_takes(
        self, kind: str | None = None, target: str | None = None
    ) -> dict[str, Any]:
        """List individual custom recordings stored under data/custom_recordings/."""
        items: list[dict[str, Any]] = []

        if kind in (None, "", "word") and CUSTOM_WORDS_DIR.exists():
            dirs = (
                [CUSTOM_WORDS_DIR / _sanitize_label(target)]
                if target
                else sorted(d for d in CUSTOM_WORDS_DIR.iterdir() if d.is_dir())
            )
            for label_dir in dirs:
                if not label_dir.exists() or not label_dir.is_dir():
                    continue
                for npy_file in sorted(label_dir.glob("*.npy"), reverse=True):
                    take_id = npy_file.stem
                    meta_path = label_dir / f"{take_id}.json"
                    meta: dict[str, Any] = {}
                    if meta_path.exists():
                        try:
                            with open(meta_path, "r", encoding="utf-8") as fh:
                                meta = json.load(fh)
                        except Exception:
                            meta = {}
                    frames_saved = meta.get("frames_saved")
                    if frames_saved is None:
                        frames_saved = int(len(np.load(npy_file, mmap_mode="r")))
                    items.append({
                        "kind": "word",
                        "target": meta.get("label", label_dir.name),
                        "take_id": take_id,
                        "signer": meta.get("signer", "default"),
                        "timestamp": meta.get("timestamp", ""),
                        "frames": int(frames_saved),
                    })

        if kind in (None, "", "sentence") and CUSTOM_SENTENCES_DIR.exists():
            dirs = (
                [CUSTOM_SENTENCES_DIR / _slugify_sentence(target)]
                if target
                else sorted(d for d in CUSTOM_SENTENCES_DIR.iterdir() if d.is_dir())
            )
            for slug_dir in dirs:
                if not slug_dir.exists() or not slug_dir.is_dir():
                    continue
                for npy_file in sorted(slug_dir.glob("*.npy"), reverse=True):
                    take_id = npy_file.stem
                    meta_path = slug_dir / f"{take_id}.json"
                    meta = {}
                    if meta_path.exists():
                        try:
                            with open(meta_path, "r", encoding="utf-8") as fh:
                                meta = json.load(fh)
                        except Exception:
                            meta = {}
                    items.append({
                        "kind": "sentence",
                        "target": meta.get("sentence", slug_dir.name.replace("_", " ")),
                        "take_id": take_id,
                        "signer": meta.get("signer", "default"),
                        "timestamp": meta.get("timestamp", ""),
                        "frames": int(meta.get("frames_with_hand", 20)),
                    })

        items.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        return {"success": True, "count": len(items), "items": items}
