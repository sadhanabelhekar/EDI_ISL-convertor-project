"""Flask API routes implementing the SignBridge data contract."""

from __future__ import annotations

import base64
from typing import Any

from flask import Blueprint, current_app, jsonify, request


api_bp = Blueprint("signbridge_api", __name__, url_prefix="/api")


def _error(message: str, code: str, status: int = 400):
    return jsonify({"success": False, "error": message, "code": code}), status


def _get_pipeline():
    return current_app.config["SIGNBRIDGE_PIPELINE"]


@api_bp.get("/health")
def health():
    pipeline = _get_pipeline()
    return jsonify(pipeline.health()), 200


@api_bp.post("/predict")
def predict():
    pipeline = _get_pipeline()

    mode = "word"
    session_id = "default"
    reset_sequence = False
    model_version = None
    confidence_threshold = None
    image_b64: str | None = None

    if request.content_type and "multipart/form-data" in request.content_type:
        file = request.files.get("frame") or request.files.get("image")
        if file is not None:
            image_b64 = base64.b64encode(file.read()).decode("ascii")
        mode = request.form.get("mode", "word")
        session_id = request.form.get("session_id", "default")
        reset_sequence = request.form.get("reset_sequence", "false").lower() == "true"
        model_version = request.form.get("model_version") or None
        raw_thresh = request.form.get("confidence_threshold")
        confidence_threshold = float(raw_thresh) if raw_thresh else None
    else:
        payload: dict[str, Any] = request.get_json(silent=True) or {}
        image_b64 = payload.get("image")
        mode = str(payload.get("mode", "word"))
        session_id = str(payload.get("session_id", "default"))
        reset_sequence = bool(payload.get("reset_sequence", False))
        model_version = payload.get("model_version") or None
        raw_thresh = payload.get("confidence_threshold")
        confidence_threshold = float(raw_thresh) if raw_thresh is not None else None

    if not image_b64:
        return _error("Missing 'image' frame in request body.", "MISSING_IMAGE", 400)

    try:
        result = pipeline.predict_from_base64(
            image_b64=image_b64,
            mode=mode,
            session_id=session_id,
            reset_sequence=reset_sequence,
            model_version=model_version,
            confidence_threshold=confidence_threshold,
        )
        return jsonify(result), 200
    except ValueError as exc:
        return _error(str(exc), "INVALID_INPUT", 400)
    except RuntimeError as exc:
        return _error(str(exc), "MODEL_UNAVAILABLE", 503)
    except Exception as exc:
        return _error(f"Prediction failed: {exc}", "PREDICTION_ERROR", 500)


@api_bp.post("/predict/reset")
def reset_predict():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    session_id = str(payload.get("session_id", "default"))
    return jsonify(pipeline.reset_prediction_session(session_id)), 200


@api_bp.post("/predict/glosses")
def update_predict_glosses():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    session_id = str(payload.get("session_id", "default"))
    glosses = payload.get("gloss_sequence")
    if not isinstance(glosses, list):
        return _error("'gloss_sequence' must be a list.", "INVALID_GLOSSES", 400)
    return jsonify(pipeline.update_prediction_glosses(glosses, session_id=session_id)), 200


@api_bp.post("/translate")
def translate():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = request.get_json(silent=True) or {}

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
    payload: dict[str, Any] = request.get_json(silent=True) or {}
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
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    label = str(payload.get("label", "")).strip()
    images = payload.get("images") or ([] if not payload.get("image") else [payload.get("image")])
    signer = str(payload.get("signer", "default"))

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
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    sentence = str(payload.get("sentence", "")).strip()
    images = payload.get("images") or []
    signer = str(payload.get("signer", "default"))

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


@api_bp.delete("/dataset/sample")
def delete_sample():
    pipeline = _get_pipeline()
    payload: dict[str, Any] = request.get_json(silent=True) or {}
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
    payload: dict[str, Any] = request.get_json(silent=True) or {}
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
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    target = str(payload.get("target", "both"))
    if target not in ("word", "sentence", "both"):
        return _error("'target' must be 'word', 'sentence', or 'both'.", "INVALID_TARGET", 400)
    try:
        return jsonify(pipeline.retrain_v2(target=target)), 200
    except RuntimeError as exc:
        return _error(str(exc), "RETRAIN_BUSY", 409)
    except Exception as exc:
        return _error(f"Retraining failed: {exc}", "RETRAIN_ERROR", 500)
