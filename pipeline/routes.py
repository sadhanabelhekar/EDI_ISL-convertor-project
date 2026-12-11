"""Flask API routes implementing the SignBridge data contract."""

from __future__ import annotations

import base64
from typing import Any

from flask import Blueprint, Response, current_app, jsonify, request


api_bp = Blueprint("signbridge_api", __name__, url_prefix="/api")


def _error(message: str, code: str, status: int = 400):
    return jsonify({"success": False, "error": message, "code": code}), status



MAX_IMAGE_CHARS = 8 * 1024 * 1024
MAX_RECORDING_FRAMES = 120


def _json_object() -> dict[str, Any]:
    payload = request.get_json(silent=True)
    return payload if isinstance(payload, dict) else {}


def _validate_session_id(value: Any) -> str | None:
    session_id = str(value if value is not None else "default").strip()
    if not session_id or len(session_id) > 128 or any(ord(ch) < 32 for ch in session_id):
        return None
    return session_id


def _validate_images(images: Any) -> str | None:
    if not isinstance(images, list) or not images:
        return "Provide a non-empty 'images' array."
    if len(images) > MAX_RECORDING_FRAMES:
        return f"A recording may contain at most {MAX_RECORDING_FRAMES} frames."
    for index, image in enumerate(images):
        if not isinstance(image, str) or not image:
            return f"Frame {index + 1} must be a non-empty base64 string."
        if len(image) > MAX_IMAGE_CHARS:
            return f"Frame {index + 1} exceeds the maximum encoded image size."
    return None


def _get_pipeline():
    return current_app.config["SIGNBRIDGE_PIPELINE"]


@api_bp.get("/health")
def health():
    pipeline = _get_pipeline()
    return jsonify(pipeline.health()), 200


@api_bp.post("/predict")
def predict():
    pipeline = _get_pipeline()
    if request.content_type and "multipart/form-data" in request.content_type:
        file = request.files.get("frame") or request.files.get("image")
        if file is None:
            return _error("Missing 'frame' file in multipart request.", "MISSING_IMAGE")
        raw = file.read(MAX_IMAGE_CHARS + 1)
        if len(raw) > MAX_IMAGE_CHARS:
            return _error("Image exceeds the maximum allowed size.", "IMAGE_TOO_LARGE", 413)
        image_b64 = base64.b64encode(raw).decode("ascii")
        mode = request.form.get("mode", "word")
        session_raw = request.form.get("session_id", "default")
        reset_raw = request.form.get("reset_sequence", "false").lower()
        model_version = request.form.get("model_version") or None
        raw_thresh = request.form.get("confidence_threshold")
    else:
        payload = _json_object()
        image_b64 = payload.get("image")
        mode = str(payload.get("mode", "word"))
        session_raw = payload.get("session_id", "default")
        reset_raw = payload.get("reset_sequence", False)
        model_version = payload.get("model_version") or None
        raw_thresh = payload.get("confidence_threshold")

    if not isinstance(image_b64, str) or not image_b64.strip():
        return _error("Missing 'image' frame in request body.", "MISSING_IMAGE", 400)
    if len(image_b64) > MAX_IMAGE_CHARS:
        return _error("Image exceeds the maximum allowed size.", "IMAGE_TOO_LARGE", 413)
    session_id = _validate_session_id(session_raw)
    if session_id is None:
        return _error("session_id must be 1-128 printable characters.", "INVALID_SESSION", 400)
    if mode not in ("word", "sentence"):
        return _error("mode must be 'word' or 'sentence'.", "INVALID_MODE", 400)
    if model_version not in (None, "v1", "v2", "multimodal"):
        return _error("model_version must be 'v1', 'v2', or 'multimodal'.", "INVALID_MODEL_VERSION", 400)
    if isinstance(reset_raw, str):
        if reset_raw not in ("true", "false"):
            return _error("reset_sequence must be a boolean.", "INVALID_RESET", 400)
        reset_sequence = reset_raw == "true"
    elif isinstance(reset_raw, bool):
        reset_sequence = reset_raw
    else:
        return _error("reset_sequence must be a boolean.", "INVALID_RESET", 400)
    try:
        confidence_threshold = None if raw_thresh in (None, "") else float(raw_thresh)
    except (TypeError, ValueError):
        return _error("confidence_threshold must be a number between 0 and 1.", "INVALID_THRESHOLD", 400)
    if confidence_threshold is not None and not 0.0 <= confidence_threshold <= 1.0:
        return _error("confidence_threshold must be between 0 and 1.", "INVALID_THRESHOLD", 400)

    try:
        result = pipeline.predict_from_base64(
            image_b64=image_b64.strip(), mode=mode, session_id=session_id,
            reset_sequence=reset_sequence, model_version=model_version,
            confidence_threshold=confidence_threshold,
        )
        return jsonify(result), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_INPUT", 400)
    except RuntimeError as exc:
        return _error(str(exc), "MODEL_UNAVAILABLE", 503)
    except Exception:
        current_app.logger.exception("Prediction failed")
        return _error("Prediction failed. Check server logs for details.", "PREDICTION_ERROR", 500)


@api_bp.post("/predict/reset")
def reset_predict():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    session_id = _validate_session_id(payload.get("session_id", "default"))
    if session_id is None:
        return _error("session_id must be 1-128 printable characters.", "INVALID_SESSION", 400)
    return jsonify(pipeline.reset_prediction_session(session_id)), 200


@api_bp.post("/predict/glosses")
def update_predict_glosses():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    session_id = _validate_session_id(payload.get("session_id", "default"))
    if session_id is None:
        return _error("session_id must be 1-128 printable characters.", "INVALID_SESSION", 400)
    glosses = payload.get("gloss_sequence")
    if not isinstance(glosses, list):
        return _error("'gloss_sequence' must be a list.", "INVALID_GLOSSES", 400)
    return jsonify(pipeline.update_prediction_glosses(glosses, session_id=session_id)), 200


@api_bp.post("/translate")
def translate():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()

    gloss_sequence = payload.get("gloss_sequence")
    if gloss_sequence is None:
        return _error("Missing 'gloss_sequence' list.", "MISSING_GLOSSES", 400)
    if not isinstance(gloss_sequence, list):
        return _error("'gloss_sequence' must be a JSON array of words.", "INVALID_GLOSSES", 400)

    cleaned = [str(g).strip() for g in gloss_sequence if g is not None and str(g).strip()]
    if not cleaned:
        return _error("Cannot translate an empty word sequence.", "EMPTY_GLOSSES", 400)

    save_history = bool(payload.get("save_history", True))
    source = str(payload.get("source", "web"))

    try:
        result = pipeline.translate_glosses(
            gloss_sequence=cleaned,
            save_history=save_history,
            source=source,
        )
        return jsonify(result), 200
    except Exception as exc:
        return _error(f"NLP translation failed: {exc}", "NLP_ERROR", 500)


@api_bp.post("/speak")
def speak():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    text = str(payload.get("text", "")).strip()

    if not text:
        return _error("Cannot speak an empty sentence.", "EMPTY_TEXT", 400)

    try:
        result = pipeline.speak(text)
        return jsonify(result), 200
    except ValueError as exc:
        return _error(str(exc), "EMPTY_TEXT", 400)
    except Exception as exc:
        return _error(f"Text-to-speech failed: {exc}", "TTS_ERROR", 500)


@api_bp.post("/speak/stop")
def speak_stop():
    pipeline = _get_pipeline()
    try:
        return jsonify(pipeline.stop_speaking()), 200
    except Exception as exc:
        return _error(f"Failed to stop speech: {exc}", "TTS_STOP_ERROR", 500)


@api_bp.post("/speak/audio")
def speak_audio():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    text = str(payload.get("text", "")).strip()

    if not text:
        return _error("Cannot speak an empty sentence.", "EMPTY_TEXT", 400)

    try:
        wav_bytes = pipeline.tts.synthesize_wav(text)
        return Response(
            wav_bytes,
            status=200,
            mimetype="audio/wav",
            headers={"Cache-Control": "no-store"},
        )
    except ValueError as exc:
        return _error(str(exc), "EMPTY_TEXT", 400)
    except Exception as exc:
        return _error(f"Text-to-speech audio synthesis failed: {exc}", "TTS_ERROR", 500)


@api_bp.get("/history")
def get_history():
    pipeline = _get_pipeline()
    items = pipeline.get_history()
    return jsonify({"success": True, "count": len(items), "items": items}), 200


@api_bp.delete("/history")
def delete_history():
    pipeline = _get_pipeline()
    pipeline.clear_history()
    return jsonify({"success": True, "cleared": True}), 200


# --- Dataset Collection & Retraining Endpoints ---

@api_bp.get("/dataset/summary")
def dataset_summary():
    pipeline = _get_pipeline()
    try:
        return jsonify(pipeline.get_dataset_summary()), 200
    except Exception as exc:
        return _error(f"Failed to read dataset summary: {exc}", "DATASET_ERROR", 500)


@api_bp.post("/dataset/record-word")
def record_word():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    label = str(payload.get("label", "")).strip()
    images = payload.get("images") or ([] if not payload.get("image") else [payload.get("image")])
    signer = str(payload.get("signer", "default"))
    image_error = _validate_images(images)
    if image_error:
        return _error(image_error, "INVALID_RECORDING", 400)

    try:
        return jsonify(pipeline.record_word(label=label, images_b64=images, signer=signer)), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_RECORDING", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Failed to save word recording: {exc}", "RECORD_ERROR", 500)


@api_bp.post("/dataset/record-sentence")
def record_sentence():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    sentence = str(payload.get("sentence", "")).strip()
    images = payload.get("images") or []
    signer = str(payload.get("signer", "default"))
    image_error = _validate_images(images)
    if image_error:
        return _error(image_error, "INVALID_RECORDING", 400)

    try:
        return jsonify(
            pipeline.record_sentence(sentence=sentence, images_b64=images, signer=signer)
        ), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_RECORDING", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Failed to save sentence recording: {exc}", "RECORD_ERROR", 500)


@api_bp.post("/dataset/multimodal/record-word")
def record_multimodal_word():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    label = str(payload.get("label", "")).strip()
    images = payload.get("images") or ([] if not payload.get("image") else [payload.get("image")])
    signer = str(payload.get("signer", "default"))
    image_error = _validate_images(images)
    if image_error:
        return _error(image_error, "INVALID_RECORDING", 400)

    try:
        return jsonify(
            pipeline.record_multimodal_word(label=label, images_b64=images, signer=signer)
        ), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_RECORDING", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Failed to save multimodal word recording: {exc}", "RECORD_ERROR", 500)


@api_bp.post("/dataset/multimodal/record-sentence")
def record_multimodal_sentence():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    sentence = str(payload.get("sentence", "")).strip()
    images = payload.get("images") or []
    signer = str(payload.get("signer", "default"))
    image_error = _validate_images(images)
    if image_error:
        return _error(image_error, "INVALID_RECORDING", 400)

    try:
        return jsonify(
            pipeline.record_multimodal_sentence(
                sentence=sentence, images_b64=images, signer=signer
            )
        ), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_RECORDING", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Failed to save multimodal sentence recording: {exc}", "RECORD_ERROR", 500)

@api_bp.delete("/dataset/sample")
def delete_sample():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    kind = str(payload.get("kind", ""))
    target = str(payload.get("target", ""))
    take_id = str(payload.get("take_id", ""))
    try:
        return jsonify(
            pipeline.delete_dataset_sample(kind=kind, target=target, take_id=take_id)
        ), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_DELETE", 400)
    except Exception as exc:
        return _error(f"Failed to delete sample: {exc}", "DELETE_ERROR", 500)


@api_bp.post("/dataset/check-hand")
def dataset_check_hand():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    image_b64 = payload.get("image")
    if not image_b64:
        return _error("Missing 'image' frame in request body.", "MISSING_IMAGE", 400)
    try:
        return jsonify(pipeline.check_dataset_hand(image_b64=image_b64)), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_INPUT", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Hand check failed: {exc}", "HAND_CHECK_ERROR", 500)

@api_bp.post("/dataset/preview-multimodal")
def preview_multimodal_landmarks():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    image_b64 = payload.get("image")

    if not image_b64:
        return _error(
            "Missing 'image' frame in request body.",
            "MISSING_IMAGE",
            400,
        )

    try:
        return jsonify(
            pipeline.preview_multimodal_landmarks(image_b64=image_b64)
        ), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_INPUT", 400)
    except RuntimeError as exc:
        return _error(str(exc), "EXTRACTOR_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(
            f"Multimodal preview failed: {exc}",
            "MULTIMODAL_PREVIEW_ERROR",
            500,
        )

@api_bp.get("/dataset/samples")
def list_dataset_samples():
    pipeline = _get_pipeline()
    kind = request.args.get("kind") or None
    target = request.args.get("target") or None
    try:
        return jsonify(pipeline.list_dataset_samples(kind=kind, target=target)), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_QUERY", 400)
    except Exception as exc:
        return _error(f"Failed to list custom samples: {exc}", "DATASET_LIST_ERROR", 500)


@api_bp.post("/models/retrain")
def retrain_models():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    target = str(payload.get("target", "both"))
    if target not in ("word", "sentence", "both"):
        return _error("'target' must be 'word', 'sentence', or 'both'.", "INVALID_TARGET", 400)
    try:
        return jsonify(pipeline.retrain_v2(target=target)), 200
    except RuntimeError as exc:
        return _error(str(exc), "RETRAIN_BUSY", 409)
    except Exception as exc:
        return _error(f"Retraining failed: {exc}", "RETRAIN_ERROR", 500)

@api_bp.post("/models/multimodal/retrain")
def retrain_multimodal_models():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = _json_object()
    target = str(payload.get("target", "both"))

    if target not in ("word", "sentence", "both"):
        return _error(
            "'target' must be 'word', 'sentence', or 'both'.",
            "INVALID_TARGET",
            400,
        )

    try:
        return jsonify(pipeline.retrain_multimodal(target=target)), 200
    except RuntimeError as exc:
        return _error(str(exc), "RETRAIN_BUSY", 409)
    except Exception as exc:
        return _error(f"Multimodal retraining failed: {exc}", "RETRAIN_ERROR", 500)
