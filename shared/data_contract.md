# SignBridge Data Contract (v1.0)

This document defines the canonical data schemas exchanged between `cv-module`, `nlp-module`, `pipeline` (Flask API), `frontend`, and `extension`.

---

## 1. CV Module Output (`/api/predict`)

### Request (`POST /api/predict`)
JSON body (or multipart image `frame`):
```json
{
  "image": "data:image/jpeg;base64,...",
  "mode": "word",
  "session_id": "default",
  "reset_sequence": false
}
```
- `image` (string, required unless `landmarks` provided): Base64-encoded image frame (`JPEG`/`PNG`, optionally with data URL prefix).
- `mode` (string, optional, default `"word"`):
  - `"word"`: 23-word Random Forest static landmark classifier (produces word/gloss tokens for the NLP module).
  - `"sentence"`: 16-sentence 2-hand LSTM sequence classifier (`(20, 126)` wrist-relative buffer).
- `session_id` (string, optional, default `"default"`): Isolates sequence buffer and duplicate-gesture debounce state per client/session.
- `reset_sequence` (boolean, optional, default `false`): Clears buffered frames / debounce history for `session_id`.

### Response (`200 OK`)
```json
{
  "success": true,
  "mode": "word",
  "hand_detected": true,
  "num_hands": 1,
  "landmarks_pixel": [[[0.5, 0.5], ...]],
  "raw_label": "WATER",
  "gloss": "WATER",
  "confidence": 0.87,
  "accepted": true,
  "is_duplicate": false,
  "gloss_sequence": ["I", "WATER", "WANT"],
  "sequence_progress": {
    "current": 1,
    "required": 1
  },
  "direct_sentence": null,
  "message": "Recognized: WATER"
}
```
Notes:
- When `hand_detected` is `false`, `raw_label` and `gloss` are `null`, `confidence` is `0.0`, `accepted` is `false`.
- `accepted` is `true` only when `hand_detected` is `true`, `confidence >= threshold`, and the gesture is not suppressed by the duplicate/cooldown filter.
- `gloss_sequence` is the canonical list of accepted gloss tokens ready for `nlp-module`.

---

## 2. NLP Module Input & Output (`/api/translate`)

### Request (`POST /api/translate`)
```json
{
  "gloss_sequence": ["I", "WATER", "WANT"],
  "save_history": true,
  "source": "web"
}
```

### Response (`200 OK`)
```json
{
  "success": true,
  "gloss_sequence": ["I", "WATER", "WANT"],
  "normalized_glosses": ["I", "WATER", "WANT"],
  "text": "I want water.",
  "method": "rule_based",
  "unknown_tokens": [],
  "history_entry": {
    "id": "tr_20261129_091500_ab12",
    "timestamp": "2026-11-29T09:15:00+05:30",
    "gloss_sequence": ["I", "WATER", "WANT"],
    "text": "I want water.",
    "source": "web"
  }
}
```

---

## 3. Text-to-Speech (`/api/speak`, `/api/speak/stop`)

### Request (`POST /api/speak`)
```json
{
  "text": "I want water."
}
```

### Response (`200 OK`)
```json
{
  "success": true,
  "speaking": true,
  "text": "I want water.",
  "engine": "pyttsx3"
}
```

### Stop Request (`POST /api/speak/stop`)
Stops active backend TTS playback and returns:
```json
{
  "success": true,
  "speaking": false
}
```

---

## 4. Translation History (`/api/history`)

### `GET /api/history`
Returns most recent entries first:
```json
{
  "success": true,
  "count": 1,
  "items": [
    {
      "id": "tr_20261129_091500_ab12",
      "timestamp": "2026-11-29T09:15:00+05:30",
      "gloss_sequence": ["I", "WATER", "WANT"],
      "text": "I want water.",
      "source": "web"
    }
  ]
}
```

### `DELETE /api/history`
Clears all stored translation history:
```json
{
  "success": true,
  "cleared": true
}
```

---

## 5. Health & Model Metadata (`GET /api/health`)
```json
{
  "status": "ok",
  "models": {
    "word_rf": {
      "loaded": true,
      "num_classes": 23,
      "classes": ["ANGRY", "COLLEGE_SCHOOL", "..."]
    },
    "sentence_lstm": {
      "loaded": true,
      "num_classes": 16,
      "input_shape": [20, 126]
    },
    "hand_landmarker": {
      "loaded": true
    }
  }
}
```

---

## 6. Error Contract (All Endpoints)
Non-2xx responses return JSON:
```json
{
  "success": false,
  "error": "Human-readable description of the error.",
  "code": "ERROR_CODE"
}
```
