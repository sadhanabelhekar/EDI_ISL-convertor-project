import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Hand,
  Radio,
  RotateCcw,
  Save,
  Sparkles,
  Square,
  Volume2,
  X,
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

export default function LiveTranslatePage({ backendStatus, onHistoryUpdated, onNotify }) {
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
  const [modelVersion, setModelVersion] = useState("v2");
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.3);
  const [handDetected, setHandDetected] = useState(false);
  const [numHands, setNumHands] = useState(0);
  const [currentWord, setCurrentWord] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [topPredictions, setTopPredictions] = useState([]);
  const [glossSequence, setGlossSequence] = useState([]);
  const [sentence, setSentence] = useState("");
  const [completedSentence, setCompletedSentence] = useState(null);
  const [boundaryNotice, setBoundaryNotice] = useState("");
  const glossSequenceRef = useRef([]);
  const sentenceRef = useRef("");
  const [statusMessage, setStatusMessage] = useState("Camera stopped. Click Start Camera to begin.");
  const [translationStatus, setTranslationStatus] = useState("Idle");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showVocab, setShowVocab] = useState(false);

  useEffect(() => {
    glossSequenceRef.current = glossSequence;
  }, [glossSequence]);

  useEffect(() => {
    sentenceRef.current = sentence;
  }, [sentence]);


  const v2WordReady = Boolean(backendStatus?.models?.word_v2?.loaded);
  const v2SentReady = Boolean(backendStatus?.models?.sentence_v2?.loaded);

  const multimodalWordReady = Boolean(
    backendStatus?.models?.word_multimodal?.loaded
  );
  const multimodalSentReady = Boolean(
    backendStatus?.models?.sentence_multimodal?.loaded
  );

  const effectiveActiveVersion =
    modelVersion === "multimodal"
      ? mode === "word"
        ? multimodalWordReady
          ? "multimodal"
          : v2WordReady
          ? "v2"
          : "v1"
        : multimodalSentReady
        ? "multimodal"
        : v2SentReady
        ? "v2"
        : "v1"
      : modelVersion === "v2"
      ? mode === "word"
        ? v2WordReady
          ? "v2"
          : "v1"
        : v2SentReady
        ? "v2"
        : "v1"
      : "v1";

  const activeWordClasses =
    effectiveActiveVersion === "multimodal"
      ? backendStatus?.models?.word_multimodal?.classes || []
      : effectiveActiveVersion === "v2"
      ? backendStatus?.models?.word_v2?.classes || []
      : backendStatus?.models?.word_rf?.classes || [];

  const activeSentenceClasses =
    effectiveActiveVersion === "multimodal"
      ? backendStatus?.models?.sentence_multimodal?.classes || []
      : effectiveActiveVersion === "v2"
      ? backendStatus?.models?.sentence_v2?.classes || []
      : backendStatus?.models?.sentence_lstm?.classes || [];

  const backendOnline = backendStatus?.status === "ok";


  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }, []);


const drawLandmarks = useCallback((
  landmarksPixel,
  faceLandmarks = [],
  poseLandmarks = []
) => {
  const canvas = overlayCanvasRef.current;
  const video = videoRef.current;

  if (!canvas || !video) return;

  if (
    canvas.width !== video.videoWidth ||
    canvas.height !== video.videoHeight
  ) {
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
  }

  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);

  const drawConnections = (points, connections, color, lineWidth = 2) => {
    if (!points?.length) return;

    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;

    for (const [start, end] of connections) {
      if (!points[start] || !points[end]) continue;

      ctx.beginPath();
      ctx.moveTo(points[start][0] * w, points[start][1] * h);
      ctx.lineTo(points[end][0] * w, points[end][1] * h);
      ctx.stroke();
    }
  };

  const drawPoints = (points, color, radius = 2) => {
    if (!points?.length) return;

    ctx.fillStyle = color;

    for (const point of points) {
      if (!point) continue;

      ctx.beginPath();
      ctx.arc(point[0] * w, point[1] * h, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Hand tracking (existing connections preserved).
  for (const hand of landmarksPixel || []) {
    drawConnections(hand, HAND_CONNECTIONS, "#14B8A6", 2.2);
    drawPoints(hand, "#5EEAD4", 4);
  }

  // Face: selected eyebrow, eye, nose and mouth connections.
  const FACE_CONNECTIONS = [
    [70, 105], [105, 107],
    [336, 334], [334, 300],
    [33, 159], [159, 133], [133, 145], [145, 33],
    [362, 386], [386, 263], [263, 374], [374, 362],
    [61, 78], [78, 13], [13, 308],
    [308, 291], [291, 14], [14, 61],
    [168, 1], [1, 13], [1, 14],
  ];

  drawConnections(faceLandmarks, FACE_CONNECTIONS, "#F59E0B", 1.5);
  drawPoints(faceLandmarks, "#FCD34D", 1.4);

  // Upper-body pose skeleton.
  const POSE_CONNECTIONS = [
    [11, 12],
    [11, 13], [13, 15],
    [12, 14], [14, 16],
    [11, 23], [12, 24],
    [23, 24],
    [23, 25], [25, 27],
    [24, 26], [26, 28],
  ];

  drawConnections(poseLandmarks, POSE_CONNECTIONS, "#60A5FA", 2.5);
  drawPoints(poseLandmarks, "#93C5FD", 3);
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
    setTopPredictions([]);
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
        if (saveHistory) {
          onNotify?.({
            title: "Saved translation",
            message: res.text,
            tone: "success",
          });
          onHistoryUpdated?.();
        }
      } catch (err) {
        setApiError(err.message);
        if (saveHistory) {
          onNotify?.({ title: "Save failed", message: err.message, tone: "error" });
        }
      }
    },
    [onHistoryUpdated, onNotify]
  );

  const captureAndPredict = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || inFlightRef.current) return;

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
      const effectiveVersion = effectiveActiveVersion;

      const res = await api.predictFrame({
        image: dataUrl,
        mode,
        session_id: SESSION_ID,
        model_version: effectiveVersion,
        confidence_threshold: confidenceThreshold,
      });

      setApiError("");
      setHandDetected(Boolean(res.hand_detected));
      setNumHands(res.num_hands || 0);
      setConfidence(res.confidence || 0);
      setTopPredictions(res.top_predictions || []);
      setStatusMessage(res.message || "");

      if (
  res.hand_detected ||
  res.face_landmarks_norm?.length ||
  res.pose_landmarks_norm?.length
) {
        drawLandmarks(
         res.landmarks_pixel,
         res.face_landmarks_norm,
         res.pose_landmarks_norm
         );
      } else {
        clearOverlay();
      }

      if (res.gloss) {
        setCurrentWord(res.gloss);
      } else if (!res.hand_detected) {
        setCurrentWord("");
      }

      if (mode === "word") {
        if (
          res.sentence_boundary &&
          Array.isArray(res.completed_gloss_sequence) &&
          res.completed_gloss_sequence.length > 0
        ) {
          let completedText = sentenceRef.current;
          const matchesCurrent =
            glossSequenceRef.current.join(" ") === res.completed_gloss_sequence.join(" ");
          if (!matchesCurrent || !completedText) {
            try {
              const tr = await api.translateGlosses(res.completed_gloss_sequence, {
                saveHistory: false,
                source: "web",
              });
              completedText = tr.text || "";
            } catch {
              completedText = res.completed_gloss_sequence.join(" ");
            }
          }
          setCompletedSentence({
            glosses: res.completed_gloss_sequence,
            text: completedText,
          });
          setBoundaryNotice(
            "New sentence boundary after pause — previous sentence preserved below."
          );
          if (Array.isArray(res.gloss_sequence)) {
            setGlossSequence(res.gloss_sequence);
            if (res.gloss_sequence.length === 0) {
              setSentence("");
            }
          }
        }

        if (res.accepted && Array.isArray(res.gloss_sequence)) {
          setBoundaryNotice("");
          setGlossSequence(res.gloss_sequence);
          await translateSequence(res.gloss_sequence, false);
        } else if (
          Array.isArray(res.gloss_sequence) &&
          res.gloss_sequence.length !== glossSequenceRef.current.length &&
          !res.sentence_boundary
        ) {
          setGlossSequence(res.gloss_sequence);
          await translateSequence(res.gloss_sequence, false);
        } else if (res.sentence_boundary) {
          setTranslationStatus("New Sentence Ready");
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
  }, [
    clearOverlay,
    confidenceThreshold,
    drawLandmarks,
    mode,
    modelVersion,
    translateSequence,
    v2SentReady,
    v2WordReady,
  ]);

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

  useEffect(() => {
    if (!cameraActive) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    const pollMs = mode === "sentence" ? 150 : 250;
    intervalRef.current = setInterval(captureAndPredict, pollMs);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [cameraActive, mode, captureAndPredict]);

  const handleModeChange = async (nextMode) => {
    setMode(nextMode);
    setCurrentWord("");
    setConfidence(0);
    setTopPredictions([]);
    setSentence("");
    setGlossSequence([]);
    setCompletedSentence(null);
    setBoundaryNotice("");
    try {
      await api.resetPredict(SESSION_ID);
    } catch {
      // ignore if backend offline
    }
  };

  const handleRemoveGloss = async (indexToRemove) => {
    const next = glossSequence.filter((_, idx) => idx !== indexToRemove);
    setGlossSequence(next);
    try {
      await api.updatePredictGlosses(next, SESSION_ID);
      await translateSequence(next, false);
    } catch {
      // ignore
    }
  };

  const handleClearSentence = async () => {
    setGlossSequence([]);
    setSentence("");
    setCompletedSentence(null);
    setBoundaryNotice("");
    setCurrentWord("");
    setConfidence(0);
    setTopPredictions([]);
    setApiError("");
    setTranslationStatus(cameraActive ? "Waiting for Hand" : "Idle");
    try {
      await api.resetPredict(SESSION_ID);
      onNotify?.({ title: "Sentence cleared", tone: "info" });
    } catch {
      // ignore if offline
    }
  };

  const effectiveWordGlosses =
    glossSequence.length > 0 ? glossSequence : completedSentence?.glosses || [];
  const effectiveSentenceText = sentence.trim() ? sentence : completedSentence?.text || "";

  const handleSaveToHistory = async () => {
    setApiError("");
    if (mode === "word") {
      if (effectiveWordGlosses.length === 0) {
        setApiError("Sign at least one word before saving a translation.");
        return;
      }
      await translateSequence(effectiveWordGlosses, true);
    } else {
      if (!sentence.trim()) {
        setApiError("No recognized sentence to save yet.");
        return;
      }
      try {
        await api.translateGlosses(sentence.split(" "), { saveHistory: true, source: "web-lstm" });
        setTranslationStatus("Saved to History");
        onNotify?.({ title: "Saved sentence", message: sentence, tone: "success" });
        onHistoryUpdated?.();
      } catch (err) {
        setApiError(err.message);
      }
    }
  };

  const handleSpeak = async () => {
    setApiError("");
    if (!effectiveSentenceText) {
      setApiError("There is no translated English sentence to speak yet.");
      return;
    }
    const textToSpeak = effectiveSentenceText;
    setIsSpeaking(true);
    setTranslationStatus("Speaking");
    try {
      await api.speakText(textToSpeak);
      setTimeout(() => {
        setIsSpeaking(false);
        setTranslationStatus("Translated");
      }, Math.min(Math.max(textToSpeak.length * 80, 1500), 6000));
    } catch (err) {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(textToSpeak);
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
      {/* Header & Mode/Model Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Live Sign Translation
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Real-time webcam gesture detection, gloss accumulation, pause boundaries, and English speech.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Translation Mode"
            className="flex items-center gap-1 rounded-xl border border-[#2E415E] bg-[#1D2A3D] p-1"
          >
            <button
              type="button"
              onClick={() => handleModeChange("word")}
              aria-pressed={mode === "word"}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "word"
                  ? "bg-[#6366F1] text-[#F8FAFC]"
                  : "text-[#94A3B8] hover:bg-[#142033] hover:text-[#F8FAFC]"
              }`}
            >
              Word Gloss + NLP ({activeWordClasses.length || 23})
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("sentence")}
              aria-pressed={mode === "sentence"}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "sentence"
                  ? "bg-[#6366F1] text-[#F8FAFC]"
                  : "text-[#94A3B8] hover:bg-[#142033] hover:text-[#F8FAFC]"
              }`}
            >
              Sentence LSTM ({activeSentenceClasses.length || 16})
            </button>
          </div>

          <div
            role="group"
            aria-label="Model Version"
            className="flex items-center gap-1 rounded-xl border border-[#2E415E] bg-[#1D2A3D] p-1"
          >

            <button
              type="button"
              disabled={
                mode === "word"
                  ? !multimodalWordReady
                  : !multimodalSentReady
              }
              onClick={() => setModelVersion("multimodal")}
              aria-pressed={effectiveActiveVersion === "multimodal"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "multimodal"
                  ? "bg-[#14B8A6] text-[#101827]"
                  : "text-[#94A3B8] hover:bg-[#142033] hover:text-[#F8FAFC] disabled:opacity-40"
              }`}
            >
              Multimodal
            </button>

            <button
              type="button"
              disabled={!v2WordReady && !v2SentReady}
              onClick={() => setModelVersion("v2")}
              aria-pressed={effectiveActiveVersion === "v2"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "v2"
                  ? "bg-[#14B8A6] text-[#101827]"
                  : "text-[#94A3B8] hover:bg-[#142033] hover:text-[#F8FAFC] disabled:opacity-40"
              }`}
            >
              v2 Normalized
            </button>
            <button
              type="button"
              onClick={() => setModelVersion("v1")}
              aria-pressed={effectiveActiveVersion === "v1"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "v1"
                  ? "bg-[#14B8A6] text-[#101827]"
                  : "text-[#94A3B8] hover:bg-[#142033] hover:text-[#F8FAFC]"
              }`}
            >
              v1 Baseline
            </button>
          </div>
        </div>
      </div>

      {!backendOnline && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-950/35 p-4 text-sm text-amber-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-amber-200">Flask backend is offline</p>
            <p className="mt-0.5 text-amber-100/90">
              Start the backend server inside{" "}
              <code className="rounded bg-[#101827] px-1.5 py-0.5 text-[#5EEAD4]">cv-module/venv</code>{" "}
              with{" "}
              <code className="rounded bg-[#101827] px-1.5 py-0.5 text-[#5EEAD4]">
                python -m pipeline.app
              </code>{" "}
              to run live MediaPipe and ML predictions.
            </p>
          </div>
        </div>
      )}

      {(cameraError || apiError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-rose-200">
              {cameraError ? "Webcam Error" : "Translation Error"}
            </p>
            <p className="mt-0.5 text-rose-100/90">{cameraError || apiError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Webcam & Real-time CV Status */}
        <section
          aria-labelledby="webcam-panel-heading"
          className="sb-card space-y-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="webcam-panel-heading" className="text-sm font-semibold text-[#F8FAFC]">
                Webcam &amp; Hand Detection
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  cameraActive
                    ? "border-[#14B8A6]/40 bg-[#14B8A6]/15 text-[#5EEAD4]"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                {cameraActive ? `LIVE (${effectiveActiveVersion.toUpperCase()})` : "STANDBY"}
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                handDetected
                  ? "border-[#14B8A6]/45 bg-[#14B8A6]/15 text-[#5EEAD4]"
                  : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
              }`}
            >
              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              {handDetected ? `Hand Detected (${numHands})` : "No Hand Detected"}
            </span>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[#2E415E] bg-[#101827]">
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
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#101827]/85 px-4 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2E415E] bg-[#1D2A3D]">
                  <CameraOff className="h-6 w-6 text-[#94A3B8]" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC]">Webcam preview is off</p>
                <p className="text-xs text-[#94A3B8]">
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
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-sm font-semibold text-[#F8FAFC] shadow-sm transition-colors hover:bg-[#4F46E5]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  Stop Camera
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-[#2B3B54] bg-[#142033] px-3 py-1.5 text-xs text-[#CBD5E1]">
              <label htmlFor="conf-slider" className="font-medium">
                Threshold:{" "}
                <span className="font-mono font-semibold text-[#5EEAD4]">
                  {Math.round(confidenceThreshold * 100)}%
                </span>
              </label>
              <input
                id="conf-slider"
                type="range"
                min="0.25"
                max="0.75"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                className="w-24 accent-[#6366F1]"
              />
            </div>
          </div>

          <p aria-live="polite" className="text-xs text-[#94A3B8]">
            {statusMessage}
          </p>

          {/* Current recognized gesture, confidence & top-3 */}
          <div className="grid gap-4 rounded-xl border border-[#2B3B54] bg-[#142033] p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-[#94A3B8]">
                {mode === "word" ? "Recognized ISL Word" : "Recognized Sentence"}
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[#F8FAFC]">
                {currentWord || "—"}
              </div>
              {topPredictions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {topPredictions.map((p) => (
                    <span
                      key={p.label}
                      className="rounded-md border border-[#2E415E] bg-[#1D2A3D] px-2 py-0.5 font-mono text-[11px] text-[#CBD5E1]"
                    >
                      {p.label}: {Math.round(p.confidence * 100)}%
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-[#94A3B8]">
                <span>Prediction Confidence</span>
                <span className="font-mono font-semibold text-[#F8FAFC]">
                  {confidence > 0 ? `${Math.round(confidence * 100)}%` : "0%"}
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#101827]">
                <div
                  className={`h-full rounded-full transition-all ${
                    confidence >= 0.5
                      ? "bg-[#14B8A6]"
                      : confidence >= confidenceThreshold
                      ? "bg-[#6366F1]"
                      : "bg-slate-600"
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
          className="sb-card flex flex-col justify-between space-y-5 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="output-panel-heading" className="text-sm font-semibold text-[#F8FAFC]">
                Translation Output
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2E415E] bg-[#142033] px-2.5 py-1 text-xs font-medium text-[#CBD5E1]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#14B8A6]" aria-hidden="true" />
                {translationStatus}
              </span>
            </div>

            {mode === "word" && (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    Recognized Word Sequence
                  </span>
                  <span className="font-mono text-xs text-[#94A3B8]">
                    {glossSequence.length} words
                  </span>
                </div>
                <div className="mt-2 min-h-16 rounded-xl border border-[#2B3B54] bg-[#142033] p-3">
                  {glossSequence.length === 0 ? (
                    <p className="text-xs text-[#94A3B8]">
                      Recognized ISL gloss tokens will appear here in sequence.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {glossSequence.map((tok, idx) => (
                        <span
                          key={`${tok}-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#14B8A6]/40 bg-[#1D2A3D] px-2.5 py-1 font-mono text-xs font-semibold text-[#5EEAD4]"
                        >
                          {tok}
                          <button
                            type="button"
                            onClick={() => handleRemoveGloss(idx)}
                            aria-label={`Remove gloss ${tok}`}
                            className="rounded p-0.5 text-[#94A3B8] hover:bg-rose-500/20 hover:text-rose-300"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === "word" && boundaryNotice && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/15 px-3.5 py-2.5 text-xs font-medium text-[#CCFBF1]"
              >
                {boundaryNotice}
              </div>
            )}

            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Final English Sentence
              </span>
              <div
                aria-live="polite"
                className="mt-2 min-h-32 rounded-xl border border-[#2E415E] bg-[#142033] p-4"
              >
                {sentence ? (
                  <p className="text-2xl font-semibold leading-snug text-[#F8FAFC]">{sentence}</p>
                ) : (
                  <p className="text-sm leading-relaxed text-[#94A3B8]">
                    {mode === "word"
                      ? "Sign words in order (e.g. I + WATER + WANT) to form an English sentence."
                      : "Hold both hands in view for 20 frames to recognize a trained ISL sentence."}
                  </p>
                )}
              </div>
            </div>

            {mode === "word" && completedSentence && (
              <div className="rounded-xl border border-[#14B8A6]/35 bg-[#122634] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
                    Previous Completed Sentence (Preserved)
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {completedSentence.glosses.join(" + ")}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#F8FAFC]">
                  {completedSentence.text}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-[#2E415E] pt-4">
            <div className="flex flex-wrap gap-2.5">
              {!isSpeaking ? (
                <button
                  type="button"
                  onClick={handleSpeak}
                  disabled={!effectiveSentenceText}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:bg-[#2B3B54] disabled:text-[#94A3B8]"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Speak
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSpeech}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/20 px-4 py-2.5 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/30"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  Stop Speech
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveToHistory}
                disabled={!effectiveSentenceText}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2E415E] bg-[#142033] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition-colors hover:border-[#14B8A6]/50 hover:bg-[#1D2E46] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Save
              </button>

              <button
                type="button"
                onClick={handleClearSentence}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#2E415E] bg-[#142033] px-4 py-2.5 text-sm font-semibold text-[#CBD5E1] transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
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
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5EEAD4] hover:text-[#99F6E4]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {showVocab ? "Hide supported model vocabulary" : "View supported model vocabulary"}
              </button>
              {showVocab && (
                <div className="mt-2 rounded-xl border border-[#2B3B54] bg-[#142033] p-3 text-xs text-[#CBD5E1]">
                  <p className="font-semibold text-[#F8FAFC]">
                    {mode === "word"
                      ? `Supported Words (${activeWordClasses.length}):`
                      : `Supported Sentences (${activeSentenceClasses.length}):`}
                  </p>
                  <p className="mt-1 leading-relaxed text-[#94A3B8]">
                    {mode === "word"
                      ? activeWordClasses.join(", ") || "Connect backend to inspect classes."
                      : activeSentenceClasses.join(" • ") || "Connect backend to inspect classes."}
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
