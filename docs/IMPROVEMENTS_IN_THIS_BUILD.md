# Improvements in this SignBridge build

## Changes applied

1. Deferred computer-vision imports until a real CV pipeline is instantiated. Lightweight NLP and security tests no longer need to import MediaPipe/TensorFlow merely because Flask routes are imported.
2. Made the pytest shared model fixture lazy. Only tests that request the real model registry load the heavy ML stack.
3. Restricted Chrome-extension CORS to the exact ID supplied through `SIGNBRIDGE_EXTENSION_ID`; removed the blanket allow-all-extension-ID pattern.
4. Added a 32 MB Flask request limit and a structured 413 response.
5. Added prediction validation for image type/size, mode, model version, session ID, reset flag and confidence threshold.
6. Added dataset recording validation for frame-array type, frame count and encoded frame size.
7. Avoided returning raw internal exception messages from prediction and unhandled server errors.
8. Generated a unique prediction session ID for each extension content-script instance, avoiding collisions between meeting tabs.
9. Added `docs/TECH_STACK_AUDIT.md` to reconcile the PPT's proposed stack with the technologies that are actually present in the source.

## Verification status

- Python source compilation: passed for the modified Python files.
- Full pytest run: not completed in the packaging environment because Flask is not installed there. The lightweight CI job installs Flask/Flask-CORS and runs NLP + security tests.
- Browser, webcam, Meet/Zoom and model inference checks: must be run on the team's Windows machines with the actual Chrome extension ID and model assets.
- No new model accuracy claim is made. Existing reported metrics and their limitations remain unchanged.
