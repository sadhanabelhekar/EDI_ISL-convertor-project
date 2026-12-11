const video = document.getElementById("preview");
const statusEl = document.getElementById("status");
const tabInfoEl = document.getElementById("tabInfo");
const liveBadgeEl = document.getElementById("liveBadge");
const startTransBtn = document.getElementById("startTransBtn");
const stopTransBtn = document.getElementById("stopTransBtn");
const showPanelBtn = document.getElementById("showPanelBtn");
const saveApiBtn = document.getElementById("saveApiBtn");
const previewBtn = document.getElementById("previewBtn");
const apiInput = document.getElementById("apiInput");
const extIdCode = document.getElementById("extIdCode");
const copyExtIdBtn = document.getElementById("copyExtIdBtn");

const DEFAULT_API_BASE = "http://127.0.0.1:5000/api";
const SUPPORTED_URL_PATTERNS = [/^https:\/\/meet\.google\.com\//i, /^https:\/\/[^/]+\.zoom\.us\//i];

let currentStream = null;
let targetMeetingTab = null;

function setStatus(message, tone = "info") {
  statusEl.textContent = message;
  statusEl.classList.remove("is-error", "is-success");
  if (tone === "error") statusEl.classList.add("is-error");
  if (tone === "success") statusEl.classList.add("is-success");
}

function isSupportedMeetingUrl(url) {
  return Boolean(url && SUPPORTED_URL_PATTERNS.some((re) => re.test(url)));
}

function updateLiveStateUI(state) {
  const isEnabled = Boolean(state?.enabled);
  startTransBtn.disabled = !targetMeetingTab || isEnabled;
  stopTransBtn.disabled = !targetMeetingTab || !isEnabled;
  liveBadgeEl.textContent = isEnabled ? `Live (${(state?.activeVersion || "v2").toUpperCase()})` : "Standby";
  liveBadgeEl.classList.toggle("is-live", isEnabled);
}

async function resolveMeetingTab() {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id && isSupportedMeetingUrl(activeTab.url)) {
    return activeTab;
  }

  const meetingTabs = await chrome.tabs.query({
    url: ["https://meet.google.com/*", "https://*.zoom.us/*"],
  });
  return meetingTabs.find((t) => t.active) || meetingTabs[0] || null;
}

async function ensureAndMessageTab(message) {
  targetMeetingTab = await resolveMeetingTab();
  if (!targetMeetingTab?.id) {
    throw new Error("Open a Google Meet (meet.google.com) or Zoom (*.zoom.us) tab first.");
  }

  const ensureResp = await chrome.runtime.sendMessage({
    type: "SIGNBRIDGE_ENSURE_TAB",
    tabId: targetMeetingTab.id,
    tabUrl: targetMeetingTab.url,
  });
  if (!ensureResp?.ok) {
    throw new Error(ensureResp?.error || "Could not prepare extension panel on meeting tab.");
  }

  const response = await chrome.tabs.sendMessage(targetMeetingTab.id, message);
  if (!response?.ok) {
    throw new Error(response?.error || "Meeting tab did not acknowledge command.");
  }
  return response;
}

async function checkBackendHealth() {
  try {
    const resp = await chrome.runtime.sendMessage({
      type: "SIGNBRIDGE_API",
      path: "/health",
      method: "GET",
    });
    if (resp?.ok) {
      const wordV2 = resp.data?.models?.word_v2?.loaded;
      const count = wordV2
        ? resp.data?.models?.word_v2?.num_classes
        : resp.data?.models?.word_rf?.num_classes ?? 0;
      const verLabel = wordV2 ? "v2" : "v1 fallback";
      setStatus(`Backend connected (${verLabel}, ${count} word classes ready).`, "success");
    } else {
      setStatus(`Backend offline: ${resp?.error || "Connection failed"}`, "error");
    }
  } catch (err) {
    setStatus(`Backend check error: ${err.message}`, "error");
  }
}

async function initPopup() {
  const { apiBase } = await chrome.storage.local.get({ apiBase: DEFAULT_API_BASE });
  apiInput.value = apiBase || DEFAULT_API_BASE;
  if (extIdCode && chrome?.runtime?.id) {
    extIdCode.textContent = chrome.runtime.id;
  }

  targetMeetingTab = await resolveMeetingTab();
  if (targetMeetingTab?.id) {
    const host = new URL(targetMeetingTab.url).hostname;
    tabInfoEl.textContent = `Meeting tab detected: ${host}`;
    try {
      const state = await chrome.tabs.sendMessage(targetMeetingTab.id, {
        type: "SIGNBRIDGE_GET_STATE",
      });
      updateLiveStateUI(state);
    } catch {
      updateLiveStateUI({ enabled: false });
    }
  } else {
    tabInfoEl.textContent = "No Google Meet or Zoom tab open.";
    startTransBtn.disabled = true;
    stopTransBtn.disabled = true;
    showPanelBtn.disabled = true;
  }

  await checkBackendHealth();
}

saveApiBtn.addEventListener("click", async () => {
  const apiBase = apiInput.value.trim().replace(/\/+$/, "") || DEFAULT_API_BASE;
  apiInput.value = apiBase;
  await chrome.storage.local.set({ apiBase });
  setStatus("Checking backend...");
  await checkBackendHealth();
});

showPanelBtn.addEventListener("click", async () => {
  try {
    const resp = await ensureAndMessageTab({ type: "SIGNBRIDGE_SHOW_PANEL" });
    updateLiveStateUI(resp);
    setStatus("Floating panel opened in meeting tab.", "success");
  } catch (err) {
    setStatus(err.message, "error");
  }
});

startTransBtn.addEventListener("click", async () => {
  try {
    setStatus("Starting continuous sign-to-speech in meeting tab...");
    const resp = await ensureAndMessageTab({ type: "SIGNBRIDGE_START" });
    updateLiveStateUI(resp);
    setStatus("Continuous sign-to-speech started in meeting tab.", "success");
  } catch (err) {
    setStatus(err.message, "error");
  }
});

stopTransBtn.addEventListener("click", async () => {
  try {
    const resp = await ensureAndMessageTab({ type: "SIGNBRIDGE_STOP" });
    updateLiveStateUI(resp);
    setStatus("Continuous sign-to-speech stopped.", "info");
  } catch (err) {
    setStatus(err.message, "error");
  }
});

function stopPopupPreview() {
  if (currentStream) {
    currentStream.getTracks().forEach((track) => track.stop());
    currentStream = null;
  }
  video.srcObject = null;
  video.classList.remove("is-active");
  previewBtn.textContent = "Test Local Webcam Preview";
}

previewBtn.addEventListener("click", async () => {
  if (currentStream) {
    stopPopupPreview();
    setStatus("Popup webcam preview stopped.");
    return;
  }

  setStatus("Requesting camera preview access...");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    currentStream = stream;
    video.srcObject = stream;
    video.classList.add("is-active");
    await video.play();
    previewBtn.textContent = "Stop Webcam Preview";
    setStatus("Popup webcam preview active (auto-stops when popup closes).", "success");
  } catch (err) {
    stopPopupPreview();
    setStatus(`Camera error: ${err.name} — ${err.message}`, "error");
  }
});

window.addEventListener("pagehide", stopPopupPreview);
window.addEventListener("beforeunload", stopPopupPreview);

copyExtIdBtn?.addEventListener("click", async () => {
  const extId = chrome?.runtime?.id || "";
  if (!extId) return;
  try {
    await navigator.clipboard.writeText(extId);
    setStatus(`Copied ID (${extId}). Set SIGNBRIDGE_EXTENSION_ID before starting Flask.`, "success");
  } catch {
    setStatus(`Extension ID: ${extId}`, "info");
  }
});

initPopup();
