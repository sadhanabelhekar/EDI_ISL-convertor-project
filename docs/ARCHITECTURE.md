# Architecture

```mermaid
flowchart LR
  subgraph Browser
    EXT[Chrome extension<br/>content.js panel] -- frames every 160-280 ms --> BG[background.js<br/>service worker]
    EXT -- microphone --> STT[Web Speech API<br/>live captions]
    EXT --> TTS[Browser speech synthesis]
  end
  BG -- JSON over http://127.0.0.1:5000 --> API[Flask API<br/>pipeline/routes.py]
  DASH[React dashboard] --> API
  API --> CV[cv_service<br/>MediaPipe + classifier]
  CV --> FILTER[stability vote +<br/>duplicate cooldown]
  FILTER --> NLP[nlp_service<br/>gloss normaliser + ISL grammar rules]
  NLP --> HIST[(history JSON)]
  API --> COLL[dataset collector<br/>custom_recordings/]
  COLL --> TRAIN[train_v2_models.py] --> CV
```

## Design decisions

- **Landmarks, not pixels.** MediaPipe reduces each frame to 21 points per hand. The model is small, fast and
  never sees the background or face, which helps privacy.
- **Features are normalised** (wrist-centred, scaled by palm size), so distance from the camera matters less.
- **Stability vote and cooldown** (`shared/config.py`) stop one held sign from being emitted ten times.
- **Gloss then grammar.** ISL word order differs from English, so recognition outputs glosses and a rule engine
  (`nlp-module`) produces the sentence. `BaseSentenceTranslator` is the swap-in point for a learned model.
- **Models are versioned** (v1 kept untouched, v2 beside it) and can be hot-reloaded after retraining from the dashboard.
- **Local only.** The API binds to `127.0.0.1` and enforces a CORS allow-list (`pipeline/app.py`).

## Scope notes

- The current extractor uses MediaPipe HandLandmarker and hand landmarks; face and full-body pose landmarks from MediaPipe Holistic are not implemented in this build.
- The browser speech-recognition path listens to audio available to the local microphone. It is not direct remote-participant WebRTC track capture.
- CORS restricts browser origins but does not authenticate arbitrary local processes. Keep the backend bound to loopback and do not expose it on a public network.

## Known weak points

Single-frame word classifier, hands only, tiny single-signer custom dataset, 4-6 frames per second over HTTP.
See [LIMITATIONS_AND_ETHICS.md](LIMITATIONS_AND_ETHICS.md).
