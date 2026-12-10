# Samwaad (संवाद) – Indian Sign Language to English & Speech

> **Independent Student Project Disclaimer:** Samwaad is an independent academic and accessibility project and is **not** an official product of ISLRTC or the Government of India. It is an assistive prototype and is **not** a replacement for a qualified human ISL interpreter. Read [Limitations & Ethics](docs/LIMITATIONS_AND_ETHICS.md) before relying on any output.

---

## Introduction & Problem Statement

Millions of Deaf and hard-of-hearing individuals communicate using Indian Sign Language (ISL) as their primary language. During classrooms, workplaces, and video calls (Google Meet, Zoom), automated captioning generally covers spoken audio only—leaving ISL signers without direct live translation into grammatical English unless a qualified interpreter is available.

**Samwaad (संवाद)** bridges that gap through a full-stack web dashboard, local sign recognition backend, and companion Chrome Manifest V3 meeting extension.

---

## Key Features

- **Bilingual Accessible Web Dashboard (`EN | हिन्दी`):** Designed around the Samwaad (संवाद) visual system with Light/Dark theme support, persistent accessibility controls (`A-` / `A` / `A+`, High Contrast, Highlight Links, Text Spacing, Line Height, Big Cursor, Hide Images, Reset), and complete English & Hindi UI support.
- **Live Sign Translation Studio:** Real-time webcam detection with synchronized hand, face mesh, and upper-body landmark overlays, supporting both **Word Gloss + NLP** (`64` V2 words with `23`-word V1 baseline fallback) and **Sentence LSTM** (`16` trained V2 sequence phrases).
- **Gloss Buffering & NLP Reconstruction:** Pause-aware sentence boundary preservation (~5s), flicker suppression, possessive/negation handling, Wh-questions, meeting phrases, and English TTS (`pyttsx3` with Web Speech API fallback).
- **Contribute Signs & History:** Interactive local recording workflow (hand-only V2 and experimental multimodal) with take deletion, model retraining triggers, and searchable saved translation history.
- **Learn ISL & Reference Hub:** Searchable/filterable vocabulary browser with ISLRTC dictionary links, alongside dedicated FAQ, Privacy Policy, Disclaimer, Contact, Feedback preview, Sitemap, and 404 screens.
- **Chrome Meeting Extension (MV3):** Floating draggable Shadow DOM panel for Google Meet (`meet.google.com`) and Zoom (`*.zoom.us`) showing live webcam captions, `A-` / `A+` caption sizing, conversation captions, and English TTS.

---

## Architecture & Technology Stack

```
Webcam -> MediaPipe Landmarks (Hands + Face/Pose preview)
       -> Word V2 ExtraTrees (64 classes) / Sentence LSTM (16 classes)
       -> Stability Filter & Pause Sentence Boundary
       -> Rule-Based ISL-to-English NLP -> Captions + Speech (pyttsx3 / Web Speech)
```

| Layer | Folder | Technology Used |
|---|---|---|
| Computer Vision | `cv-module/` | OpenCV, MediaPipe Tasks (`hand_landmarker`, `face_landmarker`, `pose_landmarker`), scikit-learn ExtraTrees & RandomForest, TensorFlow/Keras LSTM |
| NLP Engine | `nlp-module/` | Rule-based ISL gloss normalization, meeting grammar rules, SOV/Wh-question/negation builder |
| Backend API | `pipeline/` | Python Flask REST API (`/api/health`, `/api/predict`, `/api/translate`, `/api/history`, `/api/dataset/*`, `/api/speak`) |
| Web Frontend | `frontend/` | React 18, Vite 6, Tailwind CSS 4, Lucide Icons, Light/Dark + A11y + EN/HI Context |
| Browser Extension | `extension/` | Chrome Manifest V3, Service Worker, Shadow DOM floating caption panel |

Further documentation: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [shared/data_contract.md](shared/data_contract.md), and [docs/TECH_STACK_AUDIT.md](docs/TECH_STACK_AUDIT.md).

---

## Setup & Startup Instructions

### 1. Python Environment & Model Setup

```powershell
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python scripts/download_hand_landmarker.py
```

If cloning from Git with LFS assets (including the `64`-class `cv-module/models/v2/word_v2_model.joblib`):

```bash
git lfs install
git lfs pull
```

Confirm `GET http://127.0.0.1:5000/api/health` reports `hand_landmarker.loaded: true` once the backend is running.

### 2. Start Backend & Frontend

Backend (Flask API on port `5000`):

```powershell
python -m pipeline.app
```

Frontend (React + Vite on `http://localhost:5173`):

```bash
cd frontend
npm install
npm run dev
```

### 3. Install Chrome Extension (Unpacked)

1. Open `chrome://extensions` in Google Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Copy the 32-character Extension ID from the extension card (or click **Copy Extension ID** inside the Samwaad popup).
4. Before starting the Flask backend, set the internal CORS environment variable in the same terminal:

```powershell
$env:SIGNBRIDGE_EXTENSION_ID="paste_the_32_character_extension_id_here"
python -m pipeline.app
```

5. Open a supported `meet.google.com` or `*.zoom.us` tab and click the **Samwaad** toolbar icon to open or start live captions.

---

## Supported Vocabulary & Measured Benchmarks

Verified against project metadata (`shared/vocabulary_v2.json`, `cv-module/models/v2/word_v2_metadata.json`, `cv-module/models/v2/sentence_v2_metadata.json`) and recorded evaluations:

| Evaluation | Dataset / Classes | Measured Result | Notes |
|---|---|---|---|
| V1 Word Classifier (Random Forest) | `23` words, ISL-CSLRT frames | `51.6%` | Baseline fallback |
| V2 Word Classifier (ExtraTrees) | `64` words (`126`-dim normalized hand features) | `57.2%` split (`63.3%` 5-fold CV) | Held out by take; see `word_v2_metadata.json` for latest metadata |
| V2 Sentence Model (Conv1D + BiLSTM) | `16` trained sentences (`108` baseline sequences) | `40.9%` | 20-frame temporal sequence model |
| Meeting Words (Leave-One-Take-Out) | `33` words, `113` custom takes (1 signer) | `86.7%` | Single signer; does not measure cross-signer generalization |

To run automated regression tests:

```bash
pip install -r requirements-dev.txt
python -m pytest tests/test_nlp.py tests/test_security.py -v
```

(`tests/test_cv.py` requires TensorFlow and the downloaded MediaPipe/model assets.)

---

## Screenshots (Placeholders)

- Dashboard (Light & Dark Mode) — *Placeholder: capture desktop & mobile hero + How It Works view.*
- Live Translate Studio — *Placeholder: capture active camera with synchronized hand/face/pose overlays & English caption card.*
- Chrome Meeting Extension — *Placeholder: capture popup & floating Shadow DOM panel inside a Google Meet tab.*

---

## Known Limitations & Privacy

- **Not a Certified Interpreter:** Intended for academic research and assistive demos; always verify critical medical, legal, or official communication directly.
- **Environmental Sensitivity:** Recognition depends on uniform lighting, plain backgrounds, unobstructed framing of hands/shoulders, and trained class coverage.
- **Local HTTP & Storage Scope:** Webcam frames are sent to the configured local Flask backend (`http://127.0.0.1:5000/api`) during active translation/recording. Saved translations reside in `pipeline/translation_history.json`, custom coordinate takes reside in `data/custom_recordings/`, and UI theme/language/accessibility preferences reside in browser `localStorage`.

---

## Contributors

- **Sadhana Belhekar** — Computer Vision
- **Shivani Bankar** — NLP
- **Jiya Barage** — Browser Extension
- **Bhakti Patil** — Pipeline Integration
