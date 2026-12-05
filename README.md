# SignBridge: Indian Sign Language to English, inside your video call

**The problem.** India has millions of Deaf and hard-of-hearing people, and Indian Sign Language (ISL) is their
primary language. Video calls (Google Meet, Zoom) now run school, work and interviews, but they offer captions
for speech only. A person who signs has no way to be understood live unless an interpreter is present, and
interpreters are scarce and expensive.

**SignBridge** is a Chrome extension plus a local recognition engine. It watches the signer's webcam, recognises
ISL signs, rewrites the ISL gloss order into grammatical English, shows it on screen and can speak it aloud.
A "conversation mode" shows live captions of the other person so the exchange works in both directions.

> Status: research prototype. Read [Results](#results-honest) and
> [Limitations and ethics](docs/LIMITATIONS_AND_ETHICS.md) before trusting any output.

## How it works

```
Webcam -> MediaPipe hand landmarks -> sign classifier (word / sentence)
       -> stability + duplicate filter -> gloss sequence
       -> ISL grammar rules (gloss -> English) -> text + speech
```

Full diagram and API: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [shared/data_contract.md](shared/data_contract.md).

| Part | Folder | Job |
|---|---|---|
| Computer vision | `cv-module/` | Hand landmarks, word and sentence models, dataset collector |
| NLP | `nlp-module/` | Gloss normalisation and rule-based ISL to English grammar |
| API | `pipeline/` | Flask API tying CV, NLP, history and speech together |
| Extension | `extension/` | Floating panel in Meet/Zoom, captions, speech |
| Dashboard | `frontend/` | React app: live translation, data collection, history |

## Quick start

```bash
git lfs install && git lfs pull            # the v2 word model is stored with Git LFS (about 260 MB)
python -m venv venv && source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
python -m pipeline.app                     # API on http://127.0.0.1:5000
```

Extension: open `chrome://extensions`, turn on Developer mode, **Load unpacked**, choose the `extension/` folder,
then open a Meet or Zoom tab. Dashboard: `cd frontend && npm install && npm run dev`.

If `git lfs pull` was skipped, `cv-module/models/v2/word_v2_model.joblib` will be a 134-byte text pointer
and the app falls back to the weaker v1 model. Check `GET /api/health`.

Tests: `pip install -r requirements-dev.txt && python -m pytest tests -v`
(`test_cv.py` and `test_api.py` need TensorFlow and the model files; NLP and security tests do not).

## Results (honest)

| Evaluation | Data | Accuracy | Notes |
|---|---|---|---|
| v1 word model (Random Forest) | 23 words, ISL-CSLRT frames | 51.6% | chance is 4.3% |
| v2 word model (ExtraTrees) | 64 words, corpus + own recordings, held out by take | 57.2% (63.3% 5-fold) | 20 of 64 words never recognised; corpus images are each their own group, so this may be optimistic |
| v2 sentence model (Conv1D + BiLSTM) | 16 sentences, 108 sequences | 40.9% | no own recordings used yet |
| Meeting words, leave-one-take-out | 33 words, 113 own takes, **one signer** | 86.7% | does **not** show it works for other people |

Run `python cv-module/evaluate_signer_independent.py` to regenerate the last row. With two or more signers
in `data/custom_recordings/` it switches to leave-one-signer-out, which is the number that matters.
The honest summary: signs are learnable from landmarks, but nobody has measured generalisation to new signers yet.

## Privacy

Frames go only to the API on your own computer (`127.0.0.1`). The API accepts requests only from localhost and
the extension. Nothing is uploaded. The extension releases the camera when the panel is hidden or the tab loses focus.

## Roadmap

1. Record 5+ signers and report leave-one-signer-out accuracy ([protocol](docs/DATA_COLLECTION_PROTOCOL.md)).
2. Add pose and face landmarks, and treat words as short sequences instead of single frames.
3. Add an explicit "not signing" class and calibrated confidence.
4. Run MediaPipe in the browser and send only landmarks, so no Python server is needed.
5. Test with Deaf ISL users and an ISL interpreter; fix vocabulary and grammar from their feedback.

## Team

Sadhana Belhekar (Computer Vision), Shivani Bankar (NLP), Jiya Barage (Browser Extension),
Bhakti Patil (Pipeline Integration).
