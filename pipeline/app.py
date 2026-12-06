"""Flask application entry point for SignBridge backend."""

from __future__ import annotations

import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
os.environ.setdefault("KERAS_HOME", str(PROJECT_ROOT / "cv-module" / ".keras_cache"))

from flask import Flask, jsonify
from flask_cors import CORS

from shared.config import API_HOST, API_PORT
from pipeline.routes import api_bp
from pipeline.translator_pipeline import SignBridgePipeline


def create_app(pipeline: SignBridgePipeline | None = None) -> Flask:
    """Create and configure the SignBridge Flask application."""
    app = Flask(__name__)
    # Bound request memory use; dataset recording requests may contain short frame batches.
    app.config["MAX_CONTENT_LENGTH"] = 32 * 1024 * 1024
    # The API receives webcam frames. Do not trust every Chrome extension ID:
    # configure the installed extension's exact ID via SIGNBRIDGE_EXTENSION_ID.
    extra = [o.strip() for o in os.environ.get("SIGNBRIDGE_CORS_ORIGINS", "").split(",") if o.strip()]
    extension_id = os.environ.get("SIGNBRIDGE_EXTENSION_ID", "").strip()
    allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5000", "http://127.0.0.1:5000"]
    if extension_id and len(extension_id) == 32 and all(ch in "abcdefghijklmnop" for ch in extension_id):
        allowed_origins.append(f"chrome-extension://{extension_id}")
    allowed_origins.extend(extra)
    CORS(app, resources={r"/api/*": {"origins": allowed_origins}})

    app.config["SIGNBRIDGE_PIPELINE"] = (
        pipeline if pipeline is not None else SignBridgePipeline()
    )
    app.register_blueprint(api_bp)

    @app.errorhandler(413)
    def request_too_large(_err):
        return jsonify({"success": False, "error": "Request is too large (32 MB maximum).", "code": "REQUEST_TOO_LARGE"}), 413

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"success": False, "error": "Endpoint not found.", "code": "NOT_FOUND"}), 404

    @app.errorhandler(500)
    def server_error(_err):
        app.logger.exception("Unhandled server error")
        return jsonify({"success": False, "error": "An internal server error occurred.", "code": "INTERNAL_ERROR"}), 500

    return app


if __name__ == "__main__":
    application = create_app()
    print(f"SignBridge API listening on http://{API_HOST}:{API_PORT}")
    application.run(host=API_HOST, port=API_PORT, debug=False, threaded=True)
