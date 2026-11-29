"""Unit tests for the SignBridge NLP gloss-to-English module."""

from __future__ import annotations

import importlib
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
NLP_DIR = PROJECT_ROOT / "nlp-module"
for p in (str(PROJECT_ROOT), str(NLP_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from nlp_service import ISLTranslator


def test_required_examples():
    translator = ISLTranslator()

    r1 = translator.translate(["I", "WATER", "WANT"])
    assert r1.text == "I want water."

    r2 = translator.translate(["I", "COLLEGE", "GO"])
    assert r2.text == "I go to college."

    r3 = translator.translate(["YOU", "NAME", "WHAT"])
    assert r3.text == "What is your name?"


def test_deduplication_and_cv_label_mapping():
    translator = ISLTranslator()

    r1 = translator.translate(["I_ME_MINE_MY", "I_ME_MINE_MY", "WATER", "WANT", "WANT"])
    assert r1.normalized_glosses == ["I", "WATER", "WANT"]
    assert r1.text == "I want water."

    r2 = translator.translate(["HELLO_HI"])
    assert r2.text == "Hi!"


def test_corpus_and_copula_and_negation():
    translator = ISLTranslator()

    assert translator.translate(["YOU", "FREE", "TODAY"]).text == "Are you free today?"
    assert translator.translate(["I", "HUNGRY"]).text == "I am hungry."
    assert translator.translate(["I", "NOT", "AGREE"]).text == "I do not agree."
    assert translator.translate(["DO", "NOT", "WORRY"]).text == "Do not worry."


def test_empty_and_unknown_words():
    translator = ISLTranslator()

    empty_res = translator.translate([])
    assert empty_res.text == ""

    unknown_res = translator.translate(["I", "QUANTUM", "WANT"])
    assert unknown_res.text == "I want quantum."
    assert "QUANTUM" in unknown_res.unknown_tokens
