const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:5000/api";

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
  } catch (err) {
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
    throw new Error(`Unexpected response from server (HTTP ${response.status}).`);
  }

  if (!response.ok || (data && data.success === false)) {
    throw new Error(data?.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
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
  translateGlosses: (glossSequence, { saveHistory = true, source = "web" } = {}) =>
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
  getHistory: () => request("/history"),
  clearHistory: () =>
    request("/history", {
      method: "DELETE",
    }),
};
