(() => {
  if (document.getElementById("signbridge-extension-root")) {
    return;
  }

  const SESSION_ID = "chrome_extension";
  const host = document.createElement("div");
  host.id = "signbridge-extension-root";
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      :host {
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #0f172a;
      }
      * {
        box-sizing: border-box;
      }
      .sb-panel {
        width: 340px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 14px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.18);
        overflow: hidden;
      }
      .sb-panel.is-hidden {
        display: none;
      }
      .sb-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        background: #0f766e;
        color: #ffffff;
        cursor: move;
        user-select: none;
      }
      .sb-title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sb-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.2);
        font-size: 11px;
        font-weight: 700;
      }
      .sb-title {
        font-size: 13px;
        font-weight: 600;
      }
      .sb-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .sb-icon-btn {
        border: 0;
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .sb-icon-btn:hover {
        background: rgba(255, 255, 255, 0.3);
      }
      .sb-body {
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .sb-body.is-minimized {
        display: none;
      }
      .sb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .sb-status {
        font-size: 11px;
        font-weight: 500;
        color: #475569;
      }
      .sb-status.is-error {
        color: #b91c1c;
      }
      .sb-video-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        border-radius: 8px;
        overflow: hidden;
        background: #0f172a;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scaleX(-1);
      }
      .sb-box {
        border: 1px solid #e2e8f0;
        background: #f8fafc;
        border-radius: 8px;
        padding: 8px 10px;
      }
      .sb-label {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
        margin-bottom: 4px;
      }
      .sb-glosses {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 22px;
        font-size: 11px;
        color: #475569;
      }
      .sb-chip {
        background: #ffffff;
        border: 1px solid #99f6e4;
        color: #0f766e;
        border-radius: 4px;
        padding: 2px 6px;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 11px;
        font-weight: 600;
      }
      .sb-sentence {
        font-size: 15px;
        font-weight: 600;
        color: #0f172a;
        line-height: 1.35;
        min-height: 24px;
      }
      .sb-actions {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 6px;
      }
      .sb-btn {
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #1e293b;
        border-radius: 8px;
        padding: 7px 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .sb-btn:hover {
        background: #f1f5f9;
      }
      .sb-btn.primary {
        background: #0f766e;
        border-color: #0f766e;
        color: #ffffff;
      }
      .sb-btn.primary:hover {
        background: #115e59;
      }
      .sb-btn.danger {
        background: #fef2f2;
        border-color: #fecaca;
        color: #991b1b;
      }
      .sb-note {
        font-size: 10px;
        color: #64748b;
        line-height: 1.35;
      }
    </style>

    <div id="panel" class="sb-panel">
      <div id="dragHandle" class="sb-header">
        <div class="sb-title-wrap">
          <span class="sb-badge">SB</span>
          <span class="sb-title">SignBridge ISL</span>
        </div>
        <div class="sb-header-actions">
          <button id="minBtn" type="button" class="sb-icon-btn" aria-label="Minimize panel">_</button>
          <button id="hideBtn" type="button" class="sb-icon-btn" aria-label="Hide panel">X</button>
        </div>
      </div>

      <div id="body" class="sb-body">
        <div class="sb-row">
          <button id="toggleBtn" type="button" class="sb-btn primary" style="flex: 1;">
            Enable Translation
          </button>
        </div>

        <div id="statusText" class="sb-status">Disabled. Click Enable Translation to start.</div>

        <div class="sb-video-wrap">
          <video id="camVideo" autoplay muted playsinline></video>
        </div>

        <div class="sb-box">
          <div class="sb-label">Recognized Glosses</div>
          <div id="glossContainer" class="sb-glosses">Waiting for signs...</div>
        </div>

        <div class="sb-box">
          <div class="sb-label">English Sentence</div>
          <div id="sentenceText" class="sb-sentence">—</div>
        </div>

        <div class="sb-actions">
          <button id="speakBtn" type="button" class="sb-btn primary">Speak</button>
          <button id="stopSpeechBtn" type="button" class="sb-btn">Stop</button>
          <button id="clearBtn" type="button" class="sb-btn danger">Clear</button>
        </div>

        <div class="sb-note">
          Translates your local webcam ISL signs via the SignBridge Flask backend.
        </div>
      </div>
    </div>
  `;

  const panel = shadow.getElementById("panel");
  const dragHandle = shadow.getElementById("dragHandle");
  const body = shadow.getElementById("body");
  const minBtn = shadow.getElementById("minBtn");
  const hideBtn = shadow.getElementById("hideBtn");
  const toggleBtn = shadow.getElementById("toggleBtn");
  const statusText = shadow.getElementById("statusText");
  const video = shadow.getElementById("camVideo");
  const glossContainer = shadow.getElementById("glossContainer");
  const sentenceText = shadow.getElementById("sentenceText");
  const speakBtn = shadow.getElementById("speakBtn");
  const stopSpeechBtn = shadow.getElementById("stopSpeechBtn");
  const clearBtn = shadow.getElementById("clearBtn");

  let enabled = false;
  let stream = null;
  let pollTimer = null;
  let inFlight = false;
  let currentSentence = "";
  let captureCanvas = document.createElement("canvas");

  async function apiCall(path, method = "GET", body = null) {
    const resp = await chrome.runtime.sendMessage({
      type: "SIGNBRIDGE_API",
      path,
      method,
      body,
    });
    if (!resp?.ok) {
      throw new Error(resp?.error || "Backend unavailable.");
    }
    return resp.data;
  }

  function setStatus(msg, isError = false) {
    statusText.textContent = msg;
    statusText.classList.toggle("is-error", isError);
  }

  function renderGlosses(glosses) {
    glossContainer.innerHTML = "";
    if (!glosses || glosses.length === 0) {
      glossContainer.textContent = "Waiting for signs...";
      return;
    }
    for (const g of glosses) {
      const chip = document.createElement("span");
      chip.className = "sb-chip";
      chip.textContent = g;
      glossContainer.appendChild(chip);
    }
  }

  async function captureLoop() {
    if (!enabled || inFlight || video.readyState < 2) return;
    const targetW = 420;
    const scale = targetW / (video.videoWidth || 420);
    captureCanvas.width = targetW;
    captureCanvas.height = Math.round((video.videoHeight || 315) * scale);

    const ctx = captureCanvas.getContext("2d");
    ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
    const dataUrl = captureCanvas.toDataURL("image/jpeg", 0.75);

    inFlight = true;
    try {
      const pred = await apiCall("/predict", "POST", {
        image: dataUrl,
        mode: "word",
        session_id: SESSION_ID,
      });
      setStatus(pred.message || "Listening...", false);

      if (pred.accepted && Array.isArray(pred.gloss_sequence) && pred.gloss_sequence.length > 0) {
        renderGlosses(pred.gloss_sequence);
        const tr = await apiCall("/translate", "POST", {
          gloss_sequence: pred.gloss_sequence,
          save_history: false,
          source: "extension",
        });
        currentSentence = tr.text || "";
        sentenceText.textContent = currentSentence || "—";
      }
    } catch (err) {
      setStatus(`Backend error: ${err.message}`, true);
    } finally {
      inFlight = false;
    }
  }

  async function stopTranslation() {
    enabled = false;
    toggleBtn.textContent = "Enable Translation";
    toggleBtn.classList.add("primary");
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    video.srcObject = null;
    setStatus("Translation disabled.", false);
  }

  async function startTranslation() {
    try {
      setStatus("Checking backend and camera...", false);
      await apiCall("/health", "GET");

      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();

      enabled = true;
      toggleBtn.textContent = "Disable Translation";
      toggleBtn.classList.remove("primary");
      setStatus("Active: show ISL signs to webcam.", false);
      pollTimer = setInterval(captureLoop, 300);
    } catch (err) {
      setStatus(`Cannot start: ${err.message}`, true);
      await stopTranslation();
    }
  }

  toggleBtn.addEventListener("click", async () => {
    if (enabled) {
      await stopTranslation();
    } else {
      await startTranslation();
    }
  });

  clearBtn.addEventListener("click", async () => {
    currentSentence = "";
    sentenceText.textContent = "—";
    renderGlosses([]);
    try {
      await apiCall("/predict/reset", "POST", { session_id: SESSION_ID });
    } catch {
      // ignore if backend offline
    }
  });

  speakBtn.addEventListener("click", async () => {
    if (!currentSentence) {
      setStatus("No sentence to speak yet.", true);
      return;
    }
    try {
      await apiCall("/translate", "POST", {
        gloss_sequence: Array.from(glossContainer.querySelectorAll(".sb-chip")).map((el) => el.textContent),
        save_history: true,
        source: "extension",
      });
      await apiCall("/speak", "POST", { text: currentSentence });
      setStatus("Speaking sentence...", false);
    } catch {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(currentSentence));
        setStatus("Speaking via browser speech...", false);
      } else {
        setStatus("Speech output failed.", true);
      }
    }
  });

  stopSpeechBtn.addEventListener("click", async () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    try {
      await apiCall("/speak/stop", "POST", {});
    } catch {
      // ignore
    }
    setStatus("Speech stopped.", false);
  });

  minBtn.addEventListener("click", () => {
    const collapsed = body.classList.toggle("is-minimized");
    minBtn.textContent = collapsed ? "+" : "_";
  });

  hideBtn.addEventListener("click", async () => {
    await stopTranslation();
    panel.classList.add("is-hidden");
  });

  // Draggable panel positioning
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  dragHandle.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    const rect = host.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    host.style.right = "auto";
    host.style.left = `${origLeft}px`;
    host.style.top = `${origTop}px`;
  });

  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    host.style.left = `${Math.max(0, Math.min(window.innerWidth - 100, origLeft + dx))}px`;
    host.style.top = `${Math.max(0, Math.min(window.innerHeight - 60, origTop + dy))}px`;
  });

  window.addEventListener("mouseup", () => {
    dragging = false;
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "SIGNBRIDGE_SHOW_PANEL") {
      panel.classList.remove("is-hidden");
      body.classList.remove("is-minimized");
      minBtn.textContent = "_";
      sendResponse({ ok: true });
    }
  });
})();
