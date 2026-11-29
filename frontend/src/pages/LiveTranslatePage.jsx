import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Hand,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { api } from "../api";

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const SESSION_ID = "web_dashboard";

export default function LiveTranslatePage({ backendStatus, onHistoryUpdated }) {
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const inFlightRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [apiError, setApiError] = useState("");
  const [mode, setMode] = useState("word");
  const [handDetected, setHandDetected] = useState(false);
  const [numHands, setNumHands] = useState(0);
  const [currentWord, setCurrentWord] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [glossSequence, setGlossSequence] = useState([]);
  const [sentence, setSentence] = useState("");
  const [statusMessage, setStatusMessage] = useState("Camera stopped. Click Start Camera to begin.");
  const [translationStatus, setTranslationStatus] = useState("Idle");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showVocab, setShowVocab] = useState(false);

  const supportedWords = backendStatus?.models?.word_rf?.classes || [];
  const supportedSentences = backendStatus?.models?.sentence_lstm?.classes || [];
  const backendOnline = backendStatus?.status === "ok";

  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const drawLandmarks = useCallback((landmarksPixel) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!landmarksPixel || landmarksPixel.length === 0) return;

    for (const hand of landmarksPixel) {
      ctx.strokeStyle = "#0f766e";
      ctx.lineWidth = 2;
      for (const [start, end] of HAND_CONNECTIONS) {
        if (!hand[start] || !hand[end]) continue;
        ctx.beginPath();
        ctx.moveTo(hand[start][0] * canvas.width, hand[start][1] * canvas.height);
        ctx.lineTo(hand[end][0] * canvas.width, hand[end][1] * canvas.height);
        ctx.stroke();
      }
      ctx.fillStyle = "#14b8a6";
      for (const [nx, ny] of hand) {
        ctx.beginPath();
        ctx.arc(nx * canvas.width, ny * canvas.height, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, []);

  const stopCamera = useCallback(async () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    clearOverlay();
    setCameraActive(false);
    setHandDetected(false);
    setNumHands(0);
    setStatusMessage("Camera stopped.");
    setTranslationStatus("Idle");
  }, [clearOverlay]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const translateSequence = useCallback(
    async (tokens, saveHistory = false) => {
      if (!tokens || tokens.length === 0) {
        setSentence("");
        return;
      }
      try {
        const res = await api.translateGlosses(tokens, { saveHistory, source: "web" });
        setSentence(res.text);
        setTranslationStatus(saveHistory ? "Saved to History" : "Translated");
        if (saveHistory && onHistoryUpdated) {
          onHistoryUpdated();
        }
      } catch (err) {
        setApiError(err.message);
      }
    },
    [onHistoryUpdated]
  );

  const captureAndPredict = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || inFlightRef.current) return;

    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement("canvas");
    }
    const canvas = captureCanvasRef.current;
    const targetW = 480;
    const scale = targetW / (video.videoWidth || 480);
    canvas.width = targetW;
    canvas.height = Math.round((video.videoHeight || 360) * scale);

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);

    inFlightRef.current = true;
    try {
      const res = await api.predictFrame({
        image: dataUrl,
        mode,
        session_id: SESSION_ID,
      });

      setApiError("");
      setHandDetected(Boolean(res.hand_detected));
      setNumHands(res.num_hands || 0);
      setConfidence(res.confidence || 0);
      setStatusMessage(res.message || "");

      if (res.hand_detected) {
        drawLandmarks(res.landmarks_pixel);
      } else {
        clearOverlay();
      }

      if (res.gloss) {
        setCurrentWord(res.gloss);
      } else if (!res.hand_detected) {
        setCurrentWord("");
      }

      if (mode === "word") {
        if (res.accepted && Array.isArray(res.gloss_sequence)) {
          setGlossSequence(res.gloss_sequence);
          await translateSequence(res.gloss_sequence, false);
        } else if (res.hand_detected) {
          setTranslationStatus(res.is_duplicate ? "Duplicate Held" : "Detecting");
        } else {
          setTranslationStatus("Waiting for Hand");
        }
      } else if (mode === "sentence") {
        if (res.accepted && res.direct_sentence) {
          const formatted =
            res.direct_sentence.charAt(0).toUpperCase() +
            res.direct_sentence.slice(1) +
            (res.direct_sentence.endsWith(".") || res.direct_sentence.endsWith("?") ? "" : ".");
          setSentence(formatted);
          setTranslationStatus("Sentence Recognized");
        } else if (res.sequence_progress) {
          setTranslationStatus(
            `Buffering ${res.sequence_progress.current}/${res.sequence_progress.required}`
          );
        }
      }
    } catch (err) {
      setApiError(err.message);
      setTranslationStatus("Backend Error");
    } finally {
      inFlightRef.current = false;
    }
  }, [clearOverlay, drawLandmarks, mode, translateSequence]);

  const startCamera = async () => {
    setCameraError("");
    setApiError("");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Webcam API is unavailable in this browser context.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setStatusMessage("Webcam active. Show an ISL sign clearly to begin.");
      setTranslationStatus("Waiting for Hand");

      const pollMs = mode === "sentence" ? 150 : 250;
      intervalRef.current = setInterval(captureAndPredict, pollMs);
    } catch (err) {
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setCameraError(
          "Webcam permission was denied. Please allow camera access in your browser settings and try again."
        );
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setCameraError("No webcam device was found. Please connect a camera and try again.");
      } else {
        setCameraError(`Could not access webcam: ${err.message}`);
      }
    }
  };

  const handleModeChange = async (nextMode) => {
    setMode(nextMode);
    setCurrentWord("");
    setConfidence(0);
    setSentence("");
    setGlossSequence([]);
    try {
      await api.resetPredict(SESSION_ID);
    } catch {
      // ignore if backend offline
    }
    if (cameraActive) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      const pollMs = nextMode === "sentence" ? 150 : 250;
      intervalRef.current = setInterval(captureAndPredict, pollMs);
    }
  };

  const handleClearSentence = async () => {
    setGlossSequence([]);
    setSentence("");
    setCurrentWord("");
    setConfidence(0);
    setApiError("");
    setTranslationStatus(cameraActive ? "Waiting for Hand" : "Idle");
    try {
      await api.resetPredict(SESSION_ID);
    } catch {
      // ignore if offline
    }
  };

  const handleSaveToHistory = async () => {
    setApiError("");
    if (mode === "word") {
      if (glossSequence.length === 0) {
        setApiError("Sign at least one word before saving a translation.");
        return;
      }
      await translateSequence(glossSequence, true);
    } else {
      if (!sentence.trim()) {
        setApiError("No recognized sentence to save yet.");
        return;
      }
      try {
        await api.translateGlosses(sentence.split(" "), { saveHistory: true, source: "web-lstm" });
        setTranslationStatus("Saved to History");
        onHistoryUpdated?.();
      } catch (err) {
        setApiError(err.message);
      }
    }
  };

  const handleSpeak = async () => {
    setApiError("");
    if (!sentence.trim()) {
      setApiError("There is no translated English sentence to speak yet.");
      return;
    }
    setIsSpeaking(true);
    setTranslationStatus("Speaking");
    try {
      await api.speakText(sentence);
      // Also keep browser speech fallback status cleanly tracked
      setTimeout(() => {
        setIsSpeaking(false);
        setTranslationStatus("Translated");
      }, Math.min(Math.max(sentence.length * 80, 1500), 6000));
    } catch (err) {
      // Fallback to browser Web Speech API if backend pyttsx3 fails
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(sentence);
        utter.onend = () => {
          setIsSpeaking(false);
          setTranslationStatus("Translated");
        };
        window.speechSynthesis.speak(utter);
      } else {
        setIsSpeaking(false);
        setApiError(err.message);
      }
    }
  };

  const handleStopSpeech = async () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    try {
      await api.stopSpeaking();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
    setTranslationStatus(sentence ? "Translated" : "Idle");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Live Sign Translation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time webcam gesture recognition, gloss sequence formation, and English speech output.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => handleModeChange("word")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "word"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Word Gloss + NLP ({supportedWords.length || 23} words)
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("sentence")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "sentence"
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Sentence LSTM ({supportedSentences.length || 16} phrases)
          </button>
        </div>
      </div>

      {!backendOnline && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-semibold">Flask backend is offline</p>
            <p className="mt-0.5 text-amber-800">
              Start the backend server inside <code>cv-module/venv</code> with{" "}
              <code>python -m pipeline.app</code> to run live MediaPipe and ML predictions.
            </p>
          </div>
        </div>
      )}

      {(cameraError || apiError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">{cameraError ? "Webcam Error" : "Translation Error"}</p>
            <p className="mt-0.5">{cameraError || apiError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Webcam & Real-time CV Status */}
        <section
          aria-labelledby="webcam-panel-heading"
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="webcam-panel-heading" className="text-sm font-semibold text-slate-900">
              Webcam &amp; Hand Detection
            </h2>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  handDetected
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                {handDetected ? `Hand Detected (${numHands})` : "No Hand Detected"}
              </span>
            </div>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full -scale-x-100 object-cover"
            />
            <canvas
              ref={overlayCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover"
            />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/80 px-4 text-center text-slate-200">
                <CameraOff className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-medium">Webcam preview is off</p>
                <p className="text-xs text-slate-400">
                  Click Start Camera to activate real-time ISL recognition.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  Stop Camera
                </button>
              )}
            </div>

            <p aria-live="polite" className="text-xs text-slate-600">
              {statusMessage}
            </p>
          </div>

          {/* Current recognized gesture & confidence */}
          <div className="grid gap-4 rounded-xl border border-slate-100 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {mode === "word" ? "Recognized ISL Word" : "Recognized Sentence"}
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900">
                {currentWord || "—"}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Prediction Confidence</span>
                <span className="font-mono text-slate-800">
                  {confidence > 0 ? `${Math.round(confidence * 100)}%` : "0%"}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    confidence >= 0.5
                      ? "bg-teal-600"
                      : confidence >= 0.35
                      ? "bg-amber-500"
                      : "bg-slate-400"
                  }`}
                  style={{ width: `${Math.min(Math.round(confidence * 100), 100)}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Right: Gloss Sequence, Sentence Formation & Voice Output */}
        <section
          aria-labelledby="output-panel-heading"
          className="flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="output-panel-heading" className="text-sm font-semibold text-slate-900">
                Translation Output
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                {translationStatus}
              </span>
            </div>

            {mode === "word" && (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    Recognized Word Sequence
                  </span>
                  <span className="text-xs text-slate-500">{glossSequence.length} words</span>
                </div>
                <div className="mt-2 min-h-16 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  {glossSequence.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Recognized ISL gloss tokens will appear here in sequence.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {glossSequence.map((tok, idx) => (
                        <span
                          key={`${tok}-${idx}`}
                          className="inline-flex items-center rounded-md border border-teal-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-teal-800 shadow-2xs"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Final English Sentence
              </span>
              <div
                aria-live="polite"
                className="mt-2 min-h-28 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                {sentence ? (
                  <p className="text-xl font-semibold leading-snug text-slate-900">{sentence}</p>
                ) : (
                  <p className="text-sm text-slate-500">
                    {mode === "word"
                      ? "Sign words in order (e.g. I + WATER + WANT) to form an English sentence."
                      : "Hold both hands in view for 20 frames to recognize a trained ISL sentence."}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap gap-2.5">
              {!isSpeaking ? (
                <button
                  type="button"
                  onClick={handleSpeak}
                  disabled={!sentence.trim()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Speak
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSpeech}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  Stop Speech
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveToHistory}
                disabled={!sentence.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                Save
              </button>

              <button
                type="button"
                onClick={handleClearSentence}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Clear Sentence
              </button>
            </div>

            <div className="pt-1">
              <button
                type="button"
                aria-expanded={showVocab}
                onClick={() => setShowVocab((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {showVocab ? "Hide supported model vocabulary" : "View supported model vocabulary"}
              </button>
              {showVocab && (
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">
                    {mode === "word"
                      ? `Supported Words (${supportedWords.length}):`
                      : `Supported Sentences (${supportedSentences.length}):`}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {mode === "word"
                      ? supportedWords.join(", ") || "Connect backend to inspect classes."
                      : supportedSentences.join(" • ") || "Connect backend to inspect classes."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
