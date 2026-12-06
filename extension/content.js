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
        font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #F8FAFC;
      }
      * {
        box-sizing: border-box;
      }
      .sb-panel {
        width: 364px;
        background: #1D2A3D;
        border: 1px solid #2E415E;
        border-radius: 14px;
        box-shadow: 0 20px 45px rgba(2, 6, 23, 0.55);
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
        background: #141F31;
        border-bottom: 1px solid #2E415E;
        color: #F8FAFC;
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
        width: 24px;
        height: 24px;
        border-radius: 7px;
        background: #6366F1;
        color: #F8FAFC;
        font-size: 11px;
        font-weight: 700;
      }
      .sb-title {
        font-size: 13px;
        font-weight: 700;
        color: #F8FAFC;
      }
      .sb-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .sb-icon-btn {
        border: 1px solid #2E415E;
        background: #1D2A3D;
        color: #CBD5E1;
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .sb-icon-btn:hover {
        background: #263750;
        color: #F8FAFC;
      }
      .sb-body {
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: #1D2A3D;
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
        border: 1px solid #2E415E;
        border-radius: 8px;
        padding: 6px 8px;
        font-size: 11px;
        font-weight: 600;
        color: #F8FAFC;
        background: #142033;
      }
      .sb-model-pill {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        color: #5EEAD4;
        background: rgba(20, 184, 166, 0.14);
        border: 1px solid rgba(20, 184, 166, 0.38);
        border-radius: 8px;
        padding: 5px 9px;
      }
      .sb-model-pill.is-fallback {
        color: #FDE68A;
        background: rgba(245, 158, 11, 0.14);
        border-color: rgba(245, 158, 11, 0.38);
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
        border: 1px solid #2E415E;
        background: #101827;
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
        background: rgba(16, 24, 39, 0.85);
        border: 1px solid #2E415E;
        color: #F8FAFC;
        font-size: 10px;
        font-weight: 600;
        padding: 2px 7px;
        border-radius: 5px;
        font-family: ui-monospace, SFMono-Regular, monospace;
      }
      .sb-box {
        border: 1px solid #2B3B54;
        background: #142033;
        border-radius: 10px;
        padding: 8px 10px;
      }
      .sb-prev-box {
        border: 1px solid rgba(20, 184, 166, 0.35);
        background: #122634;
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
        color: #F8FAFC;
      }
      .sb-label {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #94A3B8;
        margin-bottom: 4px;
      }
      .sb-glosses {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 22px;
        font-size: 11px;
        color: #94A3B8;
      }
      .sb-chip {
        background: #1D2A3D;
        border: 1px solid rgba(20, 184, 166, 0.4);
        color: #5EEAD4;
        border-radius: 5px;
        padding: 2px 6px;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 11px;
        font-weight: 600;
      }
      .sb-sentence {
        font-size: 16px;
        font-weight: 600;
        color: #F8FAFC;
        line-height: 1.35;
        min-height: 24px;
      }
      .sb-actions {
        display: grid;
        grid-template-columns: 1fr 1fr 1fr 1fr;
        gap: 6px;
      }
      .sb-btn {
        border: 1px solid #2E415E;
        background: #142033;
        color: #F8FAFC;
        border-radius: 8px;
        padding: 7px 6px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .sb-btn:hover {
        background: #22324B;
      }
      .sb-btn.primary {
        background: #6366F1;
        border-color: #6366F1;
        color: #F8FAFC;
      }
      .sb-btn.primary:hover {
        background: #4F46E5;
      }
      .sb-btn.danger {
        background: rgba(244, 63, 94, 0.16);
        border-color: rgba(244, 63, 94, 0.45);
        color: #FECDD3;
      }
      .sb-btn.danger:hover {
        background: rgba(244, 63, 94, 0.25);
      }
      .sb-btn:focus-visible,
      .sb-icon-btn:focus-visible,
      .sb-select:focus-visible {
        outline: 2px solid #14B8A6;
        outline-offset: 2px;
      }
      .sb-hear-live {
        min-height: 38px;
        max-height: 96px;
        overflow-y: auto;
        font-size: 13px;
        line-height: 1.4;
        color: #F8FAFC;
        background: #142033;
        border: 1px solid #2E415E;
        border-radius: 8px;
        padding: 8px 10px;
        white-space: pre-wrap;
      }
      .sb-hear-live .interim {
        color: #94A3B8;
      }
      .sb-btn.listening {
        background: #0F766E;
        border-color: #14B8A6;
        color: #F8FAFC;
      }
      .sb-note {
        font-size: 10px;
        color: #94A3B8;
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
          <div class="sb-label" style="color: #5EEAD4;">Previous Sentence (Preserved)</div>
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
          Sign recognition uses your local webcam via the SignBridge Flask API.
          Stops automatically when hidden or switching tabs. Recognition is a research prototype:
          always confirm important messages.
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
