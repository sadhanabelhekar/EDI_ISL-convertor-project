# SignBridge — verified technology stack and PPT alignment

This document distinguishes technologies present in the supplied source code from technologies proposed in the EDI PPT.

## Implemented in the supplied codebase

| Layer | Implemented technology | Evidence in project |
|---|---|---|
| Browser extension | Chrome Extension Manifest V3, JavaScript, HTML, CSS | `extension/manifest.json`, `content.js`, `background.js`, `popup.*` |
| Webcam capture | Browser `getUserMedia` / MediaDevices API | `extension/content.js` |
| Local backend | Python, Flask, Flask-CORS | `pipeline/app.py`, `pipeline/routes.py` |
| Computer vision | OpenCV and MediaPipe Tasks HandLandmarker | `cv-module/cv_service/landmarks.py` |
| Word recognition | scikit-learn classifiers (Random Forest / ExtraTrees, depending on model version) | `cv-module/cv_service/model_loader.py`, model metadata |
| Sentence recognition | TensorFlow/Keras sequence model (Conv1D + BiLSTM) | `cv-module/models/`, `cv-module/cv_service/model_loader.py` |
| Translation | Python rule-based gloss normalisation and grammar rules | `nlp-module/nlp_service/` |
| Speech output | Browser speech synthesis in the extension; optional local `pyttsx3` service | `extension/content.js`, `pipeline/tts.py` |
| Dashboard | React and Vite | `frontend/package.json`, `frontend/vite.config.js` |
| Persistence | Local JSON history and local NumPy/JSON custom landmark recordings | `pipeline/history_store.py`, `cv-module/cv_service/dataset_collector.py` |
| Tests | pytest; Node syntax checks; Vite production build | `tests/`, `.github/workflows/ci.yml` |

## Mentioned in the PPT but not verified as implemented

The PPT lists TensorFlow/PyTorch, CNN-LSTM/Transformer, Seq2Seq, Coqui TTS/Indic Parler-TTS, WebRTC, Firebase/MongoDB, and cloud deployment options.

These should be presented as **proposed/future options** unless the team adds and tests them. The supplied code does not establish that PyTorch, Transformer-based recognition, a learned Seq2Seq translator, Coqui/Parler TTS, WebRTC transport, Firebase, MongoDB, or cloud hosting are currently part of the working implementation.

## Recommended wording for the project presentation

"SignBridge is implemented as a Chrome Manifest V3 extension with a JavaScript interface, a local Python Flask API, MediaPipe hand-landmark extraction, scikit-learn word classifiers, a TensorFlow/Keras sentence model, rule-based ISL-gloss-to-English translation, and browser speech synthesis. A React/Vite dashboard supports monitoring and data collection. Transformer-based translation, face/body-aware recognition, cloud deployment and additional TTS engines are future enhancements, not claims about the current prototype."

## Important scope clarification

The current supplied landmark extractor uses hand landmarks. It does not yet implement the PPT's full MediaPipe Holistic hand + face + body pipeline. Do not claim facial-expression or body-pose interpretation as an existing feature.

The extension's reverse-direction captions use browser speech recognition (where supported and permitted by the browser). This is not the same as directly subscribing to a remote participant's WebRTC audio track, and platform/browser support must be tested.

## Results and claims

Use the exact results and evaluation conditions documented in `README.md`. In particular, the one-signer meeting-word result must not be described as signer-independent accuracy or as general ISL translation accuracy. The current system is a constrained-vocabulary research prototype, not a replacement for a qualified interpreter.
