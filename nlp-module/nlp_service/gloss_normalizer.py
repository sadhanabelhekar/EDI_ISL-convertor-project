"""Gloss sequence normalization and deduplication helpers."""

from __future__ import annotations

import re

from shared.vocab_loader import load_vocabulary_mapping, normalize_cv_label_to_glosses


_CLEAN_RE = re.compile(r"[^A-Z0-9_'()\-]+")


def normalize_gloss_sequence(gloss_sequence: list[str]) -> list[str]:
    """Normalize raw CV/user gloss tokens and collapse consecutive duplicates."""
    if not gloss_sequence:
        return []

    mapping = load_vocabulary_mapping()
    typo_aliases: dict[str, str] = mapping.get("typo_aliases", {})
    reverse_typos = {v.upper(): k.upper() for k, v in typo_aliases.items()}

    expanded: list[str] = []
    for raw in gloss_sequence:
        if raw is None:
            continue
        text = str(raw).strip().upper()
        if not text:
            continue

        # Handle multi-word strings passed as one token (unless mapped explicitly)
        mapped = normalize_cv_label_to_glosses(text)
        for tok in mapped:
            for sub in tok.split():
                clean = _CLEAN_RE.sub("", sub)
                if not clean:
                    continue
                if clean == "DONOT" or clean == "DONT":
                    expanded.extend(["DO", "NOT"])
                    continue
                if clean in reverse_typos:
                    clean = reverse_typos[clean]
                expanded.append(clean)

    # Remove consecutive repeated tokens (preserve meaningful non-adjacent repeats)
    deduped: list[str] = []
    for tok in expanded:
        if not deduped or deduped[-1] != tok:
            deduped.append(tok)
    return deduped
