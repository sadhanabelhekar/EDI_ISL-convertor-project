"""End-to-end SignBridge pipeline integrating CV, NLP, History, and TTS."""

from __future__ import annotations

import sys
from typing import Any

from shared.config import CV_MODULE_DIR, NLP_MODULE_DIR, PROJECT_ROOT

for path_item in (str(PROJECT_ROOT), str(CV_MODULE_DIR), str(NLP_MODULE_DIR)):
    if path_item not in sys.path:
        sys.path.insert(0, path_item)

from cv_service import ModelRegistry, SignPredictor, load_models  # noqa: E402
from nlp_service import ISLTranslator  # noqa: E402
from .history_store import HistoryStore
from .tts import TTSService


class SignBridgePipeline:
    """Coordinates CV gesture prediction, NLP sentence formation, history, and TTS."""

    def __init__(
        self,
        registry: ModelRegistry | None = None,
        translator: ISLTranslator | None = None,
        history_store: HistoryStore | None = None,
        tts_service: TTSService | None = None,
        load_sentence_lstm: bool = True,
    ) -> None:
        self.registry = registry if registry is not None else load_models(load_sentence_lstm=load_sentence_lstm)
        self.predictor = SignPredictor(self.registry)
        self.translator = translator if translator is not None else ISLTranslator()
        self.history = history_store if history_store is not None else HistoryStore()
        self.tts = tts_service if tts_service is not None else TTSService()

    def health(self) -> dict[str, Any]:
        return {
            "status": "ok",
            "models": self.registry.health_summary(),
            "tts_speaking": self.tts.is_speaking(),
        }

    def predict_from_base64(
        self,
        image_b64: str,
        mode: str = "word",
        session_id: str = "default",
        reset_sequence: bool = False,
    ) -> dict[str, Any]:
        return self.predictor.predict_base64(
            image_b64=image_b64,
            mode=mode,
            session_id=session_id,
            reset_sequence=reset_sequence,
        )

    def reset_prediction_session(self, session_id: str = "default") -> dict[str, Any]:
        self.predictor.reset_session(session_id)
        return {"success": True, "session_id": session_id, "gloss_sequence": []}

    def translate_glosses(
        self,
        gloss_sequence: list[str],
        save_history: bool = True,
        source: str = "web",
    ) -> dict[str, Any]:
        result = self.translator.translate(gloss_sequence)
        history_entry = None
        if save_history and result.text:
            history_entry = self.history.add_entry(
                gloss_sequence=result.normalized_glosses,
                text=result.text,
                source=source,
            )
        return {
            "success": True,
            "gloss_sequence": result.gloss_sequence,
            "normalized_glosses": result.normalized_glosses,
            "text": result.text,
            "method": result.method,
            "unknown_tokens": result.unknown_tokens,
            "history_entry": history_entry,
        }

    def speak(self, text: str) -> dict[str, Any]:
        return self.tts.speak(text)

    def stop_speaking(self) -> dict[str, Any]:
        return self.tts.stop()

    def get_history(self) -> list[dict[str, Any]]:
        return self.history.get_all()

    def clear_history(self) -> None:
        self.history.clear()
