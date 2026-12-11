import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  Hand,
  Lightbulb,
  Radio,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n/I18nContext";
import {
  captureVideoFrameDataUrl,
  drawMultimodalLandmarks,
  isMultimodalUnavailableError,
} from "../utils/landmarkOverlay";

const SESSION_ID = "web_dashboard";

export default function LiveTranslatePage({ backendStatus, onHistoryUpdated, onNotify }) {
  const { t } = useI18n();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const inFlightRef = useRef(false);
  const cameraActiveRef = useRef(false);
  const multimodalInFlightRef = useRef(false);
  const multimodalAvailableRef = useRef(true);
  const lastMultimodalAtRef = useRef(0);
  const overlayStateRef = useRef({ hands: [], face: [], pose: [] });

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [apiError, setApiError] = useState("");
  const [mode, setMode] = useState("word");
  const [modelVersion, setModelVersion] = useState("v2");
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.3);
  const [handDetected, setHandDetected] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [poseDetected, setPoseDetected] = useState(false);
  const [multimodalNotice, setMultimodalNotice] = useState("");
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

  const renderOverlay = useCallback(() => {
    if (!cameraActiveRef.current) return;
    const { hands, face, pose } = overlayStateRef.current;
    if (hands.length > 0 || face.length > 0 || pose.length > 0) {
      drawMultimodalLandmarks(overlayCanvasRef.current, videoRef.current, {
        hands,
        face,
        pose,
      });
    } else {
      clearOverlay();
    }
  }, [clearOverlay]);

  const triggerMultimodalPreview = useCallback(
    (frameDataUrl) => {
      if (
        !frameDataUrl ||
        !cameraActiveRef.current ||
        !multimodalAvailableRef.current ||
        multimodalInFlightRef.current
      ) {
        return;
      }
      const now = performance.now();
      if (now - lastMultimodalAtRef.current < 320) {
        return;
      }

      lastMultimodalAtRef.current = now;
      multimodalInFlightRef.current = true;

      api
        .previewMultimodalLandmarks(frameDataUrl)
        .then((mm) => {
          if (!cameraActiveRef.current) return;
          setFaceDetected(Boolean(mm.face_detected));
          setPoseDetected(Boolean(mm.pose_detected));
          setMultimodalNotice("");
          overlayStateRef.current.face = mm.face_detected
            ? mm.face_landmarks_norm || []
            : [];
          overlayStateRef.current.pose = mm.pose_detected
            ? mm.pose_landmarks_norm || []
            : [];
          if (!overlayStateRef.current.hands.length && mm.hand_detected) {
            overlayStateRef.current.hands = mm.landmarks_pixel || [];
          }
          renderOverlay();
        })
        .catch((err) => {
          if (!cameraActiveRef.current) return;
          if (isMultimodalUnavailableError(err)) {
            multimodalAvailableRef.current = false;
            overlayStateRef.current.face = [];
            overlayStateRef.current.pose = [];
            setFaceDetected(false);
            setPoseDetected(false);
            setMultimodalNotice(
              "Face & upper-body tracking unavailable (models missing); hand recognition remains active."
            );
            renderOverlay();
          }
        })
        .finally(() => {
          multimodalInFlightRef.current = false;
        });
    },
    [renderOverlay]
  );

  const stopCamera = useCallback(async () => {
    cameraActiveRef.current = false;
    multimodalInFlightRef.current = false;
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
    overlayStateRef.current = { hands: [], face: [], pose: [] };
    clearOverlay();
    setCameraActive(false);
    setHandDetected(false);
    setFaceDetected(false);
    setPoseDetected(false);
    setMultimodalNotice("");
    setNumHands(0);
    setTopPredictions([]);
    setStatusMessage("Camera stopped.");
    setTranslationStatus("Idle");
  }, [clearOverlay]);

  useEffect(() => {
    return () => {
      cameraActiveRef.current = false;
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
    if (!cameraActiveRef.current || inFlightRef.current) return;
    const dataUrl = captureVideoFrameDataUrl(videoRef.current, captureCanvasRef, 480, 0.78);
    if (!dataUrl) return;

    const effectiveVersion = effectiveActiveVersion;
    if (effectiveVersion !== "multimodal") {
      triggerMultimodalPreview(dataUrl);
    }

    inFlightRef.current = true;
    try {
      const res = await api.predictFrame({
        image: dataUrl,
        mode,
        session_id: SESSION_ID,
        model_version: effectiveVersion,
        confidence_threshold: confidenceThreshold,
      });

      if (!cameraActiveRef.current) return;

      setApiError("");
      setHandDetected(Boolean(res.hand_detected));
      setNumHands(res.num_hands || 0);
      setConfidence(res.confidence || 0);
      setTopPredictions(res.top_predictions || []);
      setStatusMessage(res.message || "");

      overlayStateRef.current.hands = res.hand_detected ? res.landmarks_pixel || [] : [];
      if (effectiveVersion === "multimodal") {
        const hasFace = Boolean(res.face_landmarks_norm?.length);
        const hasPose = Boolean(res.pose_landmarks_norm?.length);
        setFaceDetected(hasFace);
        setPoseDetected(hasPose);
        overlayStateRef.current.face = res.face_landmarks_norm || [];
        overlayStateRef.current.pose = res.pose_landmarks_norm || [];
      }
      renderOverlay();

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
    confidenceThreshold,
    effectiveActiveVersion,
    mode,
    renderOverlay,
    translateSequence,
    triggerMultimodalPreview,
  ]);

  const startCamera = async () => {
    setCameraError("");
    setApiError("");
    setMultimodalNotice("");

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
      cameraActiveRef.current = true;
      multimodalAvailableRef.current = true;
      lastMultimodalAtRef.current = 0;
      overlayStateRef.current = { hands: [], face: [], pose: [] };
      setCameraActive(true);
      setStatusMessage("Webcam active. Show an ISL sign clearly to begin.");
      setTranslationStatus("Waiting for Hand");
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
    captureAndPredict();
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
          <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
            {t("live.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("live.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={t("live.modeGroupLabel")}
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-1 shadow-xs"
          >
            <button
              type="button"
              onClick={() => handleModeChange("word")}
              aria-pressed={mode === "word"}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "word"
                  ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)]"
              }`}
            >
              {t("live.modeWord")} ({activeWordClasses.length || 64})
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("sentence")}
              aria-pressed={mode === "sentence"}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "sentence"
                  ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)]"
              }`}
            >
              {t("live.modeSentence")} ({activeSentenceClasses.length || 16})
            </button>
          </div>

          <div
            role="group"
            aria-label={t("live.modelGroupLabel")}
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-1 shadow-xs"
          >
            <button
              type="button"
              disabled={mode === "word" ? !multimodalWordReady : !multimodalSentReady}
              onClick={() => setModelVersion("multimodal")}
              aria-pressed={effectiveActiveVersion === "multimodal"}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "multimodal"
                  ? "bg-[var(--sm-accent)] text-white"
                  : "text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)] disabled:opacity-45"
              }`}
            >
              <span>{t("live.modelMultimodal")}</span>
              <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                {t("live.modelMultimodalBeta")}
              </span>
            </button>

            <button
              type="button"
              disabled={!v2WordReady && !v2SentReady}
              onClick={() => setModelVersion("v2")}
              aria-pressed={effectiveActiveVersion === "v2"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "v2"
                  ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)] disabled:opacity-45"
              }`}
            >
              {t("live.modelV2")}
            </button>

            <button
              type="button"
              onClick={() => setModelVersion("v1")}
              aria-pressed={effectiveActiveVersion === "v1"}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                effectiveActiveVersion === "v1"
                  ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                  : "text-[var(--sm-muted)] hover:bg-[var(--sm-surface-alt)] hover:text-[var(--sm-text)]"
              }`}
            >
              {t("live.modelV1")}
            </button>
          </div>
        </div>
      </div>

      {!backendOnline && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] p-4 text-sm text-[var(--sm-warn-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">{t("live.backendOfflineTitle")}</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              {t("live.backendOfflinePrefix")}{" "}
              <code className="rounded bg-[var(--sm-surface)] px-1.5 py-0.5 font-mono">
                cv-module/venv
              </code>{" "}
              {t("live.backendOfflineMid")}{" "}
              <code className="rounded bg-[var(--sm-surface)] px-1.5 py-0.5 font-mono">
                python -m pipeline.app
              </code>{" "}
              {t("live.backendOfflineSuffix")}
            </p>
          </div>
        </div>
      )}

      {(cameraError || apiError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] p-4 text-sm text-[var(--sm-danger-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">
              {cameraError ? t("live.webcamErrorTitle") : t("live.translationErrorTitle")}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed">{cameraError || apiError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Larger Camera Preview & Real-time Landmark Status */}
        <section
          aria-labelledby="webcam-panel-heading"
          className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="webcam-panel-heading" className="text-sm font-bold text-[var(--sm-text)]">
                {t("live.cameraPanelTitle")}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  cameraActive
                    ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)]"
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                {cameraActive
                  ? `${t("live.liveStatus")} (${effectiveActiveVersion.toUpperCase()})`
                  : t("live.standbyStatus")}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  handDetected
                    ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)]"
                }`}
              >
                <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                {handDetected ? t("live.handsCount", { count: numHands }) : t("live.noHand")}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  faceDetected
                    ? "border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] text-[var(--sm-accent-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    faceDetected ? "bg-[var(--sm-accent)]" : "bg-[var(--sm-muted)]/40"
                  }`}
                  aria-hidden="true"
                />
                {faceDetected ? t("live.faceTracked") : t("live.noFace")}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  poseDetected
                    ? "border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] text-[var(--sm-indigo-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    poseDetected ? "bg-[var(--sm-indigo-text)]" : "bg-[var(--sm-muted)]/40"
                  }`}
                  aria-hidden="true"
                />
                {poseDetected ? t("live.bodyTracked") : t("live.noBody")}
              </span>
            </div>
          </div>

          {multimodalNotice && (
            <p role="status" className="text-xs font-medium text-[var(--sm-warn-text)]">
              {multimodalNotice}
            </p>
          )}

          {/* Larger unobstructed camera frame */}
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-[var(--sm-border)] bg-[#0E1330]">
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
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#0E1330]/90 px-4 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                  <CameraOff className="h-6 w-6 text-[#F5EFE6]" aria-hidden="true" />
                </div>
                <p className="text-sm font-bold text-[#F5EFE6]">{t("live.previewOffTitle")}</p>
                <p className="max-w-xs text-xs text-[#CBD5E1]">{t("live.previewOffHint")}</p>
              </div>
            )}
          </div>

          {/* Primary camera controls + live prediction summary */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] shadow-xs transition-colors hover:bg-[var(--sm-primary-btn-hover)]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {t("live.startCamera")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--sm-danger-text)] transition-colors hover:opacity-90"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  {t("live.stopCamera")}
                </button>
              )}
            </div>

            <button
              type="button"
              aria-expanded={showAdvanced}
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-xs font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-accent)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
              <span>{t("live.advancedToggle")}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {showAdvanced && (
            <div className="space-y-3 rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <label htmlFor="conf-slider" className="font-semibold text-[var(--sm-text)]">
                  {t("live.thresholdLabel")}:{" "}
                  <span className="font-mono font-bold text-[var(--sm-accent-text)]">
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
                  className="w-40 accent-[var(--sm-accent)]"
                />
              </div>

              <div className="border-t border-[var(--sm-border-subtle)] pt-2.5">
                <button
                  type="button"
                  aria-expanded={showVocab}
                  onClick={() => setShowVocab((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--sm-indigo-text)] hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--sm-accent)]" aria-hidden="true" />
                  {showVocab ? t("live.vocabToggleHide") : t("live.vocabToggleShow")}
                </button>
                {showVocab && (
                  <div className="mt-2 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3 text-xs">
                    <p className="font-bold text-[var(--sm-text)]">
                      {mode === "word"
                        ? t("live.vocabWordsTitle", { count: activeWordClasses.length })
                        : t("live.vocabSentencesTitle", { count: activeSentenceClasses.length })}
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--sm-muted)]">
                      {mode === "word"
                        ? activeWordClasses.join(", ") || t("live.vocabConnectHint")
                        : activeSentenceClasses.join(" • ") || t("live.vocabConnectHint")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          <p aria-live="polite" className="text-xs font-medium text-[var(--sm-muted)]">
            {statusMessage}
          </p>

          {/* Current Recognized Sign & Confidence Meter */}
          <div className="grid gap-4 rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold text-[var(--sm-muted)]">
                {mode === "word" ? t("live.currentWordLabel") : t("live.currentSentenceLabel")}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--sm-text)]">
                {currentWord || "—"}
              </div>
              {topPredictions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {topPredictions.map((p) => (
                    <span
                      key={p.label}
                      className="rounded-md border border-[var(--sm-border)] bg-[var(--sm-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--sm-text)]"
                    >
                      {p.label}: {Math.round(p.confidence * 100)}%
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--sm-muted)]">
                <span>{t("live.confidenceLabel")}</span>
                <span className="font-mono font-bold text-[var(--sm-text)]">
                  {confidence > 0 ? `${Math.round(confidence * 100)}%` : "0%"}
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--sm-border)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    confidence >= 0.5
                      ? "bg-[var(--sm-success)]"
                      : confidence >= confidenceThreshold
                      ? "bg-[var(--sm-accent)]"
                      : "bg-[var(--sm-muted)]"
                  }`}
                  style={{ width: `${Math.min(Math.round(confidence * 100), 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* How to sit for better recognition card */}
          <div className="rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--sm-indigo-text)]">
              <Lightbulb className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
              {t("live.sitTipsTitle")}
            </h3>
            <ul className="mt-2 grid gap-1.5 text-xs text-[var(--sm-text)] sm:grid-cols-2">
              <li className="leading-relaxed">• {t("live.sitTips.lighting")}</li>
              <li className="leading-relaxed">• {t("live.sitTips.background")}</li>
              <li className="leading-relaxed">• {t("live.sitTips.hands")}</li>
              <li className="leading-relaxed">• {t("live.sitTips.distance")}</li>
            </ul>
          </div>
        </section>

        {/* Right: Organized Readable Translation Output & Actions */}
        <section
          aria-labelledby="output-panel-heading"
          className="sm-card flex flex-col justify-between space-y-5 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs lg:col-span-5"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--sm-border-subtle)] pb-3">
              <h2 id="output-panel-heading" className="text-base font-bold text-[var(--sm-text)]">
                {t("live.outputTitle")}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-2.5 py-1 text-xs font-semibold text-[var(--sm-text)]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sm-success)]" aria-hidden="true" />
                {translationStatus}
              </span>
            </div>

            {mode === "word" && (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
                    {t("live.recognizedSequenceTitle")}
                  </span>
                  <span className="font-mono text-xs font-semibold text-[var(--sm-muted)]">
                    {t("live.wordsCount", { count: glossSequence.length })}
                  </span>
                </div>
                <div className="mt-2 min-h-16 rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3">
                  {glossSequence.length === 0 ? (
                    <p className="text-xs text-[var(--sm-muted)]">{t("live.sequenceEmpty")}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {glossSequence.map((tok, idx) => (
                        <span
                          key={`${tok}-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--sm-indigo-text)]"
                        >
                          {tok}
                          <button
                            type="button"
                            onClick={() => handleRemoveGloss(idx)}
                            aria-label={t("live.removeGlossLabel", { token: tok })}
                            className="rounded p-0.5 text-[var(--sm-muted)] hover:bg-[var(--sm-danger-bg)] hover:text-[var(--sm-danger-text)]"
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
                className="rounded-xl border border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] px-3.5 py-2.5 text-xs font-semibold text-[var(--sm-success-text)]"
              >
                {boundaryNotice}
              </div>
            )}

            {/* High-Contrast Readable English Caption Panel */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
                {t("live.englishSentenceTitle")}
              </span>
              <div
                aria-live="polite"
                className="mt-2 flex min-h-36 items-center rounded-xl border-2 border-[var(--sm-indigo-border)] bg-[var(--sm-surface-alt)] p-5"
              >
                {sentence ? (
                  <p className="text-2xl font-bold leading-snug tracking-tight text-[var(--sm-text)] sm:text-3xl">
                    {sentence}
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed text-[var(--sm-muted)]">
                    {mode === "word"
                      ? t("live.englishEmptyWord")
                      : t("live.englishEmptySentence")}
                  </p>
                )}
              </div>
            </div>

            {mode === "word" && completedSentence && (
              <div className="rounded-xl border border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--sm-success-text)]">
                    {t("live.previousSentenceTitle")}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--sm-muted)]">
                    {completedSentence.glosses.join(" + ")}
                  </span>
                </div>
                <p className="mt-1.5 text-base font-bold text-[var(--sm-text)]">
                  {completedSentence.text}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-[var(--sm-border-subtle)] pt-4">
            <div className="flex flex-wrap gap-2.5">
              {!isSpeaking ? (
                <button
                  type="button"
                  onClick={handleSpeak}
                  disabled={!effectiveSentenceText}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-primary-text)] shadow-xs transition-colors hover:bg-[var(--sm-primary-btn-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  {t("live.speak")}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopSpeech}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--sm-warn-border)] bg-[var(--sm-warn-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-warn-text)] transition-colors"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  {t("live.stopSpeech")}
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveToHistory}
                disabled={!effectiveSentenceText}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-text)] transition-colors hover:border-[var(--sm-success)] hover:bg-[var(--sm-success-bg)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-4 w-4 text-[var(--sm-success)]" aria-hidden="true" />
                {t("live.save")}
              </button>

              <button
                type="button"
                onClick={handleClearSentence}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2.5 text-sm font-semibold text-[var(--sm-muted)] transition-colors hover:border-[var(--sm-danger-border)] hover:bg-[var(--sm-danger-bg)] hover:text-[var(--sm-danger-text)]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {t("live.clearSentence")}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
