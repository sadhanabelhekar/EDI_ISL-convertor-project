# SignBridge: Run and Demo Guide

See the README quick start for setup. Short version (macOS/Linux use `python3` and `source venv/bin/activate`):

1. **API:** from the project root, `python -m pipeline.app` (http://127.0.0.1:5000). Check `GET /api/health`:
   `word_v2.loaded` must be true. If not, run `git lfs pull`.
2. **Dashboard:** `cd frontend && npm install && npm run dev`, open http://localhost:5173 in Chrome or Edge.
3. **Extension:** `chrome://extensions` -> Developer mode -> Load unpacked -> select `extension/`.
   Open the extension popup and click **Copy SIGNBRIDGE_EXTENSION_ID**, set it in `.env` (or as an environment variable before starting `python -m pipeline.app`), then open `meet.google.com` or `*.zoom.us` to see the floating SignBridge panel.
4. **Tests:** `python -m pytest tests -v`.
5. **Evaluation:** `python cv-module/evaluate_signer_independent.py`.

Captions need Chrome or Edge and microphone permission for the page.
