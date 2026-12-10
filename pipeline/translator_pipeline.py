"""End-to-end SignBridge pipeline integrating CV, NLP, Dataset Collection, History, and TTS."""

from __future__ import annotations

import sys
import threading
from typing import Any, TYPE_CHECKING

from shared.config import CV_MODULE_DIR, NLP_MODULE_DIR, PROJECT_ROOT

for path_item in (str(PROJECT_ROOT), str(CV_MODULE_DIR), str(NLP_MODULE_DIR)):
    if path_item not in sys.path:
        sys.path.insert(0, path_item)

if TYPE_CHECKING:
    from cv_service import ModelRegistry, SignPredictor
    from cv_service.dataset_collector import DatasetCollector
    from nlp_service import ISLTranslator

from .history_store import HistoryStore
from .tts import TTSService


class SignBridgePipeline:
    """Coordinates CV prediction, dataset collection, v2 retraining, NLP, history, and TTS."""

    def __init__(
        self,
        registry: ModelRegistry | None = None,
        translator: ISLTranslator | None = None,
        history_store: HistoryStore | None = None,
        tts_service: TTSService | None = None,
        load_sentence_lstm: bool = True,
    ) -> None:
        # Keep imports lazy so NLP/API/security tests can run without the heavy
        # computer-vision stack (MediaPipe, OpenCV and TensorFlow).
        from cv_service import SignPredictor, load_models
        from cv_service.dataset_collector import DatasetCollector
        from nlp_service import ISLTranslator

        self.registry = (
            registry
            if registry is not None
            else load_models(load_sentence_lstm=load_sentence_lstm, load_v2=True)
        )
        self.predictor = SignPredictor(self.registry)
        self.collector = DatasetCollector(self.registry.landmark_extractor)

        # Optional experimental multimodal collector; hand-only pipeline stays available.
        self.multimodal_extractor = None
        self.multimodal_collector = None
        self.multimodal_error = None
        try:
            from cv_service.multimodal_landmarks import MultimodalLandmarkExtractor
            from cv_service.multimodal_dataset_collector import MultimodalDatasetCollector
            self.multimodal_extractor = MultimodalLandmarkExtractor()
            self.multimodal_collector = MultimodalDatasetCollector(self.multimodal_extractor)
            self.predictor.multimodal_extractor = self.multimodal_extractor
        except Exception as exc:
            self.multimodal_error = str(exc)
        self.translator = translator if translator is not None else ISLTranslator()
        self.history = history_store if history_store is not None else HistoryStore()
        self.tts = tts_service if tts_service is not None else TTSService()
        self._retrain_lock = threading.Lock()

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
        model_version: str | None = None,
        confidence_threshold: float | None = None,
    ) -> dict[str, Any]:
        return self.predictor.predict_base64(
            image_b64=image_b64,
            mode=mode,
            session_id=session_id,
            reset_sequence=reset_sequence,
            model_version=model_version,
            confidence_threshold=confidence_threshold,
        )

    def reset_prediction_session(self, session_id: str = "default") -> dict[str, Any]:
        self.predictor.reset_session(session_id)
        return {"success": True, "session_id": session_id, "gloss_sequence": []}

    def update_prediction_glosses(
        self, gloss_sequence: list[str], session_id: str = "default"
    ) -> dict[str, Any]:
        updated = self.predictor.set_gloss_sequence(gloss_sequence, session_id=session_id)
        return {"success": True, "session_id": session_id, "gloss_sequence": updated}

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

    def get_dataset_summary(self) -> dict[str, Any]:
        return self.collector.get_summary()

    def record_word(
        self, label: str, images_b64: list[str], signer: str = "default"
    ) -> dict[str, Any]:
        return self.collector.record_word_frames(label=label, images_b64=images_b64, signer=signer)

    def record_sentence(
        self, sentence: str, images_b64: list[str], signer: str = "default"
    ) -> dict[str, Any]:
        return self.collector.record_sentence_take(
            sentence=sentence, images_b64=images_b64, signer=signer
        )

    def delete_dataset_sample(self, kind: str, target: str, take_id: str) -> dict[str, Any]:
        return self.collector.delete_custom_take(kind=kind, target=target, take_id=take_id)

    def check_dataset_hand(self, image_b64: str) -> dict[str, Any]:
        return self.collector.check_hand(image_b64=image_b64)

    def preview_multimodal_landmarks(self, image_b64: str) -> dict[str, Any]:
        """Extract hand, face and pose landmarks without requiring trained models."""
        if self.multimodal_extractor is None:
            raise RuntimeError(
                f"Multimodal extractor unavailable: "
                f"{self.multimodal_error or 'not initialized'}"
            )

        from cv_service.landmarks import decode_base64_image

        frame = decode_base64_image(image_b64)
        result = self.multimodal_extractor.extract_from_bgr(frame)

        return {
            "success": True,
            "hand_detected": result.hand_detected,
            "num_hands": result.num_hands,
            "landmarks_pixel": result.hand_landmarks_norm,
            "face_detected": result.face_detected,
            "pose_detected": result.pose_detected,
            "face_landmarks_norm": result.face_landmarks_norm,
            "pose_landmarks_norm": result.pose_landmarks_norm,
            "feature_dim": result.feature_dim,
        }

    def list_dataset_samples(
        self, kind: str | None = None, target: str | None = None
    ) -> dict[str, Any]:
        return self.collector.list_custom_takes(kind=kind, target=target)

    def _decode_multimodal_frames(self, images_b64: list[str]) -> list[Any]:
        from cv_service.landmarks import decode_base64_image
        if not isinstance(images_b64, list) or not images_b64:
            raise ValueError("Provide at least one webcam frame.")
        return [decode_base64_image(image) for image in images_b64]

    def record_multimodal_word(
        self, label: str, images_b64: list[str], signer: str = "default"
    ) -> dict[str, Any]:
        if self.multimodal_collector is None:
            raise RuntimeError(
                f"Multimodal collector unavailable: {self.multimodal_error or 'not initialized'}"
            )
        frames = self._decode_multimodal_frames(images_b64)
        return self.multimodal_collector.record_word_frames(label, frames, signer)

    def record_multimodal_sentence(
        self, sentence: str, images_b64: list[str], signer: str = "default"
    ) -> dict[str, Any]:
        if self.multimodal_collector is None:
            raise RuntimeError(
                f"Multimodal collector unavailable: {self.multimodal_error or 'not initialized'}"
            )
        frames = self._decode_multimodal_frames(images_b64)
        return self.multimodal_collector.record_sentence_take(sentence, frames, signer)

    def retrain_v2(self, target: str = "both") -> dict[str, Any]:
        """Retrain v2 word and/or sentence models on genuine data and hot-reload."""
        if not self._retrain_lock.acquire(blocking=False):
            raise RuntimeError("A model retraining job is already running.")
        try:
            import train_v2_models
            from cv_service.model_loader import reload_v2_models

            report: dict[str, Any] = {"success": True}
            if target in ("word", "both"):
                report["word_v2"] = train_v2_models.train_word_v2()
            if target in ("sentence", "both"):
                report["sentence_v2"] = train_v2_models.train_sentence_v2()

            reload_v2_models(self.registry, load_sentence=(target in ("sentence", "both")))
            report["models"] = self.registry.health_summary()
            return report
        finally:
            self._retrain_lock.release()
    def retrain_multimodal(self, target: str = "both") -> dict[str, Any]:
        """Train and reload experimental hand + face + pose models."""
        if target not in ("word", "sentence", "both"):
            raise ValueError("Target must be 'word', 'sentence', or 'both'.")

        if not self._retrain_lock.acquire(blocking=False):
            raise RuntimeError("A model retraining job is already running.")

        try:
            import train_multimodal_models
            from cv_service.model_loader import reload_multimodal_models

            report: dict[str, Any] = {"success": True}

            if target in ("word", "both"):
                report["word_multimodal"] = (
                    train_multimodal_models.train_word_model()
                )

            if target in ("sentence", "both"):
                report["sentence_multimodal"] = (
                    train_multimodal_models.train_sentence_model()
                )

            reload_multimodal_models(self.registry)
            report["models"] = self.registry.health_summary()
            return report
        finally:
            self._retrain_lock.release()
