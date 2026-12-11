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
      .sb-status-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
      }
      .sb-stat {
        border: 1px solid #2B356B;
        background: #151B45;
        border-radius: 8px;
        padding: 5px 8px;
      }
      .sb-stat-label {
        font-size: 9px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #94A3B8;
      }
      .sb-stat-val {
        font-size: 11px;
        font-weight: 600;
        color: #F5EFE6;
        margin-top: 1px;
      }
      .sb-stat-val.is-active {
        color: #86EFAC;
      }
      .sb-stat-val.is-speaking {
        color: #FDBA74;
      }
      .sb-stat-val.is-error {
        color: #FECDD3;
      }
      .sb-audio-box {
        border: 1px solid #2B356B;
        background: #151B45;
        border-radius: 10px;
        padding: 8px 10px;
      }
      .sb-spoken-text {
        font-size: 12px;
        font-weight: 600;
        color: #E2E8F0;
        line-height: 1.4;
        min-height: 18px;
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
            Start Speaking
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
        <div class="sb-status-grid" aria-label="Live translation and audio status">
          <div class="sb-stat">
            <div class="sb-stat-label">Camera</div>
            <div id="camStatusVal" class="sb-stat-val">Off</div>
          </div>
          <div class="sb-stat">
            <div class="sb-stat-label">Continuous Mode</div>
            <div id="transStatusVal" class="sb-stat-val">Stopped</div>
          </div>
          <div class="sb-stat">
            <div class="sb-stat-label">Audio Output</div>
            <div id="audioStatusVal" class="sb-stat-val">Laptop Speaker</div>
          </div>
          <div class="sb-stat">
            <div class="sb-stat-label">TTS Playback</div>
            <div id="ttsStatusVal" class="sb-stat-val">Idle</div>
          </div>
        </div>
        <div id="statusText" class="sb-status" role="status" aria-live="polite">
          Ready. Click Start Speaking to begin continuous sign-to-speech.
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
          <div class="sb-label">Current Recognized Sentence</div>
          <div id="sentenceText" class="sb-sentence" aria-live="polite">—</div>
        </div>

        <div class="sb-box">
          <div class="sb-label">Last Spoken Sentence</div>
          <div id="lastSpokenText" class="sb-spoken-text" aria-live="polite">—</div>
        </div>

        <div id="prevBox" class="sb-prev-box">
          <div class="sb-label" style="color: #86EFAC;">Previous Sentence (Preserved)</div>
          <div id="prevSentenceText" class="sb-prev-text">—</div>
        </div>

        <div class="sb-audio-box">
          <div class="sb-row" style="margin-bottom: 5px;">
            <span class="sb-label" style="margin-bottom: 0;">Audio Output</span>
            <div style="display: flex; align-items: center; gap: 4px; flex: 1; justify-content: flex-end;">
              <select id="audioOutputSelect" class="sb-select" aria-label="Audio output device" style="max-width: 195px;">
                <option value="laptop_speaker">Laptop Speaker (Default)</option>
                <option value="vb_cable_auto">VB-CABLE (Checking...)</option>
              </select>
              <button id="refreshAudioBtn" type="button" class="sb-icon-btn" title="Refresh audio devices" aria-label="Refresh audio devices">↻</button>
            </div>
          </div>
          <div id="audioOutputNote" class="sb-note">
            Playing TTS through your default Laptop Speaker. Keep Meet speakers on your headphones/laptop.
          </div>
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
          Stays active across tab switches until you click Stop Speaking or close this meeting tab.
          Independent student prototype: always confirm important messages.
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
  const lastSpokenText = shadow.getElementById("lastSpokenText");
  const prevBox = shadow.getElementById("prevBox");
  const prevSentenceText = shadow.getElementById("prevSentenceText");
  const camStatusVal = shadow.getElementById("camStatusVal");
  const transStatusVal = shadow.getElementById("transStatusVal");
  const audioStatusVal = shadow.getElementById("audioStatusVal");
  const ttsStatusVal = shadow.getElementById("ttsStatusVal");
  const audioOutputSelect = shadow.getElementById("audioOutputSelect");
  const refreshAudioBtn = shadow.getElementById("refreshAudioBtn");
  const audioOutputNote = shadow.getElementById("audioOutputNote");
  const speakBtn = shadow.getElementById("speakBtn");
  const stopSpeechBtn = shadow.getElementById("stopSpeechBtn");
  const copyBtn = shadow.getElementById("copyBtn");
  const clearBtn = shadow.getElementById("clearBtn");
  const hearBtn = shadow.getElementById("hearBtn");
  const hearLang = shadow.getElementById("hearLang");
  const hearLive = shadow.getElementById("hearLive");

  let enabled = false;
  let starting = false;
  let sessionEpoch = 0;
  let stream = null;
  let pollTimer = null;
  let inFlight = false;
  let currentSentence = "";
  let cachedHealth = null;
  let lastGlossKey = "";
  let lastSentenceKey = "";
  let lastBoundarySignature = "";
  let consecutiveErrors = 0;
  const captureCanvas = document.createElement("canvas");

  // Sequential TTS queue state (Laptop Speaker + VB-CABLE setSinkId routing)
  const speechQueue = [];
  let isSpeaking = false;
  let currentlySpeaking = "";
  let lastSpokenSentence = "";
  let speechEpoch = 0;
  let speechWatchdog = null;
  const ttsAudio = typeof Audio !== "undefined" ? new Audio() : null;
  if (ttsAudio) {
    ttsAudio.preload = "auto";
  }
  let detectedAudioOutputs = [];
  let vbCableDevice = null;
  let setSinkIdSupported = Boolean(ttsAudio && typeof ttsAudio.setSinkId === "function");

  function isExtensionContextValid() {
    return typeof chrome !== "undefined" && Boolean(chrome.runtime?.id);
  }

  async function apiCall(path, method = "GET", reqBody = null, responseType = "json") {
    if (!isExtensionContextValid()) {
      throw new Error("Extension reloaded or disconnected. Refresh the tab to reconnect.");
    }
    const resp = await chrome.runtime.sendMessage({
      type: "SIGNBRIDGE_API",
      path,
      method,
      body: reqBody,
      responseType,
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

  function resolveSelectedAudioTarget() {
    const selected = audioOutputSelect?.value || "laptop_speaker";
    if (selected === "laptop_speaker") {
      return { mode: "laptop_speaker", sinkId: null, label: "Laptop Speaker", available: true };
    }
    if (selected === "vb_cable_auto") {
      if (vbCableDevice && setSinkIdSupported) {
        return {
          mode: "vb_cable",
          sinkId: vbCableDevice.deviceId,
          label: vbCableDevice.label || "CABLE Input (VB-CABLE)",
          available: true,
        };
      }
      return {
        mode: "vb_cable_unavailable",
        sinkId: null,
        label: "VB-CABLE Unavailable",
        available: false,
      };
    }
    if (selected.startsWith("sink:")) {
      const sinkId = selected.slice(5);
      const dev = detectedAudioOutputs.find((d) => d.deviceId === sinkId);
      if (dev && setSinkIdSupported) {
        return {
          mode: "custom_sink",
          sinkId: dev.deviceId,
          label: dev.label || "Selected Speaker",
          available: true,
        };
      }
      return { mode: "custom_sink_unavailable", sinkId: null, label: "Device Unavailable", available: false };
    }
    return { mode: "laptop_speaker", sinkId: null, label: "Laptop Speaker", available: true };
  }

  function updateAudioOutputUI() {
    const target = resolveSelectedAudioTarget();
    if (audioStatusVal) {
      audioStatusVal.textContent = target.available ? target.label : "Fallback: Laptop";
      audioStatusVal.classList.toggle("is-active", target.available && target.mode !== "laptop_speaker");
      audioStatusVal.classList.toggle("is-error", !target.available);
    }
    if (audioOutputNote) {
      if (target.mode === "vb_cable" || target.mode === "custom_sink") {
        audioOutputNote.textContent =
          `Routing TTS audio to ${target.label}. In Google Meet, set Microphone to CABLE Output and keep Speakers on your headphones/laptop.`;
      } else if (!target.available) {
        audioOutputNote.textContent = !setSinkIdSupported
          ? "This browser does not support audio output device routing (setSinkId). Falling back to Laptop Speaker."
          : "VB-CABLE (CABLE Input) not detected. Allow Meet mic permission or install VB-CABLE, then click ↻. Falling back to Laptop Speaker.";
      } else {
        audioOutputNote.textContent =
          "Playing TTS through your default Laptop Speaker. In Google Meet, keep Speakers on your headphones/laptop.";
      }
    }
  }

  async function refreshAudioOutputDevices() {
    if (!audioOutputSelect) return;
    const prevValue = audioOutputSelect.value || "laptop_speaker";
    detectedAudioOutputs = [];
    vbCableDevice = null;

    if (navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        detectedAudioOutputs = devices.filter((d) => d.kind === "audiooutput" && d.deviceId);
        vbCableDevice =
          detectedAudioOutputs.find((d) => /cable input|vb-audio/i.test(d.label || "")) || null;
      } catch {
        detectedAudioOutputs = [];
        vbCableDevice = null;
      }
    }

    audioOutputSelect.innerHTML = "";

    const laptopOpt = document.createElement("option");
    laptopOpt.value = "laptop_speaker";
    laptopOpt.textContent = "Laptop Speaker (Default)";
    audioOutputSelect.appendChild(laptopOpt);

    const vbOpt = document.createElement("option");
    vbOpt.value = "vb_cable_auto";
    vbOpt.textContent = vbCableDevice
      ? `VB-CABLE: ${vbCableDevice.label}`
      : "VB-CABLE (CABLE Input not detected)";
    audioOutputSelect.appendChild(vbOpt);

    for (const dev of detectedAudioOutputs) {
      if (!dev.label || dev.deviceId === "default" || dev.deviceId === "communications") continue;
      if (vbCableDevice && dev.deviceId === vbCableDevice.deviceId) continue;
      const opt = document.createElement("option");
      opt.value = `sink:${dev.deviceId}`;
      opt.textContent = dev.label;
      audioOutputSelect.appendChild(opt);
    }

    const hasPrev = Array.from(audioOutputSelect.options).some((o) => o.value === prevValue);
    audioOutputSelect.value = hasPrev ? prevValue : "laptop_speaker";
    updateAudioOutputUI();
  }

  function updatePanelIndicators({ cam, trans, tts } = {}) {
    if (cam !== undefined && camStatusVal) {
      camStatusVal.textContent = cam;
      camStatusVal.classList.toggle("is-active", cam === "Active");
      camStatusVal.classList.toggle("is-error", cam === "Error");
    }
    if (trans !== undefined && transStatusVal) {
      transStatusVal.textContent = trans;
      transStatusVal.classList.toggle("is-active", trans === "Active");
      transStatusVal.classList.toggle("is-error", trans === "Error");
    }
    if (tts !== undefined && ttsStatusVal) {
      ttsStatusVal.textContent = tts;
      ttsStatusVal.classList.toggle("is-speaking", tts.startsWith("Speaking") || tts.startsWith("Queued"));
      ttsStatusVal.classList.toggle("is-error", tts.startsWith("Error"));
    }
    updateAudioOutputUI();
  }

  function normalizeSpeechText(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function clearSpeech(statusLabel = "Idle") {
    speechEpoch += 1;
    speechQueue.length = 0;
    if (speechWatchdog) {
      clearTimeout(speechWatchdog);
      speechWatchdog = null;
    }
    isSpeaking = false;
    currentlySpeaking = "";
    if (ttsAudio) {
      try {
        ttsAudio.onended = null;
        ttsAudio.onerror = null;
        ttsAudio.pause();
        ttsAudio.removeAttribute("src");
        ttsAudio.load();
      } catch {
        // ignore audio reset failures
      }
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis cancel failures
      }
    }
    updatePanelIndicators({ tts: statusLabel });
  }

  async function speakViaBrowserOrBackendFallback(nextText, myEpoch, finishUtterance) {
    if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
      try {
        const utterance = new SpeechSynthesisUtterance(nextText);
        utterance.onend = () => finishUtterance(false);
        utterance.onerror = (event) => {
          const errCode = event?.error || "";
          if (errCode === "canceled" || errCode === "interrupted") {
            return;
          }
          setStatus("Browser speech error; continuing queue.", true);
          finishUtterance(true);
        };
        const maxWaitMs = Math.max(4500, nextText.length * 140);
        speechWatchdog = setTimeout(() => finishUtterance(false), maxWaitMs);
        window.speechSynthesis.speak(utterance);
        return;
      } catch {
        // Fall through to backend TTS if browser speech throws
      }
    }

    try {
      await apiCall("/speak", "POST", { text: nextText });
      if (myEpoch !== speechEpoch) return;
      finishUtterance(false);
    } catch {
      if (myEpoch !== speechEpoch) return;
      setStatus("Speech output failed.", true);
      finishUtterance(true);
    }
  }

  async function processSpeechQueue() {
    if (isSpeaking || speechQueue.length === 0) {
      if (!isSpeaking) {
        updatePanelIndicators({ tts: "Idle" });
      }
      return;
    }

    const nextText = speechQueue.shift();
    if (!nextText) {
      processSpeechQueue();
      return;
    }

    isSpeaking = true;
    currentlySpeaking = nextText;
    lastSpokenSentence = nextText;
    if (lastSpokenText) {
      lastSpokenText.textContent = nextText;
    }

    const myEpoch = speechEpoch;
    const queuedSuffix = speechQueue.length > 0 ? ` (${speechQueue.length} queued)` : "";
    updatePanelIndicators({ tts: `Speaking...${queuedSuffix}` });

    const finishUtterance = (hadError = false) => {
      if (myEpoch !== speechEpoch) return;
      if (speechWatchdog) {
        clearTimeout(speechWatchdog);
        speechWatchdog = null;
      }
      isSpeaking = false;
      currentlySpeaking = "";
      if (speechQueue.length > 0) {
        processSpeechQueue();
      } else {
        updatePanelIndicators({ tts: hadError ? "Error (Idle)" : "Idle" });
      }
    };

    const audioTarget = resolveSelectedAudioTarget();
    if (audioTarget.available && audioTarget.sinkId && ttsAudio && setSinkIdSupported) {
      try {
        const audioRes = await apiCall("/speak/audio", "POST", { text: nextText }, "dataUrl");
        if (myEpoch !== speechEpoch) return;
        if (!audioRes?.dataUrl) {
          throw new Error("No audio data returned by backend.");
        }
        await ttsAudio.setSinkId(audioTarget.sinkId);
        if (myEpoch !== speechEpoch) return;

        ttsAudio.onended = () => finishUtterance(false);
        ttsAudio.onerror = () => {
          setStatus(`Audio playback error on ${audioTarget.label}; continuing queue.`, true);
          finishUtterance(true);
        };
        ttsAudio.src = audioRes.dataUrl;
        const maxWaitMs = Math.max(5000, nextText.length * 150);
        speechWatchdog = setTimeout(() => finishUtterance(false), maxWaitMs);
        await ttsAudio.play();
        return;
      } catch (err) {
        if (myEpoch !== speechEpoch) return;
        setStatus(`VB-CABLE routing failed (${err.message}); using Laptop Speaker fallback.`, true);
        if (audioStatusVal) {
          audioStatusVal.textContent = "Fallback: Laptop";
          audioStatusVal.classList.remove("is-active");
          audioStatusVal.classList.add("is-error");
        }
      }
    } else if (!audioTarget.available) {
      setStatus("VB-CABLE not available; using Laptop Speaker fallback.", true);
    }

    await speakViaBrowserOrBackendFallback(nextText, myEpoch, finishUtterance);
  }

  function enqueueSpeech(rawText, { force = false } = {}) {
    const text = normalizeSpeechText(rawText);
    if (!text || text === "—") return false;

    const lastQueued = speechQueue.length > 0 ? speechQueue[speechQueue.length - 1] : "";
    if (text === currentlySpeaking || text === lastQueued) {
      return false;
    }

    speechQueue.push(text);
    if (isSpeaking) {
      updatePanelIndicators({ tts: `Speaking... (${speechQueue.length} queued)` });
    } else {
      updatePanelIndicators({ tts: `Queued (${speechQueue.length})` });
      processSpeechQueue();
    }
    return true;
  }

  function getLoopDelayMs() {
    const baseDelay = modeSelect.value === "sentence" ? 160 : 280;
    if (consecutiveErrors <= 0) return baseDelay;
    return Math.min(2500, baseDelay + consecutiveErrors * 350);
  }

  function scheduleNextCapture(myEpoch, delayMs) {
    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (!enabled || myEpoch !== sessionEpoch) return;
    pollTimer = setTimeout(() => captureLoop(myEpoch), delayMs);
  }

  async function stopTranslation(customMessage = "Translation stopped.") {
    sessionEpoch += 1;
    enabled = false;
    starting = false;
    inFlight = false;
    consecutiveErrors = 0;
    lastBoundarySignature = "";
    toggleBtn.textContent = "Start Speaking";
    toggleBtn.classList.add("primary");
    toggleBtn.classList.remove("danger");

    if (pollTimer) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      stream = null;
    }
    video.srcObject = null;
    confPill.textContent = "Conf: —";
    clearSpeech("Stopped");
    apiCall("/speak/stop", "POST", {}).catch(() => {});
    updatePanelIndicators({ cam: "Off", trans: "Stopped" });
    setStatus(customMessage, false);
  }

  async function captureLoop(myEpoch = sessionEpoch) {
    if (!enabled || myEpoch !== sessionEpoch || inFlight) return;
    if (!isExtensionContextValid()) {
      await stopTranslation("Extension disconnected. Reload tab to resume.");
      return;
    }
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      scheduleNextCapture(myEpoch, 200);
      return;
    }

    let dataUrl;
    try {
      const targetW = 420;
      const scale = targetW / video.videoWidth;
      captureCanvas.width = targetW;
      captureCanvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = captureCanvas.getContext("2d");
      if (!ctx) {
        scheduleNextCapture(myEpoch, getLoopDelayMs());
        return;
      }
      ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
      dataUrl = captureCanvas.toDataURL("image/jpeg", 0.75);
    } catch {
      scheduleNextCapture(myEpoch, getLoopDelayMs());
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

      if (!enabled || myEpoch !== sessionEpoch) return;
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
          const boundarySig = pred.completed_gloss_sequence.join("|");
          if (boundarySig !== lastBoundarySignature) {
            lastBoundarySignature = boundarySig;
            let preservedText = "";
            try {
              const prevTr = await apiCall("/translate", "POST", {
                gloss_sequence: pred.completed_gloss_sequence,
                save_history: true,
                source: "extension",
              });
              if (!enabled || myEpoch !== sessionEpoch) return;
              preservedText = prevTr.text || currentSentence || pred.completed_gloss_sequence.join(" ");
            } catch {
              if (!enabled || myEpoch !== sessionEpoch) return;
              preservedText = currentSentence || pred.completed_gloss_sequence.join(" ");
            }
            prevSentenceText.textContent = preservedText;
            prevBox.classList.add("is-visible");
            enqueueSpeech(preservedText);
          }

          lastGlossKey = "";
          currentSentence = "";
          sentenceText.textContent = "—";
          renderGlosses(pred.gloss_sequence || []);
        } else if (!pred.sentence_boundary) {
          lastBoundarySignature = "";
        }

        if (Array.isArray(pred.gloss_sequence)) {
          const nextKey = pred.gloss_sequence.join("|");
          if (nextKey !== lastGlossKey) {
            lastGlossKey = nextKey;
            renderGlosses(pred.gloss_sequence);
            if (pred.gloss_sequence.length > 0) {
              try {
                const tr = await apiCall("/translate", "POST", {
                  gloss_sequence: pred.gloss_sequence,
                  save_history: false,
                  source: "extension",
                });
                if (!enabled || myEpoch !== sessionEpoch) return;
                currentSentence = tr.text || "";
                sentenceText.textContent = currentSentence || "—";
              } catch {
                if (!enabled || myEpoch !== sessionEpoch) return;
                currentSentence = pred.gloss_sequence.join(" ");
                sentenceText.textContent = currentSentence || "—";
              }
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
          enqueueSpeech(formatted);
        }
      }
    } catch (err) {
      if (!enabled || myEpoch !== sessionEpoch) return;
      consecutiveErrors += 1;
      if (/reloaded|disconnected/i.test(err.message || "")) {
        await stopTranslation(`Stopped: ${err.message}`);
        return;
      }
      setStatus(`Temporary backend error (retrying): ${err.message}`, true);
    } finally {
      if (myEpoch === sessionEpoch) {
        inFlight = false;
        if (enabled) {
          scheduleNextCapture(myEpoch, getLoopDelayMs());
        }
      }
    }
  }

  async function startTranslation() {
    if (enabled || starting) return;
    starting = true;
    const myEpoch = ++sessionEpoch;
    try {
      setStatus("Checking backend and camera...", false);
      updatePanelIndicators({ cam: "Requesting...", trans: "Starting...", tts: "Idle" });
      cachedHealth = await apiCall("/health", "GET");
      if (myEpoch !== sessionEpoch) return;
      resolveEffectiveVersion(cachedHealth);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Webcam API is unavailable in this page context.");
      }

      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      if (myEpoch !== sessionEpoch) {
        nextStream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = nextStream;
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (enabled && myEpoch === sessionEpoch) {
            stopTranslation("Camera disconnected.");
            updatePanelIndicators({ cam: "Error", trans: "Stopped" });
          }
        };
      });
      video.srcObject = stream;
      await video.play();
      if (myEpoch !== sessionEpoch) return;
      await refreshAudioOutputDevices();
      if (myEpoch !== sessionEpoch) return;

      enabled = true;
      starting = false;
      consecutiveErrors = 0;
      lastSpokenSentence = "";
      lastBoundarySignature = "";
      toggleBtn.textContent = "Stop Speaking";
      toggleBtn.classList.remove("primary");
      toggleBtn.classList.add("danger");
      updatePanelIndicators({ cam: "Active", trans: "Active", tts: "Idle" });
      setStatus("Continuous speaking active: show ISL signs, pause briefly to speak.", false);
      scheduleNextCapture(myEpoch, 0);
    } catch (err) {
      starting = false;
      if (myEpoch === sessionEpoch) {
        await stopTranslation(`Cannot start: ${err.message}`);
        updatePanelIndicators({ cam: "Error", trans: "Stopped" });
        setStatus(`Cannot start: ${err.message}`, true);
      }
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
    if (enabled) {
      scheduleNextCapture(sessionEpoch, 0);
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

  audioOutputSelect?.addEventListener("change", async () => {
    updateAudioOutputUI();
    try {
      if (chrome?.storage?.local) {
        await chrome.storage.local.set({ audioOutputPref: audioOutputSelect.value });
      }
    } catch {
      // ignore storage errors
    }
  });

  refreshAudioBtn?.addEventListener("click", () => {
    refreshAudioOutputDevices();
  });

  if (navigator.mediaDevices?.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", () => {
      refreshAudioOutputDevices();
    });
  }

  (async () => {
    await refreshAudioOutputDevices();
    try {
      if (chrome?.storage?.local) {
        const stored = await chrome.storage.local.get({ audioOutputPref: "laptop_speaker" });
        if (stored?.audioOutputPref && audioOutputSelect) {
          const exists = Array.from(audioOutputSelect.options).some((o) => o.value === stored.audioOutputPref);
          if (exists) {
            audioOutputSelect.value = stored.audioOutputPref;
            updateAudioOutputUI();
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  })();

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

    const queued = enqueueSpeech(currentSentence, { force: true });
    if (queued) {
      setStatus("Speaking via Laptop Speaker...", false);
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
    clearSpeech("Stopped");
    try {
      await apiCall("/speak/stop", "POST", {});
    } catch {
      // ignore
    }
    setStatus("Speech stopped and queue cleared.", false);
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

  hideBtn.addEventListener("click", () => stopHearing());

  const cleanupOnUnload = () => {
    sessionEpoch += 1;
    enabled = false;
    starting = false;
    inFlight = false;
    if (pollTimer) {
      clearTimeout(pollTimer);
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
