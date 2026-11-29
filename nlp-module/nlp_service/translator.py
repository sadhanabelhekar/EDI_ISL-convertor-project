"""Modular NLP translator facade (supports future Seq2Seq swap-in)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from .gloss_normalizer import normalize_gloss_sequence
from .rules import RuleBasedISLTranslator


@dataclass
class TranslationResult:
    """Structured output of gloss-sequence-to-English translation."""

    gloss_sequence: list[str]
    normalized_glosses: list[str]
    text: str
    method: str
    unknown_tokens: list[str] = field(default_factory=list)


class BaseSentenceTranslator(ABC):
    """Abstract interface allowing drop-in replacement by Seq2Seq/LLM models."""

    @abstractmethod
    def translate(self, gloss_sequence: list[str]) -> TranslationResult:
        """Convert a sequence of ISL glosses into a grammatical English sentence."""


class ISLTranslator(BaseSentenceTranslator):
    """Default SignBridge translator combining gloss normalization and ISL grammar rules."""

    def __init__(self) -> None:
        self._engine = RuleBasedISLTranslator()

    def translate(self, gloss_sequence: list[str]) -> TranslationResult:
        if not isinstance(gloss_sequence, list):
            raise TypeError("gloss_sequence must be a list of strings.")

        raw_clean = [str(g).strip() for g in gloss_sequence if g is not None and str(g).strip()]
        normalized = normalize_gloss_sequence(raw_clean)
        text, method, unknown = self._engine.translate_tokens(normalized)
        return TranslationResult(
            gloss_sequence=raw_clean,
            normalized_glosses=normalized,
            text=text,
            method=method,
            unknown_tokens=unknown,
        )
