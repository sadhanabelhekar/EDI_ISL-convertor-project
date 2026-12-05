"""Unit tests for the SignBridge NLP gloss-to-English module."""

from __future__ import annotations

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


def test_meeting_pack_and_multiclause():
    translator = ISLTranslator()

    assert translator.translate(["MEETING", "START"]).text == "Let us start the meeting."
    assert translator.translate(["PLEASE", "SHARE", "SCREEN"]).text == "Please share your screen."
    assert translator.translate(["YOU", "MUTE"]).text == "You are on mute."
    assert translator.translate(["I", "QUESTION", "HAVE"]).text == "I have a question."
    assert translator.translate(["I", "MEETING", "JOIN", "TODAY"]).text == "I join the meeting today."
    assert translator.translate(["I", "AGREE", "AND", "PLEASE", "REPEAT"]).text == "I agree, and please repeat that."


def test_empty_and_unknown_words():
    translator = ISLTranslator()

    empty_res = translator.translate([])
    assert empty_res.text == ""

    unknown_res = translator.translate(["I", "QUANTUM", "WANT"])
    assert unknown_res.text == "I want quantum."
    assert "QUANTUM" in unknown_res.unknown_tokens


def test_trailing_please_and_possessive_i():
    translator = ISLTranslator()

    assert translator.translate(["SHARE", "SCREEN", "PLEASE"]).text == "Please share the screen."
    assert translator.translate(["REPEAT", "PLEASE"]).text == "Please repeat that."
    assert translator.translate(["SHARE", "I", "SCREEN"]).text == "Please share my screen."
    assert translator.translate(["PLEASE", "SHARE", "SCREEN"]).text == "Please share your screen."


def test_no_and_meeting_negation():
    translator = ISLTranslator()

    assert translator.translate(["NO", "AUDIO"]).text == "There is no audio."
    assert translator.translate(["AUDIO", "NO"]).text == "There is no audio."
    assert translator.translate(["MEETING", "NOT", "START"]).text == "The meeting has not started."
    assert translator.translate(["AUDIO", "NOT", "CLEAR"]).text == "The audio is not clear."


def test_longer_wh_question_fallback():
    translator = ISLTranslator()

    assert translator.translate(["WE", "MEETING", "START", "WHEN"]).text == "When do we start the meeting?"
    assert translator.translate(["YOU", "PROJECT", "UPDATE", "WHAT"]).text == "What is your project update?"
    assert translator.translate(["PROJECT", "DEADLINE", "WHEN"]).text == "When is the project deadline?"

    noisy = translator.translate(["SOMEONE", "WHAT", "SOMEONE", "NOT"])
    assert noisy.text != "What someone someone not?"
    assert noisy.text.endswith("?")
    assert "someone someone" not in noisy.text.lower()


def test_noisy_recognition_never_crashes_and_stays_readable():
    """Real CV output is noisy; the translator must always return a string and not echo duplicates."""
    translator = ISLTranslator()
    noisy_inputs = [
        ["WHAT"],
        ["NOT"],
        ["WATER", "WATER", "WATER"],
        ["I", "", "  ", "WANT"],
        ["i", "water", "want"],
        ["MUTE", "UNMUTE", "MUTE", "UNMUTE"],
        ["ZZZ", "QQQ"],
    ]
    for glosses in noisy_inputs:
        result = translator.translate(glosses)
        assert isinstance(result.text, str)
        low = result.text.lower()
        assert "water water" not in low


def test_lowercase_input_is_normalised():
    assert ISLTranslator().translate(["i", "water", "want"]).text == "I want water."
