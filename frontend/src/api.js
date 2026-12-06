
const API_BASE =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:5000/api";

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error(
      "Cannot reach the SignBridge Flask backend at " +
        API_BASE +
        ". Make sure the Python backend server is running."
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      `Unexpected response from server (HTTP ${response.status}).`
    );
  }

  if (!response.ok || (data && data.success === false)) {
    throw new Error(
      data?.error || `Request failed with status ${response.status}`
    );
  }

  return data;
}

export const api = {
  // Health and live prediction
  getHealth: () => request("/health"),

  predictFrame: (payload) =>
    request("/predict", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resetPredict: (sessionId = "web") =>
    request("/predict/reset", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId }),
    }),

  updatePredictGlosses: (glossSequence, sessionId = "web") =>
    request("/predict/glosses", {
      method: "POST",
      body: JSON.stringify({
        session_id: sessionId,
        gloss_sequence: glossSequence,
      }),
    }),

  // Translation and speech
  translateGlosses: (
    glossSequence,
    { saveHistory = true, source = "web" } = {}
  ) =>
    request("/translate", {
      method: "POST",
      body: JSON.stringify({
        gloss_sequence: glossSequence,
        save_history: saveHistory,
        source,
      }),
    }),

  speakText: (text) =>
    request("/speak", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  stopSpeaking: () =>
    request("/speak/stop", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  // Translation history
  getHistory: () => request("/history"),

  clearHistory: () =>
    request("/history", {
      method: "DELETE",
    }),

  // Existing hand-only dataset collection
  getDatasetSummary: () => request("/dataset/summary"),

  recordWord: ({ label, images, signer = "default" }) =>
    request("/dataset/record-word", {
      method: "POST",
      body: JSON.stringify({ label, images, signer }),
    }),

  recordSentence: ({ sentence, images, signer = "default" }) =>
    request("/dataset/record-sentence", {
      method: "POST",
      body: JSON.stringify({ sentence, images, signer }),
    }),

  deleteDatasetSample: ({ kind, target, takeId }) =>
    request("/dataset/sample", {
      method: "DELETE",
      body: JSON.stringify({
        kind,
        target,
        take_id: takeId,
      }),
    }),

  checkDatasetHand: (image) =>
    request("/dataset/check-hand", {
      method: "POST",
      body: JSON.stringify({ image }),
    }),

    previewMultimodalLandmarks: (image) =>
  request("/dataset/preview-multimodal", {
    method: "POST",
    body: JSON.stringify({ image }),
  }),

  getDatasetSamples: ({ kind, target } = {}) => {
    const params = new URLSearchParams();

    if (kind) params.set("kind", kind);
    if (target) params.set("target", target);

    const qs = params.toString();

    return request(`/dataset/samples${qs ? `?${qs}` : ""}`);
  },

  // Existing v2 model retraining
  retrainModels: (target = "both") =>
    request("/models/retrain", {
      method: "POST",
      body: JSON.stringify({ target }),
    }),

  // NEW: Multimodal dataset collection (hands + face + pose)
  recordMultimodalWord: ({ label, images, signer = "default" }) =>
    request("/dataset/multimodal/record-word", {
      method: "POST",
      body: JSON.stringify({ label, images, signer }),
    }),

  recordMultimodalSentence: ({
    sentence,
    images,
    signer = "default",
  }) =>
    request("/dataset/multimodal/record-sentence", {
      method: "POST",
      body: JSON.stringify({ sentence, images, signer }),
    }),

  // NEW: Multimodal model retraining
  retrainMultimodalModels: (target = "both") =>
    request("/models/multimodal/retrain", {
      method: "POST",
      body: JSON.stringify({ target }),
    }),
};
