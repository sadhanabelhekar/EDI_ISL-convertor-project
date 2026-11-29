const DEFAULT_API_BASE = "http://127.0.0.1:5000/api";

async function getApiBase() {
  const { apiBase } = await chrome.storage.local.get({ apiBase: DEFAULT_API_BASE });
  return apiBase || DEFAULT_API_BASE;
}

async function callBackend(path, method = "GET", body = null) {
  const base = await getApiBase();
  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body !== null && method !== "GET") {
    options.body = JSON.stringify(body);
  }
  const response = await fetch(`${base}${path}`, options);
  const data = await response.json();
  if (!response.ok || data?.success === false) {
    throw new Error(data?.error || `HTTP ${response.status}`);
  }
  return data;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === "SIGNBRIDGE_API") {
        const result = await callBackend(message.path, message.method || "GET", message.body ?? null);
        sendResponse({ ok: true, data: result });
        return;
      }
      sendResponse({ ok: false, error: "Unknown message type." });
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || "Backend unreachable." });
    }
  })();
  return true;
});
