const video = document.getElementById("preview");
const statusEl = document.getElementById("status");
const startBtn = document.getElementById("startBtn");
const saveApiBtn = document.getElementById("saveApiBtn");
const showPanelBtn = document.getElementById("showPanelBtn");
const apiInput = document.getElementById("apiInput");

let currentStream = null;

async function initPopup() {
  const { apiBase } = await chrome.storage.local.get({ apiBase: "http://127.0.0.1:5000/api" });
  apiInput.value = apiBase;
}

saveApiBtn.addEventListener("click", async () => {
  const apiBase = apiInput.value.trim().replace(/\/+$/, "");
  await chrome.storage.local.set({ apiBase });
  statusEl.textContent = "Checking backend...";
  try {
    const resp = await chrome.runtime.sendMessage({
      type: "SIGNBRIDGE_API",
      path: "/health",
      method: "GET",
    });
    if (resp?.ok) {
      const classes = resp.data?.models?.word_rf?.num_classes ?? 0;
      statusEl.textContent = `Backend connected (${classes} word classes ready).`;
    } else {
      statusEl.textContent = `Backend offline: ${resp?.error || "Connection failed"}`;
    }
  } catch (err) {
    statusEl.textContent = `Error: ${err.message}`;
  }
});

showPanelBtn.addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      statusEl.textContent = "No active tab found.";
      return;
    }
    await chrome.tabs.sendMessage(tab.id, { type: "SIGNBRIDGE_SHOW_PANEL" });
    statusEl.textContent = "SignBridge panel shown on page.";
  } catch {
    statusEl.textContent = "Open Google Meet or Zoom to use the floating panel.";
  }
});

startBtn.addEventListener("click", async () => {
  statusEl.textContent = "Requesting camera access...";
  try {
    if (currentStream) {
      currentStream.getTracks().forEach((track) => track.stop());
      currentStream = null;
      video.srcObject = null;
      startBtn.textContent = "Test Webcam Preview";
      statusEl.textContent = "Webcam stopped.";
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    currentStream = stream;
    video.srcObject = stream;
    await video.play();
    startBtn.textContent = "Stop Webcam Preview";
    statusEl.textContent = "Webcam active.";
  } catch (err) {
    statusEl.textContent = `Camera error: ${err.name} — ${err.message}`;
  }
});

initPopup();
