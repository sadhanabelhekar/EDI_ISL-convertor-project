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
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    app.config["SIGNBRIDGE_PIPELINE"] = (
        pipeline if pipeline is not None else SignBridgePipeline()
    )
    app.register_blueprint(api_bp)

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"success": False, "error": "Endpoint not found.", "code": "NOT_FOUND"}), 404

    @app.errorhandler(500)
    def server_error(err):
        return jsonify({"success": False, "error": str(err), "code": "INTERNAL_ERROR"}), 500

    return app


if __name__ == "__main__":
    application = create_app()
    print(f"SignBridge API listening on http://{API_HOST}:{API_PORT}")
    application.run(host=API_HOST, port=API_PORT, debug=False, threaded=True)
