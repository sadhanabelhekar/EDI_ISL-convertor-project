const DEFAULT_API_BASE = "http://127.0.0.1:5000/api";
const SUPPORTED_URL_PATTERNS = [/^https:\/\/meet\.google\.com\//i, /^https:\/\/[^/]+\.zoom\.us\//i];

function isSupportedMeetingUrl(url) {
  return Boolean(url && SUPPORTED_URL_PATTERNS.some((re) => re.test(url)));
}

async function getApiBase() {
  const { apiBase } = await chrome.storage.local.get({ apiBase: DEFAULT_API_BASE });
  return (apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function callBackend(path, method = "GET", body = null, timeoutMs = 6000, responseType = "json") {
  const base = await getApiBase();
  const effectiveTimeout = path === "/predict" || path === "/speak/audio" ? 10000 : timeoutMs;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);

  const options = {
    method,
    headers: { "Content-Type": "application/json" },
    signal: controller.signal,
  };
  if (body !== null && method !== "GET") {
    options.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${base}${path}`, options);
    const contentType = response.headers.get("content-type") || "";

    if (responseType === "dataUrl" && response.ok) {
      const buf = await response.arrayBuffer();
      const mime = (contentType.split(";")[0] || "audio/wav").trim() || "audio/wav";
      return { dataUrl: `data:${mime};base64,${arrayBufferToBase64(buf)}`, mimeType: mime };
    }

    const data = contentType.includes("application/json")
      ? await response.json()
      : { success: false, error: `Unexpected server response (HTTP ${response.status})` };

    if (!response.ok || data?.success === false) {
      throw new Error(data?.error || `HTTP ${response.status}`);
    }
    return data;
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(`Request timed out (${Math.round(effectiveTimeout / 1000)}s). Check Flask backend.`);
    }
    if (/Failed to fetch|NetworkError/i.test(err?.message || "")) {
      throw new Error(`Cannot reach SignBridge backend at ${base}.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureContentScriptOnTab(tabId, tabUrl) {
  if (!tabId || !isSupportedMeetingUrl(tabUrl)) {
    throw new Error("Open a Google Meet (meet.google.com) or Zoom (*.zoom.us) tab first.");
  }

  try {
    const ping = await chrome.tabs.sendMessage(tabId, { type: "SIGNBRIDGE_PING" });
    if (ping?.ok) {
      return { alreadyInjected: true };
    }
  } catch {
    // Content script not present yet; inject once cleanly
  }

  await chrome.scripting.insertCSS({ target: { tabId }, files: ["content.css"] });
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  return { alreadyInjected: false };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === "SIGNBRIDGE_API") {
        const result = await callBackend(
          message.path,
          message.method || "GET",
          message.body ?? null,
          message.timeoutMs || 6000,
          message.responseType || "json"
        );
        sendResponse({ ok: true, data: result });
        return;
      }

      if (message?.type === "SIGNBRIDGE_ENSURE_TAB") {
        const res = await ensureContentScriptOnTab(message.tabId, message.tabUrl);
        sendResponse({ ok: true, ...res });
        return;
      }

      sendResponse({ ok: false, error: "Unknown message type." });
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || "Extension request failed." });
    }
  })();
  return true;
});
