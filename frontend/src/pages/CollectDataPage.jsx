
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  Database,
  Hand,
  Info,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Video,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n/I18nContext";
import {
  captureVideoFrameDataUrl,
  drawMultimodalLandmarks,
  isMultimodalUnavailableError,
} from "../utils/landmarkOverlay";

export default function CollectDataPage({
  backendStatus,
  onModelsRetrained,
  onNotify,
}) {
  const { t } = useI18n();
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const handCheckTimerRef = useRef(null);
  const handCheckInFlightRef = useRef(false);
  const cameraActiveRef = useRef(false);
  const multimodalAvailableRef = useRef(true);

  const [cameraActive, setCameraActive] = useState(false);
  const [kind, setKind] = useState("word");
  const [recordingMode, setRecordingMode] = useState("v2");

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [samples, setSamples] = useState([]);

  const [selectedWord, setSelectedWord] = useState("MEETING");
  const [customWord, setCustomWord] = useState("");
  const [selectedSentence, setSelectedSentence] = useState(
    "let us start the meeting"
  );
  const [customSentence, setCustomSentence] = useState("");
  const [signer, setSigner] = useState("signer_1");

  const [handDetected, setHandDetected] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [poseDetected, setPoseDetected] = useState(false);
  const [previewNote, setPreviewNote] = useState("");
  const [numHands, setNumHands] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  const [retraining, setRetraining] = useState(false);
  const [retrainReport, setRetrainReport] = useState(null);

  const [multimodalRetraining, setMultimodalRetraining] = useState(false);
  const [multimodalReport, setMultimodalReport] = useState(null);

  const [lastSaved, setLastSaved] = useState(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState(
    "Start camera and pick a sign to record genuine samples."
  );

  const isMultimodal = recordingMode === "multimodal";

  const isCustomActive =
    kind === "word"
      ? customWord.trim().length > 0
      : customSentence.trim().length > 0;

  const activeTarget =
    kind === "word"
      ? (customWord.trim() || selectedWord).toUpperCase()
      : (customSentence.trim() || selectedSentence).toLowerCase();

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);

    try {
      const data = await api.getDatasetSummary();
      setSummary(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadSamples = useCallback(async () => {
    try {
      const data = await api.getDatasetSamples({ kind });
      setSamples(data.items || []);
    } catch {
      // Keep the existing list if the backend is offline.
    }
  }, [kind]);

  useEffect(() => {
    loadSummary();
    loadSamples();
  }, [loadSummary, loadSamples]);

  useEffect(() => {
    return () => {
      cameraActiveRef.current = false;
      if (handCheckTimerRef.current) {
        clearInterval(handCheckTimerRef.current);
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;

    canvas.getContext("2d")?.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );
  }, []);

  const grabFrameDataUrl = useCallback(
    () => captureVideoFrameDataUrl(videoRef.current, captureCanvasRef, 480, 0.82),
    []
  );

  const pollHandIndicator = useCallback(async () => {
    if (!cameraActiveRef.current || handCheckInFlightRef.current) {
      return;
    }

    const frame = grabFrameDataUrl();
    if (!frame) return;

    handCheckInFlightRef.current = true;

    try {
      if (multimodalAvailableRef.current) {
        try {
          const res = await api.previewMultimodalLandmarks(frame);
          if (!cameraActiveRef.current) return;

          const hasHands = Boolean(res.hand_detected);
          const hasFace = Boolean(res.face_detected || res.face_landmarks_norm?.length);
          const hasPose = Boolean(res.pose_detected || res.pose_landmarks_norm?.length);

          setHandDetected(hasHands);
          setNumHands(res.num_hands || 0);
          setFaceDetected(hasFace);
          setPoseDetected(hasPose);
          setPreviewNote("");

          if (hasHands || hasFace || hasPose) {
            drawMultimodalLandmarks(overlayCanvasRef.current, videoRef.current, {
              hands: res.landmarks_pixel || [],
              face: res.face_landmarks_norm || [],
              pose: res.pose_landmarks_norm || [],
            });
          } else {
            clearOverlay();
          }
          return;
        } catch (mmErr) {
          if (!cameraActiveRef.current) return;
          if (!isMultimodalUnavailableError(mmErr)) {
            return;
          }
          multimodalAvailableRef.current = false;
          setFaceDetected(false);
          setPoseDetected(false);
          setPreviewNote(
            "Face & upper-body preview models unavailable; hand detection active."
          );
        }
      }

      const handRes = await api.checkDatasetHand(frame);
      if (!cameraActiveRef.current) return;
      const hasHands = Boolean(handRes.hand_detected);
      setHandDetected(hasHands);
      setNumHands(handRes.num_hands || 0);
      if (hasHands && handRes.landmarks_pixel?.length) {
        drawMultimodalLandmarks(overlayCanvasRef.current, videoRef.current, {
          hands: handRes.landmarks_pixel,
          face: [],
          pose: [],
        });
      } else {
        clearOverlay();
      }
    } catch {
      // Avoid flooding UI errors during transient frame polling.
    } finally {
      handCheckInFlightRef.current = false;
    }
  }, [grabFrameDataUrl, clearOverlay]);

  useEffect(() => {
    if (!cameraActive) return;

    pollHandIndicator();
    handCheckTimerRef.current = setInterval(pollHandIndicator, 400);

    return () => {
      if (handCheckTimerRef.current) {
        clearInterval(handCheckTimerRef.current);
      }
    };
  }, [cameraActive, pollHandIndicator]);

  const startCamera = async () => {
    setError("");
    setPreviewNote("");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("Webcam API is unavailable in this browser context.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user",
        },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      cameraActiveRef.current = true;
      multimodalAvailableRef.current = true;
      setCameraActive(true);
      setStatusMsg(
        "Camera active. Verify hand, face, and upper-body tracking before starting capture."
      );
    } catch (err) {
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setError(
          "Webcam permission was denied. Please allow camera access in your browser settings and try again."
        );
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setError("No webcam device was found. Please connect a camera and try again.");
      } else {
        setError(`Webcam error: ${err.message}`);
      }
    }
  };

  const stopCamera = () => {
    cameraActiveRef.current = false;
    handCheckInFlightRef.current = false;

    if (handCheckTimerRef.current) {
      clearInterval(handCheckTimerRef.current);
      handCheckTimerRef.current = null;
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
    setFaceDetected(false);
    setPoseDetected(false);
    setPreviewNote("");
    setNumHands(0);
    setStatusMsg("Camera stopped.");
  };

  const handleSelectPresetWord = (label) => {
    setSelectedWord(label);
    setCustomWord("");
  };

  const handleSelectPresetSentence = (sentence) => {
    setSelectedSentence(sentence);
    setCustomSentence("");
  };

  const handleRecord = async () => {
    setError("");
    setLastSaved(null);

    if (!cameraActive) {
      setError("Please start the camera first.");
      return;
    }

    if (!signer.trim()) {
      setError("Please enter a signer tag.");
      return;
    }

    const totalFrames = kind === "word" ? 10 : 20;
    const intervalMs = kind === "word" ? 180 : 140;

    setRecording(true);
    setProgress({ current: 0, total: totalFrames });

    try {
      for (let sec = 3; sec >= 1; sec -= 1) {
        setCountdown(sec);
        setStatusMsg(
          `Get ready to sign "${activeTarget}" in ${sec}...`
        );

        await new Promise((resolve) =>
          setTimeout(resolve, 1000)
        );
      }

      setCountdown(0);

      setStatusMsg(
        isMultimodal
          ? `Capturing multimodal ${kind} frames for "${activeTarget}"...`
          : kind === "word"
            ? `Capturing 10 real frames for "${activeTarget}"...`
            : `Capturing 20 frames for "${activeTarget}"...`
      );

      const frames = [];

      for (let i = 0; i < totalFrames; i += 1) {
        const frame = grabFrameDataUrl();

        if (frame) frames.push(frame);

        setProgress({
          current: i + 1,
          total: totalFrames,
        });

        await new Promise((resolve) =>
          setTimeout(resolve, intervalMs)
        );
      }

      if (frames.length === 0) {
        throw new Error(
          "No usable webcam frames were captured. Please try again."
        );
      }

      if (isMultimodal) {
        if (kind === "word") {
          const res = await api.recordMultimodalWord({
            label: activeTarget,
            images: frames,
            signer: signer.trim(),
          });

          setLastSaved(null);

          setStatusMsg(
            `Multimodal word saved: ${res.frames_saved} valid frames, ` +
            `${res.frames_with_face} with face and ` +
            `${res.frames_with_pose} with pose.`
          );

          onNotify?.({
            title: `Multimodal word recorded: ${res.label}`,
            message:
              `${res.frames_saved} frames saved; ` +
              `face: ${res.frames_with_face}, ` +
              `pose: ${res.frames_with_pose}.`,
            tone: "success",
          });
        } else {
          const res = await api.recordMultimodalSentence({
            sentence: activeTarget,
            images: frames,
            signer: signer.trim(),
          });

          setLastSaved(null);

          setStatusMsg(
            `Multimodal sentence saved: ` +
            `${res.frames_with_hand}/${res.frames_received} frames with hands, ` +
            `${res.frames_with_face} with face and ` +
            `${res.frames_with_pose} with pose.`
          );

          onNotify?.({
            title: "Multimodal sentence recorded",
            message:
              `${res.frames_with_hand}/${res.frames_received} frames with hands; ` +
              `face: ${res.frames_with_face}, ` +
              `pose: ${res.frames_with_pose}.`,
            tone: "success",
          });
        }
      } else {
        if (kind === "word") {
          const res = await api.recordWord({
            label: activeTarget,
            images: frames,
            signer: signer.trim(),
          });

          setLastSaved(res.saved);

          setStatusMsg(
            `Saved ${res.saved.frames_saved} valid hand frames ` +
            `for "${res.saved.label}".`
          );

          onNotify?.({
            title: `Recorded "${res.saved.label}"`,
            message: `${res.saved.frames_saved} valid frames saved.`,
            tone: "success",
          });
        } else {
          const res = await api.recordSentence({
            sentence: activeTarget,
            images: frames,
            signer: signer.trim(),
          });

          setLastSaved(res.saved);

          setStatusMsg(
            `Saved 20-frame take ` +
            `(${res.saved.frames_with_hand}/20 frames with hands) ` +
            `for "${res.saved.sentence}".`
          );

          onNotify?.({
            title: "Recorded sentence take",
            message: res.saved.sentence,
            tone: "success",
          });
        }

        await Promise.all([loadSummary(), loadSamples()]);
      }
    } catch (err) {
      setError(err.message);
      setStatusMsg(
        "Recording rejected. Check hand detection and try again."
      );
    } finally {
      setCountdown(0);
      setRecording(false);
    }
  };

  const handleDeleteTake = async (takeKind, target, takeId) => {
    setError("");

    try {
      await api.deleteDatasetSample({
        kind: takeKind,
        target,
        takeId,
      });

      if (lastSaved?.take_id === takeId) {
        setLastSaved(null);
      }

      setStatusMsg(`Deleted take ${takeId} for "${target}".`);

      onNotify?.({
        title: "Recording deleted",
        message: `${target} (${takeId})`,
        tone: "info",
      });

      await Promise.all([loadSummary(), loadSamples()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRetrain = async () => {
    setError("");
    setRetraining(true);
    setStatusMsg(
      "Training v2 models on genuine corpus + custom recordings..."
    );

    try {
      const res = await api.retrainModels("both");

      setRetrainReport(res);
      setStatusMsg(
        "v2 models retrained and reloaded with validation metrics."
      );

      onNotify?.({
        title: "V2 models retrained",
        tone: "success",
      });

      onModelsRetrained?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setRetraining(false);
    }
  };

  const handleMultimodalRetrain = async () => {
    setError("");
    setMultimodalRetraining(true);
    setStatusMsg(
      "Training experimental multimodal models from hand + face + pose recordings..."
    );

    try {
      const res = await api.retrainMultimodalModels("both");

      setMultimodalReport(res);

      setStatusMsg(
        "Multimodal training finished. Review the training report before using these models."
      );

      onNotify?.({
        title: "Multimodal training finished",
        message: "Review the training report and validation metrics.",
        tone: "success",
      });

      onModelsRetrained?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setMultimodalRetraining(false);
    }
  };

  const wordList = summary?.words || [];
  const sentenceList = summary?.sentences || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--sm-text)]">
            {t("collect.title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--sm-muted)]">{t("collect.subtitle")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRetrain}
            disabled={retraining || multimodalRetraining || backendStatus?.status !== "ok"}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-sm font-semibold text-[var(--sm-primary-text)] shadow-xs transition-colors hover:bg-[var(--sm-primary-btn-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Cpu className={`h-4 w-4 ${retraining ? "animate-spin" : ""}`} aria-hidden="true" />
            {retraining ? t("collect.retrainingV2") : t("collect.retrainV2")}
          </button>

          <button
            type="button"
            onClick={handleMultimodalRetrain}
            disabled={multimodalRetraining || retraining || backendStatus?.status !== "ok"}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-4 py-2 text-sm font-semibold text-[var(--sm-accent-text)] transition-colors hover:border-[var(--sm-accent)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Cpu
              className={`h-4 w-4 ${multimodalRetraining ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>
              {multimodalRetraining ? t("collect.trainingMultimodal") : t("collect.trainMultimodal")}
            </span>
            <span className="rounded bg-[var(--sm-accent)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase">
              {t("collect.multimodalBeta")}
            </span>
          </button>
        </div>
      </div>

      {/* Consent / Local Data Handling & Quick Guide */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="sm-card rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] p-4">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--sm-indigo-text)]">
            <ShieldCheck className="h-4 w-4 text-[var(--sm-success)]" aria-hidden="true" />
            {t("collect.consentTitle")}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--sm-text)]">
            {t("collect.consentBody")}
          </p>
        </section>

        <section className="sm-card rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-4 shadow-xs">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--sm-text)]">
            <Info className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
            {t("collect.instructionsTitle")}
          </h2>
          <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[var(--sm-muted)]">
            <li>{t("collect.instructionsStep1")}</li>
            <li>{t("collect.instructionsStep2")}</li>
            <li>{t("collect.instructionsStep3")}</li>
          </ol>
        </section>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] p-4 text-sm text-[var(--sm-danger-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {retrainReport && (
        <div className="sm-card rounded-xl border border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] p-4 text-sm text-[var(--sm-text)]">
          <div className="flex items-center gap-2 font-bold text-[var(--sm-success-text)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {t("collect.v2ReportTitle")}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {retrainReport.word_v2 && (
              <div className="space-y-1 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3 text-xs text-[var(--sm-muted)]">
                <div className="font-bold text-[var(--sm-text)]">
                  Word Classifier (v2: {retrainReport.word_v2.selected_model})
                </div>
                <div>
                  Classes: <strong>{retrainReport.word_v2.num_classes}</strong> • Total samples:{" "}
                  <strong>{retrainReport.word_v2.total_samples}</strong>
                </div>
                <div>
                  Test Accuracy:{" "}
                  <strong className="text-[var(--sm-success-text)]">
                    {(retrainReport.word_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
                <div>
                  Group-Aware CV Accuracy:{" "}
                  <strong className="text-[var(--sm-success-text)]">
                    {(retrainReport.word_v2.cv5_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}

            {retrainReport.sentence_v2 && (
              <div className="space-y-1 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3 text-xs text-[var(--sm-muted)]">
                <div className="font-bold text-[var(--sm-text)]">Sentence Classifier (v2)</div>
                <div>
                  Classes: <strong>{retrainReport.sentence_v2.num_classes}</strong> • Total takes:{" "}
                  <strong>{retrainReport.sentence_v2.total_sequences}</strong>
                </div>
                <div>
                  Test Accuracy:{" "}
                  <strong className="text-[var(--sm-success-text)]">
                    {(retrainReport.sentence_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {multimodalReport && (
        <div className="sm-card rounded-xl border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] p-4 text-sm text-[var(--sm-text)]">
          <div className="flex items-center gap-2 font-bold text-[var(--sm-accent-text)]">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {t("collect.mmReportTitle")}
          </div>

          <p className="mt-2 text-xs text-[var(--sm-muted)]">{t("collect.mmReportNote")}</p>

          <pre className="mt-3 max-h-96 overflow-auto rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-3 text-xs text-[var(--sm-text)]">
            {JSON.stringify(multimodalReport, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Webcam Recorder */}
        <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--sm-text)]">{t("collect.studioTitle")}</h2>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  handDetected
                    ? "border-[var(--sm-success-border)] bg-[var(--sm-success-bg)] text-[var(--sm-success-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)]"
                }`}
              >
                <Hand className="h-3 w-3" aria-hidden="true" />
                {handDetected ? t("collect.handsCount", { count: numHands }) : t("collect.noHand")}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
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
                {faceDetected ? t("collect.faceTracked") : t("collect.noFace")}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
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
                {poseDetected ? t("collect.bodyTracked") : t("collect.noBody")}
              </span>
            </div>
          </div>

          {previewNote && (
            <p role="status" className="text-xs font-medium text-[var(--sm-warn-text)]">
              {previewNote}
            </p>
          )}

          {/* Collection pipeline selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
              {t("collect.pipelineLabel")}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={recording}
                onClick={() => {
                  setRecordingMode("v2");
                  setLastSaved(null);
                  setStatusMsg("Hand-only v2 recording selected.");
                }}
                className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                  recordingMode === "v2"
                    ? "border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] text-[var(--sm-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:border-[var(--sm-accent)]"
                }`}
              >
                <div className="text-sm font-bold">{t("collect.pipelineV2Title")}</div>
                <div className="mt-1 text-[11px]">{t("collect.pipelineV2Desc")}</div>
              </button>

              <button
                type="button"
                disabled={recording}
                onClick={() => {
                  setRecordingMode("multimodal");
                  setLastSaved(null);
                  setStatusMsg("Multimodal recording selected: hands + face + pose.");
                }}
                className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                  recordingMode === "multimodal"
                    ? "border-[var(--sm-accent)] bg-[var(--sm-accent-bg)] text-[var(--sm-text)]"
                    : "border-[var(--sm-border)] bg-[var(--sm-surface-alt)] text-[var(--sm-muted)] hover:border-[var(--sm-accent)]"
                }`}
              >
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{t("collect.pipelineMmTitle")}</span>
                  <span className="rounded bg-[var(--sm-accent)]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--sm-accent-text)]">
                    {t("collect.multimodalBeta")}
                  </span>
                </div>
                <div className="mt-1 text-[11px]">{t("collect.pipelineMmDesc")}</div>
              </button>
            </div>

            <p className="text-[11px] text-[var(--sm-muted)]">
              {isMultimodal ? t("collect.pipelineHintMm") : t("collect.pipelineHintV2")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
              {t("collect.typeLabel")}
            </div>

            <div className="flex rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-0.5">
              <button
                type="button"
                disabled={recording}
                onClick={() => setKind("word")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "word"
                    ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                    : "text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                }`}
              >
                {t("collect.typeWord")}
              </button>

              <button
                type="button"
                disabled={recording}
                onClick={() => setKind("sentence")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "sentence"
                    ? "bg-[var(--sm-primary-btn)] text-[var(--sm-primary-text)]"
                    : "text-[var(--sm-muted)] hover:text-[var(--sm-text)]"
                }`}
              >
                {t("collect.typeSentence")}
              </button>
            </div>
          </div>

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

            {countdown > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#0E1330]/75">
                <span className="rounded-2xl bg-[var(--sm-accent)] px-6 py-3 text-4xl font-bold text-white shadow-lg">
                  {countdown}
                </span>
              </div>
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0E1330]/90 text-[#CBD5E1]">
                <CameraOff className="h-7 w-7 text-[#F5EFE6]" aria-hidden="true" />
                <span className="text-xs font-medium">{t("collect.previewOff")}</span>
              </div>
            )}
          </div>

          {/* Active Target */}
          <div className="flex items-center justify-between rounded-xl border border-[var(--sm-indigo-border)] bg-[var(--sm-indigo-bg)] px-4 py-2.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--sm-indigo-text)]">
                {t("collect.activeTargetLabel")}
              </div>
              <div className="mt-0.5 font-mono text-base font-bold text-[var(--sm-text)]">
                {activeTarget}
              </div>
            </div>

            <span className="rounded-md border border-[var(--sm-accent-border)] bg-[var(--sm-accent-bg)] px-2.5 py-1 text-xs font-bold text-[var(--sm-accent-text)]">
              {isCustomActive ? t("collect.badgeCustom") : t("collect.badgePreset")}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="target-select" className="block text-xs font-semibold text-[var(--sm-text)]">
                {kind === "word" ? t("collect.selectWord") : t("collect.selectSentence")}
              </label>

              {kind === "word" ? (
                <select
                  id="target-select"
                  value={selectedWord}
                  onChange={(e) => handleSelectPresetWord(e.target.value)}
                  disabled={recording}
                  className="mt-1 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)]"
                >
                  {wordList.map((word) => (
                    <option key={word.label} value={word.label}>
                      {word.label} ({word.category}, {word.total_samples})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="target-select"
                  value={selectedSentence}
                  onChange={(e) => handleSelectPresetSentence(e.target.value)}
                  disabled={recording}
                  className="mt-1 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)]"
                >
                  {sentenceList.map((sentence) => (
                    <option key={sentence.sentence} value={sentence.sentence}>
                      {sentence.sentence} ({sentence.category}, {sentence.total_takes})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="signer-input" className="block text-xs font-semibold text-[var(--sm-text)]">
                {t("collect.signerTag")}
              </label>

              <input
                id="signer-input"
                type="text"
                value={signer}
                onChange={(e) => setSigner(e.target.value)}
                placeholder={t("collect.signerPlaceholder")}
                disabled={recording}
                className="mt-1 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="custom-label-input" className="block text-xs font-semibold text-[var(--sm-text)]">
              {kind === "word" ? t("collect.customWordLabel") : t("collect.customSentenceLabel")}
            </label>

            <input
              id="custom-label-input"
              type="text"
              value={kind === "word" ? customWord : customSentence}
              disabled={recording}
              onChange={(e) =>
                kind === "word" ? setCustomWord(e.target.value) : setCustomSentence(e.target.value)
              }
              placeholder={
                kind === "word"
                  ? t("collect.customWordPlaceholder")
                  : t("collect.customSentencePlaceholder")
              }
              className="mt-1 w-full rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-3 py-2 text-sm text-[var(--sm-text)] placeholder:text-[var(--sm-muted)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-4 py-2 text-sm font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
              >
                <Camera className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
                {t("collect.startCamera")}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                disabled={recording}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] px-4 py-2 text-sm font-semibold text-[var(--sm-danger-text)] hover:opacity-90 disabled:opacity-50"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                {t("collect.stopCamera")}
              </button>
            )}

            <button
              type="button"
              onClick={handleRecord}
              disabled={!cameraActive || recording}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--sm-primary-btn)] px-4 py-2 text-sm font-semibold text-[var(--sm-primary-text)] hover:bg-[var(--sm-primary-btn-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              {countdown > 0
                ? t("collect.startingIn", { sec: countdown })
                : recording
                ? t("collect.recordingProgress", {
                    current: progress.current,
                    total: progress.total,
                  })
                : kind === "word"
                ? t("collect.recordWord")
                : t("collect.recordSentence")}
            </button>

            {lastSaved && !isMultimodal && (
              <button
                type="button"
                onClick={() =>
                  handleDeleteTake(
                    lastSaved.kind,
                    lastSaved.kind === "word" ? lastSaved.label : lastSaved.sentence,
                    lastSaved.take_id
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--sm-danger-text)] hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("collect.discardLast")}
              </button>
            )}
          </div>

          {recording && progress.total > 0 && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--sm-border)]">
              <div
                className="h-full rounded-full bg-[var(--sm-accent)] transition-all"
                style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }}
              />
            </div>
          )}

          <p aria-live="polite" className="text-xs font-medium text-[var(--sm-muted)]">
            {statusMsg}
          </p>
        </section>

        {/* Right: Existing v2 Dataset Inventory */}
        <section className="sm-card space-y-4 rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface)] p-5 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--sm-text)]">
              <Database className="h-4 w-4 text-[var(--sm-accent)]" aria-hidden="true" />
              {t("collect.inventoryTitle")}
            </h2>

            <button
              type="button"
              onClick={() => {
                loadSummary();
                loadSamples();
              }}
              disabled={loadingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] px-2.5 py-1 text-xs font-semibold text-[var(--sm-text)] hover:border-[var(--sm-accent)]"
            >
              <RefreshCw
                className={`h-3 w-3 ${loadingSummary ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              {t("collect.refresh")}
            </button>
          </div>

          <p className="text-xs text-[var(--sm-muted)]">{t("collect.inventoryNote")}</p>

          {summary?.totals && (
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--sm-border-subtle)] bg-[var(--sm-surface-alt)] p-3 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-[var(--sm-muted)]">{t("collect.wordClasses")}</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--sm-text)]">
                  {summary.totals.word_classes}
                </dd>
              </div>

              <div>
                <dt className="text-[var(--sm-muted)]">{t("collect.customFrames")}</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--sm-success-text)]">
                  {summary.totals.custom_word_frames}
                </dd>
              </div>

              <div>
                <dt className="text-[var(--sm-muted)]">{t("collect.sentenceClasses")}</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--sm-text)]">
                  {summary.totals.sentence_classes}
                </dd>
              </div>

              <div>
                <dt className="text-[var(--sm-muted)]">{t("collect.customTakes")}</dt>
                <dd className="mt-0.5 text-sm font-bold text-[var(--sm-success-text)]">
                  {summary.totals.custom_sentence_takes}
                </dd>
              </div>
            </dl>
          )}

          <div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[var(--sm-surface)] text-[var(--sm-muted)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">
                    {kind === "word" ? t("collect.colWord") : t("collect.colSentence")}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">{t("collect.colPack")}</th>
                  <th className="px-3 py-2.5 font-semibold">{t("collect.colCorpus")}</th>
                  <th className="px-3 py-2.5 font-semibold">{t("collect.colCustom")}</th>
                  <th className="px-3 py-2.5 font-semibold">{t("collect.colTotal")}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--sm-border-subtle)] text-[var(--sm-text)]">
                {(kind === "word" ? wordList : sentenceList).map((item) => {
                  const label = kind === "word" ? item.label : item.sentence;
                  const corpus = kind === "word" ? item.corpus_samples : item.corpus_takes;
                  const custom = kind === "word" ? item.custom_samples : item.custom_takes;
                  const total = kind === "word" ? item.total_samples : item.total_takes;
                  const minNeeded = kind === "word" ? 8 : 4;
                  const isSelected = !isCustomActive && activeTarget === label;

                  return (
                    <tr
                      key={label}
                      onClick={() =>
                        kind === "word"
                          ? handleSelectPresetWord(label)
                          : handleSelectPresetSentence(label)
                      }
                      className={`cursor-pointer transition-colors hover:bg-[var(--sm-surface)] ${
                        isSelected ? "bg-[var(--sm-indigo-bg)]" : ""
                      }`}
                    >
                      <td className="px-3 py-2 font-semibold text-[var(--sm-text)]">{label}</td>
                      <td className="px-3 py-2 text-[var(--sm-muted)]">{item.category}</td>
                      <td className="px-3 py-2 font-mono">{corpus}</td>
                      <td className="px-3 py-2 font-mono font-semibold text-[var(--sm-indigo-text)]">
                        {custom}
                      </td>
                      <td
                        className={`px-3 py-2 font-mono font-bold ${
                          total >= minNeeded
                            ? "text-[var(--sm-success-text)]"
                            : "text-[var(--sm-warn-text)]"
                        }`}
                      >
                        {total}{" "}
                        {total < minNeeded ? t("collect.needMore", { min: minNeeded }) : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Existing v2 Custom Recordings Browser */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--sm-muted)]">
              {kind === "word"
                ? t("collect.savedWordTakesTitle", { count: samples.length })
                : t("collect.savedSentenceTakesTitle", { count: samples.length })}
            </h3>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--sm-border)] bg-[var(--sm-surface-alt)] p-2">
              {samples.length === 0 ? (
                <p className="p-2 text-xs text-[var(--sm-muted)]">{t("collect.noSavedTakes")}</p>
              ) : (
                <ul className="space-y-1.5">
                  {samples.map((sample) => (
                    <li
                      key={`${sample.kind}-${sample.target}-${sample.take_id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sm-border)] bg-[var(--sm-surface)] px-3 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--sm-text)]">{sample.target}</span>{" "}
                        <span className="font-mono text-[var(--sm-muted)]">
                          • {sample.frames} {t("collect.framesSuffix")} • {sample.signer}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteTake(sample.kind, sample.target, sample.take_id)
                        }
                        aria-label={t("collect.deleteAria", {
                          takeId: sample.take_id,
                          target: sample.target,
                        })}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--sm-danger-border)] bg-[var(--sm-danger-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sm-danger-text)] hover:opacity-90"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        {t("collect.delete")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
