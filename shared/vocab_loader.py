"""Helpers for loading SignBridge vocabulary and gloss-mapping metadata."""

from __future__ import annotations

import csv
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from shared.config import (
    SIGN_GLOSSES_CSV_PATH,
    VOCABULARY_MAPPING_PATH,
    VOCABULARY_PATH,
    VOCABULARY_V2_PATH,
)


@lru_cache(maxsize=1)
def load_vocabulary(path: Path = VOCABULARY_PATH) -> dict[str, Any]:
    """Load vocabulary.json containing word-level and sentence-level metadata."""
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def load_vocabulary_v2(path: Path = VOCABULARY_V2_PATH) -> dict[str, Any]:
    """Load vocabulary_v2.json containing baseline and meeting pack glosses/sentences."""
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def load_vocabulary_mapping(path: Path = VOCABULARY_MAPPING_PATH) -> dict[str, Any]:
    """Load vocabulary_mapping.json containing label splits, renames, and aliases."""
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


@lru_cache(maxsize=1)
def load_corpus_sentence_pairs(path: Path = SIGN_GLOSSES_CSV_PATH) -> list[dict[str, Any]]:
    """Load parallel (sentence, gloss_sequence) pairs from ISL_Corpus_sign_glosses.csv."""
    pairs: list[dict[str, Any]] = []
    if not path.exists():
        return pairs

    with open(path, "r", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            sentence = (row.get("Sentence") or "").strip()
            raw_gloss = (row.get("SIGN GLOSSES") or "").strip()
            if not sentence or not raw_gloss:
                continue
            tokens = [tok.strip() for tok in raw_gloss.split() if tok.strip()]
            pairs.append({
                "sentence": sentence,
                "gloss_sequence": tokens,
            })
    return pairs


def normalize_cv_label_to_glosses(label: str) -> list[str]:
    """Map a raw CV class label (e.g. 'I_ME_MINE_MY') to canonical gloss tokens."""
    if not label:
        return []

    mapping = load_vocabulary_mapping()
    cleaned = label.strip().upper()

    splits: dict[str, list[str]] = mapping.get("splits", {})
    if cleaned in splits:
        # For compound CV labels like I_ME_MINE_MY -> pick primary canonical token "I"
        # while keeping multi-word splits like TAKE CARE -> ["TAKE", "CARE"].
        split_tokens = splits[cleaned]
        if "_" in cleaned and len(split_tokens) > 1:
            return [split_tokens[0]]
        return list(split_tokens)

    renames: dict[str, str] = mapping.get("renames", {})
    if cleaned in renames:
        return [renames[cleaned]]

    tense_variants: dict[str, str] = mapping.get("tense_variants_pending_confirmation", {})
    if cleaned in tense_variants:
        return [cleaned]

    return [cleaned]
