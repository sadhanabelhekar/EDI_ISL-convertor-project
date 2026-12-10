(() => {
  if (window.__signbridgeContentScriptLoaded || document.getElementById("signbridge-extension-root")) {
    return;
  }
  window.__signbridgeContentScriptLoaded = true;

  const SESSION_ID = `chrome_extension_${crypto.randomUUID()}`;
  const host = document.createElement("div");
  host.id = "signbridge-extension-root";
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>
      :host {
        color-scheme: dark;
        font-family: "Poppins", "Noto Sans Devanagari", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #F5EFE6;
      }
      * {
        box-sizing: border-box;
      }
      .sb-panel {
        width: 376px;
        background: #0E1330;
        border: 1px solid #2B356B;
        border-radius: 14px;
        box-shadow: 0 20px 45px rgba(4, 7, 24, 0.68);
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
        background: #1B2A6B;
        border-bottom: 1px solid #2B356B;
        color: #F5EFE6;
        cursor: move;
        user-select: none;
      }
      .sb-tricolor {
        height: 3px;
        width: 100%;
        background: linear-gradient(
          90deg,
          #E8731A 0%,
          #E8731A 33.33%,
          #FFFFFF 33.33%,
          #FFFFFF 66.66%,
          #138808 66.66%,
          #138808 100%
        );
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
        width: 26px;
        height: 26px;
        border-radius: 7px;
        background: #FFF8EE;
        border: 1px solid #E5DED3;
        padding: 2px;
      }
      .sb-title {
        font-size: 13px;
        font-weight: 700;
        color: #FFFFFF;
      }
      .sb-title-hi {
        color: #FDBA74;
        font-weight: 600;
        margin-left: 3px;
      }
      .sb-header-actions {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .sb-icon-btn {
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: rgba(14, 19, 48, 0.55);
        color: #F5EFE6;
        border-radius: 6px;
        padding: 4px 7px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .sb-icon-btn:hover {
        border-color: #E8731A;
        background: #151B45;
      }
      .sb-body {
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: #0E1330;
      }
      .sb-body.is-minimized {
        display: none;
      }
      .sb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .sb-select {
        border: 1px solid #2B356B;
        border-radius: 8px;
        padding: 6px 8px;
        font-size: 11px;
        font-weight: 600;
        color: #F5EFE6;
        background: #151B45;
      }
      .sb-model-pill {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        color: #86EFAC;
        background: rgba(19, 136, 8, 0.2);
        border: 1px solid rgba(34, 197, 94, 0.42);
        border-radius: 8px;
        padding: 5px 9px;
      }
      .sb-model-pill.is-fallback {
        color: #FDE68A;
        background: rgba(232, 115, 26, 0.18);
        border-color: rgba(232, 115, 26, 0.5);
      }
      .sb-status {
        font-size: 11px;
        font-weight: 500;
        color: #CBD5E1;
      }
      .sb-status.is-error {
        color: #FECDD3;
      }
      .sb-video-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        border-radius: 10px;
        overflow: hidden;
        border: 1px solid #2B356B;
        background: #070A1E;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        transform: scaleX(-1);
      }
      .sb-conf-pill {
        position: absolute;
        bottom: 6px;
        right: 6px;
        background: rgba(14, 19, 48, 0.88);
        border: 1px solid #E8731A;
        color: #F5EFE6;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 5px;
        font-family: ui-monospace, SFMono-Regular, monospace;
      }
      .sb-box {
        border: 1px solid #2B356B;
        background: #151B45;
        border-radius: 10px;
        padding: 9px 11px;
      }
      .sb-prev-box {
        border: 1px solid rgba(34, 197, 94, 0.42);
        background: rgba(19, 136, 8, 0.16);
        border-radius: 10px;
        padding: 7px 10px;
        display: none;
      }
      .sb-prev-box.is-visible {
        display: block;
      }
      .sb-prev-text {
        font-size: 12px;
        font-weight: 600;
        color: #F5EFE6;
      }
      .sb-label {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #FDBA74;
        margin-bottom: 5px;
      }
      .sb-glosses {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 22px;
        font-size: 11px;
        color: #CBD5E1;
      }
      .sb-chip {
        background: #1C2456;
        border: 1px solid rgba(232, 115, 26, 0.55);
        color: #FDE68A;
        border-radius: 5px;
        padding: 2px 6px;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 11px;
        font-weight: 600;
      }
      .sb-sentence {
        font-size: 18px;
        font-weight: 700;
        color: #FFFFFF;
        line-height: 1.4;
        min-height: 26px;
      }
      .sb-actions {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr 1fr;
        gap: 6px;
      }
      .sb-btn {
        border: 1px solid #2B356B;
        background: #151B45;
        color: #F5EFE6;
        border-radius: 8px;
        padding: 7px 6px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .sb-btn:hover {
        border-color: #E8731A;
        background: #1C2456;
      }
      .sb-btn.primary {
        background: #1B2A6B;
        border-color: #4E67C8;
        color: #FFFFFF;
      }
      .sb-btn.primary:hover {
        background: #2C4199;
        border-color: #E8731A;
      }
      .sb-btn.danger {
        background: rgba(159, 18, 57, 0.32);
        border-color: rgba(244, 63, 94, 0.45);
        color: #FECDD3;
      }
      .sb-btn.danger:hover {
        background: rgba(159, 18, 57, 0.48);
      }
      .sb-btn:focus-visible,
      .sb-icon-btn:focus-visible,
      .sb-select:focus-visible {
        outline: 2px solid #E8731A;
        outline-offset: 2px;
      }
      .sb-hear-live {
        min-height: 38px;
        max-height: 96px;
        overflow-y: auto;
        font-size: 13px;
        line-height: 1.4;
        color: #F5EFE6;
        background: #0E1330;
        border: 1px solid #2B356B;
        border-radius: 8px;
        padding: 8px 10px;
        white-space: pre-wrap;
      }
      .sb-hear-live .interim {
        color: #94A3B8;
      }
      .sb-btn.listening {
        background: rgba(19, 136, 8, 0.28);
        border-color: #138808;
        color: #FFFFFF;
      }
      .sb-note {
        font-size: 10px;
        color: #CBD5E1;
        line-height: 1.4;
      }
    </style>

    <div id="panel" class="sb-panel">
      <div id="dragHandle" class="sb-header">
        <div class="sb-title-wrap">
          <span class="sb-badge" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 116 116" width="20" height="20">
              <defs>
                <path id="extArch" d="M0 84 V42 C0 24 18 16 28 0 C38 16 56 24 56 42 V84 Z"/>
                <clipPath id="extClip"><use href="#extArch" transform="translate(14 10)"/></clipPath>
              </defs>
              <use href="#extArch" transform="translate(14 10)" fill="#E8731A"/>
              <use href="#extArch" transform="translate(46 22)" fill="#1B2A6B"/>
              <g clip-path="url(#extClip)"><use href="#extArch" transform="translate(46 22)" fill="#138808"/></g>
              <circle cx="42" cy="58" r="4.5" fill="#FFFFFF"/>
            </svg>
          </span>
          <span class="sb-title">Samwaad <span class="sb-title-hi">संवाद</span></span>
        </div>
        <div class="sb-header-actions">
          <button id="captionSizeDecBtn" type="button" class="sb-icon-btn" aria-label="Decrease caption font size">A-</button>
          <button id="captionSizeIncBtn" type="button" class="sb-icon-btn" aria-label="Increase caption font size">A+</button>
          <button id="minBtn" type="button" class="sb-icon-btn" aria-label="Minimize panel">_</button>
          <button id="hideBtn" type="button" class="sb-icon-btn" aria-label="Hide panel">X</button>
        </div>
      </div>
      <div class="sb-tricolor" aria-hidden="true"></div>

      <div id="body" class="sb-body">
        <div class="sb-row">
          <button id="toggleBtn" type="button" class="sb-btn primary" style="flex: 1;">
            Start Translation
          </button>
          <select id="modeSelect" class="sb-select" aria-label="Recognition mode">
            <option value="word">Word+NLP</option>
            <option value="sentence">Sentence</option>
          </select>
          <select id="versionSelect" class="sb-select" aria-label="Model version">
            <option value="v2">v2</option>
            <option value="v1">v1</option>
          </select>
        </div>

        <div id="activeModelPill" class="sb-model-pill">Active Model: Auto (checking backend)</div>
        <div id="statusText" class="sb-status" role="status" aria-live="polite">
          Disabled. Click Start Translation to begin.
        </div>

        <div class="sb-video-wrap">
          <video id="camVideo" autoplay muted playsinline></video>
          <div id="confPill" class="sb-conf-pill">Conf: —</div>
        </div>

        <div class="sb-box">
          <div class="sb-label">Recognized Glosses</div>
          <div id="glossContainer" class="sb-glosses">Waiting for signs...</div>
        </div>

        <div class="sb-box">
          <div class="sb-label">English Sentence</div>
          <div id="sentenceText" class="sb-sentence" aria-live="polite">—</div>
        </div>

        <div id="prevBox" class="sb-prev-box">
          <div class="sb-label" style="color: #86EFAC;">Previous Sentence (Preserved)</div>
          <div id="prevSentenceText" class="sb-prev-text">—</div>
        </div>

        <div class="sb-actions">
          <button id="speakBtn" type="button" class="sb-btn primary">Speak</button>
          <button id="stopSpeechBtn" type="button" class="sb-btn">Stop</button>
          <button id="copyBtn" type="button" class="sb-btn">Copy</button>
          <button id="clearBtn" type="button" class="sb-btn danger">Clear</button>
        </div>

        <div class="sb-box">
          <div class="sb-label">Conversation mode: hear the other person</div>
          <div class="sb-row" style="margin-bottom: 6px;">
            <button id="hearBtn" type="button" class="sb-btn" style="flex: 1;">Start Captions</button>
            <select id="hearLang" class="sb-select" aria-label="Caption language">
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">Hindi</option>
              <option value="mr-IN">Marathi</option>
              <option value="en-US">English (US)</option>
            </select>
          </div>
          <div id="hearLive" class="sb-hear-live" aria-live="polite">Captions are off.</div>
          <div class="sb-note" style="margin-top: 4px;">
            Captions use your microphone, so they hear anyone speaking near this computer
            or through its speakers. In a Meet or Zoom call, also turn on the meeting's own captions.
          </div>
        </div>

        <div class="sb-note">
          Sign recognition uses your local webcam via the local Samwaad Flask API.
          Stops automatically when hidden or switching tabs. Independent student prototype:
          always confirm important messages.
        </div>
      </div>
    </div>
  `;

  const captionSizeDecBtn = shadow.getElementById("captionSizeDecBtn");
  const captionSizeIncBtn = shadow.getElementById("captionSizeIncBtn");
  let captionSizePx = 18;
  const applyCaptionSize = (nextPx) => {
    captionSizePx = Math.max(14, Math.min(24, nextPx));
    const elSentence = shadow.getElementById("sentenceText");
    const elHear = shadow.getElementById("hearLive");
    if (elSentence) elSentence.style.fontSize = `${captionSizePx}px`;
    if (elHear) elHear.style.fontSize = `${Math.max(12, captionSizePx - 4)}px`;
  };
  captionSizeDecBtn?.addEventListener("click", () => applyCaptionSize(captionSizePx - 2));
  captionSizeIncBtn?.addEventListener("click", () => applyCaptionSize(captionSizePx + 2));

  const panel = shadow.getElementById("panel");
  const dragHandle = shadow.getElementById("dragHandle");
  const body = shadow.getElementById("body");
  const minBtn = shadow.getElementById("minBtn");
  const hideBtn = shadow.getElementById("hideBtn");
  const toggleBtn = shadow.getElementById("toggleBtn");
  const modeSelect = shadow.getElementById("modeSelect");
  const versionSelect = shadow.getElementById("versionSelect");
  const activeModelPill = shadow.getElementById("activeModelPill");
  const statusText = shadow.getElementById("statusText");
  const video = shadow.getElementById("camVideo");
  const confPill = shadow.getElementById("confPill");
  const glossContainer = shadow.getElementById("glossContainer");
  const sentenceText = shadow.getElementById("sentenceText");
  const prevBox = shadow.getElementById("prevBox");
  const prevSentenceText = shadow.getElementById("prevSentenceText");
  const speakBtn = shadow.getElementById("speakBtn");
  const stopSpeechBtn = shadow.getElementById("stopSpeechBtn");
  const copyBtn = shadow.getElementById("copyBtn");
  const clearBtn = shadow.getElementById("clearBtn");
  const hearBtn = shadow.getElementById("hearBtn");
  const hearLang = shadow.getElementById("hearLang");
  const hearLive = shadow.getElementById("hearLive");

  let enabled = false;
  let stream = null;
  let pollTimer = null;
  let inFlight = false;
  let currentSentence = "";
  let cachedHealth = null;
  let lastGlossKey = "";
  let lastSentenceKey = "";
  let consecutiveErrors = 0;
  const captureCanvas = document.createElement("canvas");

  function isExtensionContextValid() {
    return typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);
  }

  async function apiCall(path, method = "GET", reqBody = null) {
    if (!isExtensionContextValid()) {
      throw new Error("Extension reloaded or disconnected. Refresh the tab to reconnect.");
    }
    const resp = await chrome.runtime.sendMessage({
      type: "SIGNBRIDGE_API",
      path,
      method,
      body: reqBody,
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

  function resolveEffectiveVersion(healthData) {
    const mode = modeSelect.value;
    const requested = versionSelect.value;
    const models = healthData?.models || {};
    const v2Ready = mode === "word" ? Boolean(models.word_v2?.loaded) : Boolean(models.sentence_v2?.loaded);
    const v1Ready = mode === "word" ? Boolean(models.word_rf?.loaded) : Boolean(models.sentence_lstm?.loaded);

    if (requested === "v2" && !v2Ready && v1Ready) {
      versionSelect.value = "v1";
      activeModelPill.textContent = "Active Model: v1 Baseline (v2 unavailable)";
      activeModelPill.classList.add("is-fallback");
      return "v1";
    }

    const active = requested === "v2" && v2Ready ? "v2" : "v1";
    activeModelPill.textContent =
      active === "v2" ? "Active Model: v2 Normalized" : "Active Model: v1 Baseline";
    activeModelPill.classList.remove("is-fallback");
    return active;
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

  function clearSpeech() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function stopTranslation(customMessage = "Translation stopped.") {
    enabled = false;
    inFlight = false;
    consecutiveErrors = 0;
    toggleBtn.textContent = "Start Translation";
    toggleBtn.classList.add("primary");
    toggleBtn.classList.remove("danger");

    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    video.srcObject = null;
    confPill.textContent = "Conf: —";
    clearSpeech();
    setStatus(customMessage, false);
  }

  async function captureLoop() {
    if (!enabled || inFlight) return;
    if (!isExtensionContextValid()) {
      await stopTranslation("Extension disconnected. Reload tab to resume.");
      return;
    }
    if (document.hidden) {
      await stopTranslation("Paused & released camera on tab switch.");
      return;
    }
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    let dataUrl;
    try {
      const targetW = 420;
      const scale = targetW / video.videoWidth;
      captureCanvas.width = targetW;
      captureCanvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = captureCanvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
      dataUrl = captureCanvas.toDataURL("image/jpeg", 0.75);
    } catch {
      return;
    }

    inFlight = true;
    try {
      const mode = modeSelect.value;
      const effectiveVersion = cachedHealth ? resolveEffectiveVersion(cachedHealth) : versionSelect.value;
      let pred;
      try {
        pred = await apiCall("/predict", "POST", {
          image: dataUrl,
          mode,
          model_version: effectiveVersion,
          session_id: SESSION_ID,
        });
      } catch (err) {
        if (effectiveVersion === "v2" && /not loaded|not found|unavailable/i.test(err.message || "")) {
          versionSelect.value = "v1";
          activeModelPill.textContent = "Active Model: v1 Baseline (v2 fallback)";
          activeModelPill.classList.add("is-fallback");
          pred = await apiCall("/predict", "POST", {
            image: dataUrl,
            mode,
            model_version: "v1",
            session_id: SESSION_ID,
          });
        } else {
          throw err;
        }
      }

      consecutiveErrors = 0;

      const activeUsed = pred.model_version || versionSelect.value;
      if (activeUsed === "v2") {
        activeModelPill.textContent = "Active Model: v2 Normalized";
        activeModelPill.classList.remove("is-fallback");
      } else if (!activeModelPill.classList.contains("is-fallback")) {
        activeModelPill.textContent = "Active Model: v1 Baseline";
      }

      setStatus(pred.message || "Listening...", false);
      confPill.textContent = pred.confidence > 0 ? `Conf: ${Math.round(pred.confidence * 100)}%` : "Conf: —";

      if (mode === "word") {
        if (
          pred.sentence_boundary &&
          Array.isArray(pred.completed_gloss_sequence) &&
          pred.completed_gloss_sequence.length > 0
        ) {
          let preservedText = currentSentence;
          if (!preservedText) {
            try {
              const prevTr = await apiCall("/translate", "POST", {
                gloss_sequence: pred.completed_gloss_sequence,
                save_history: false,
                source: "extension",
              });
              preservedText = prevTr.text || pred.completed_gloss_sequence.join(" ");
            } catch {
              preservedText = pred.completed_gloss_sequence.join(" ");
            }
          }
          prevSentenceText.textContent = preservedText;
          prevBox.classList.add("is-visible");

          lastGlossKey = "";
          currentSentence = "";
          sentenceText.textContent = "—";
          renderGlosses(pred.gloss_sequence || []);
        }

        if (Array.isArray(pred.gloss_sequence)) {
          const nextKey = pred.gloss_sequence.join("|");
          if (nextKey !== lastGlossKey) {
            lastGlossKey = nextKey;
            renderGlosses(pred.gloss_sequence);
            if (pred.gloss_sequence.length > 0) {
              const tr = await apiCall("/translate", "POST", {
                gloss_sequence: pred.gloss_sequence,
                save_history: false,
                source: "extension",
              });
              currentSentence = tr.text || "";
              sentenceText.textContent = currentSentence || "—";
            } else if (!pred.sentence_boundary) {
              currentSentence = "";
              sentenceText.textContent = "—";
            }
          }
        }
      } else if (mode === "sentence" && pred.accepted && pred.direct_sentence) {
        const s = pred.direct_sentence;
        const formatted =
          s.charAt(0).toUpperCase() + s.slice(1) + (s.endsWith(".") || s.endsWith("?") ? "" : ".");
        if (formatted !== lastSentenceKey) {
          lastSentenceKey = formatted;
          currentSentence = formatted;
          sentenceText.textContent = currentSentence;
        }
      }
    } catch (err) {
      consecutiveErrors += 1;
      setStatus(`Backend error: ${err.message}`, true);
      if (/reloaded|disconnected/i.test(err.message || "") || consecutiveErrors >= 4) {
        await stopTranslation(`Stopped after backend error: ${err.message}`);
      }
    } finally {
      inFlight = false;
    }
  }

  async function startTranslation() {
    if (enabled) return;
    try {
      setStatus("Checking backend and camera...", false);
      cachedHealth = await apiCall("/health", "GET");
      resolveEffectiveVersion(cachedHealth);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Webcam API is unavailable in this page context.");
      }

      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      video.srcObject = stream;
      await video.play();

      enabled = true;
      consecutiveErrors = 0;
      toggleBtn.textContent = "Stop Translation";
      toggleBtn.classList.remove("primary");
      toggleBtn.classList.add("danger");
      setStatus("Active: show ISL signs to webcam.", false);
      pollTimer = setInterval(captureLoop, modeSelect.value === "sentence" ? 160 : 280);
    } catch (err) {
      await stopTranslation(`Cannot start: ${err.message}`);
      setStatus(`Cannot start: ${err.message}`, true);
    }
  }

  toggleBtn.addEventListener("click", async () => {
    if (enabled) {
      await stopTranslation("Translation stopped.");
    } else {
      await startTranslation();
    }
  });

  modeSelect.addEventListener("change", async () => {
    currentSentence = "";
    lastGlossKey = "";
    lastSentenceKey = "";
    sentenceText.textContent = "—";
    prevBox.classList.remove("is-visible");
    renderGlosses([]);
    if (cachedHealth) {
      resolveEffectiveVersion(cachedHealth);
    }
    try {
      await apiCall("/predict/reset", "POST", { session_id: SESSION_ID });
    } catch {
      // ignore if backend offline
    }
    if (enabled && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = setInterval(captureLoop, modeSelect.value === "sentence" ? 160 : 280);
    }
  });

  versionSelect.addEventListener("change", () => {
    if (cachedHealth) {
      resolveEffectiveVersion(cachedHealth);
    } else {
      activeModelPill.textContent =
        versionSelect.value === "v2" ? "Active Model: v2 Normalized" : "Active Model: v1 Baseline";
      activeModelPill.classList.remove("is-fallback");
    }
  });

  clearBtn.addEventListener("click", async () => {
    currentSentence = "";
    lastGlossKey = "";
    lastSentenceKey = "";
    sentenceText.textContent = "—";
    prevSentenceText.textContent = "—";
    prevBox.classList.remove("is-visible");
    renderGlosses([]);
    try {
      await apiCall("/predict/reset", "POST", { session_id: SESSION_ID });
    } catch {
      // ignore if backend offline
    }
  });

  copyBtn.addEventListener("click", async () => {
    if (!currentSentence) {
      setStatus("Nothing to copy yet.", true);
      return;
    }
    try {
      await navigator.clipboard.writeText(currentSentence);
      setStatus("Copied sentence to clipboard.", false);
    } catch {
      setStatus("Clipboard permission blocked.", true);
    }
  });

  speakBtn.addEventListener("click", async () => {
    if (!currentSentence) {
      setStatus("No sentence to speak yet.", true);
      return;
    }
    try {
      const glosses = Array.from(glossContainer.querySelectorAll(".sb-chip")).map((el) => el.textContent);
      await apiCall("/translate", "POST", {
        gloss_sequence: glosses.length ? glosses : currentSentence.split(" "),
        save_history: true,
        source: "extension",
      });
    } catch {
      // History is best effort; speaking must not depend on it.
    }

    // Browser speech first: works on every OS and needs no server-side audio device.
    if ("speechSynthesis" in window) {
      clearSpeech();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(currentSentence));
      setStatus("Speaking via browser speech...", false);
      return;
    }
    try {
      await apiCall("/speak", "POST", { text: currentSentence });
      setStatus("Speaking sentence...", false);
    } catch {
      setStatus("Speech output failed.", true);
    }
  });

  // ---- Conversation mode: speech -> live captions (Web Speech API) ----
  const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognizer = null;
  let hearing = false;
  let finalCaptions = [];

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderCaptions(interim = "") {
    const finals = escapeHtml(finalCaptions.slice(-6).join("\n"));
    const live = interim ? `<span class="interim">${escapeHtml(interim)}</span>` : "";
    hearLive.innerHTML = (finals + (finals && live ? "\n" : "") + live) || "Listening...";
    hearLive.scrollTop = hearLive.scrollHeight;
  }

  function stopHearing(message = "Captions are off.") {
    hearing = false;
    if (recognizer) {
      try {
        recognizer.onend = null;
        recognizer.stop();
      } catch {
        // already stopped
      }
      recognizer = null;
    }
    hearBtn.textContent = "Start Captions";
    hearBtn.classList.remove("listening");
    hearLive.textContent = message;
  }

  function startHearing() {
    if (!SpeechRecognitionCtor) {
      hearLive.textContent = "This browser does not support speech recognition. Use Chrome or Edge.";
      return;
    }
    finalCaptions = [];
    recognizer = new SpeechRecognitionCtor();
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.lang = hearLang.value;

    recognizer.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const text = event.results[i][0].transcript.trim();
        if (event.results[i].isFinal) {
          if (text) finalCaptions.push(text);
        } else {
          interim += `${text} `;
        }
      }
      renderCaptions(interim.trim());
    };
    recognizer.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        stopHearing("Microphone permission was denied. Allow it in the browser's site settings.");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        hearLive.textContent = `Caption error: ${event.error}`;
      }
    };
    // Chrome ends continuous recognition after silence; restart while the user wants captions.
    recognizer.onend = () => {
      if (hearing && recognizer) {
        try {
          recognizer.start();
        } catch {
          // start() throws if already running
        }
      }
    };

    try {
      recognizer.start();
      hearing = true;
      hearBtn.textContent = "Stop Captions";
      hearBtn.classList.add("listening");
      renderCaptions();
    } catch (err) {
      stopHearing(`Could not start captions: ${err?.message || err}`);
    }
  }

  hearBtn.addEventListener("click", () => {
    if (hearing) {
      stopHearing();
    } else {
      startHearing();
    }
  });

  hearLang.addEventListener("change", () => {
    if (hearing) {
      stopHearing();
      startHearing();
    }
  });

  stopSpeechBtn.addEventListener("click", async () => {
    clearSpeech();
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
    await stopTranslation("Panel hidden & camera released.");
    panel.classList.add("is-hidden");
  });

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  const onMouseMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    host.style.left = `${Math.max(0, Math.min(window.innerWidth - 100, origLeft + dx))}px`;
    host.style.top = `${Math.max(0, Math.min(window.innerHeight - 60, origTop + dy))}px`;
  };

  const onMouseUp = () => {
    dragging = false;
  };

  dragHandle.addEventListener("mousedown", (e) => {
    if (e.target.closest("button, select")) return;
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

  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && enabled) {
      stopTranslation("Paused & released camera when switching tabs.");
    }
  });

  hideBtn.addEventListener("click", () => stopHearing());

  const cleanupOnUnload = () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    clearSpeech();
    stopHearing();
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
  };

  window.addEventListener("pagehide", cleanupOnUnload);
  window.addEventListener("beforeunload", cleanupOnUnload);

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    (async () => {
      if (message?.type === "SIGNBRIDGE_PING") {
        sendResponse({ ok: true });
        return;
      }
      if (message?.type === "SIGNBRIDGE_GET_STATE") {
        sendResponse({
          ok: true,
          enabled,
          mode: modeSelect.value,
          activeVersion: versionSelect.value,
          currentSentence,
        });
        return;
      }
      if (message?.type === "SIGNBRIDGE_SHOW_PANEL") {
        panel.classList.remove("is-hidden");
        body.classList.remove("is-minimized");
        minBtn.textContent = "_";
        sendResponse({
          ok: true,
          enabled,
          mode: modeSelect.value,
          activeVersion: versionSelect.value,
        });
        return;
      }
      if (message?.type === "SIGNBRIDGE_START") {
        panel.classList.remove("is-hidden");
        body.classList.remove("is-minimized");
        minBtn.textContent = "_";
        await startTranslation();
        sendResponse({
          ok: enabled,
          enabled,
          mode: modeSelect.value,
          activeVersion: versionSelect.value,
          error: enabled ? null : statusText.textContent,
        });
        return;
      }
      if (message?.type === "SIGNBRIDGE_STOP") {
        await stopTranslation("Stopped from extension popup.");
        sendResponse({
          ok: true,
          enabled: false,
          mode: modeSelect.value,
          activeVersion: versionSelect.value,
        });
        return;
      }
      sendResponse({ ok: false, error: "Unsupported content message." });
    })();
    return true;
  });
})();
