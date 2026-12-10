
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  Cpu,
  Database,
  Hand,
  RefreshCw,
  Trash2,
  Video,
} from "lucide-react";
import { api } from "../api";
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
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            ISL Dataset Collector &amp; Model Training
          </h1>

          <p className="mt-1 text-sm text-[#94A3B8]">
            Collect genuine ISL recordings and train separate hand-only
            and multimodal models.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRetrain}
            disabled={
              retraining ||
              multimodalRetraining ||
              backendStatus?.status !== "ok"
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:bg-[#2B3B54] disabled:text-[#94A3B8]"
          >
            <Cpu
              className={`h-4 w-4 ${retraining ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {retraining ? "Retraining v2..." : "Retrain v2"}
          </button>

          <button
            type="button"
            onClick={handleMultimodalRetrain}
            disabled={
              multimodalRetraining ||
              retraining ||
              backendStatus?.status !== "ok"
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#14B8A6]/50 bg-[#122634] px-4 py-2 text-sm font-semibold text-[#5EEAD4] transition-colors hover:bg-[#164052] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Cpu
              className={`h-4 w-4 ${
                multimodalRetraining ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
            {multimodalRetraining
              ? "Training Multimodal..."
              : "Train Multimodal"}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-100"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {retrainReport && (
        <div className="rounded-2xl border border-[#14B8A6]/40 bg-[#122634] p-4 text-sm text-[#E6FFFA]">
          <div className="flex items-center gap-2 font-semibold text-[#5EEAD4]">
            <CheckCircle2
              className="h-4 w-4 text-[#14B8A6]"
              aria-hidden="true"
            />
            v2 Retraining Report
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {retrainReport.word_v2 && (
              <div className="space-y-1 rounded-xl border border-[#2E415E] bg-[#142033] p-3 text-xs text-[#CBD5E1]">
                <div className="font-semibold text-[#F8FAFC]">
                  Word Classifier (v2:{" "}
                  {retrainReport.word_v2.selected_model})
                </div>

                <div>
                  Classes:{" "}
                  <strong>{retrainReport.word_v2.num_classes}</strong>
                  {" "}• Total samples:{" "}
                  <strong>{retrainReport.word_v2.total_samples}</strong>
                </div>

                <div>
                  Test Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.word_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>

                <div>
                  Group-Aware CV Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.word_v2.cv5_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}

            {retrainReport.sentence_v2 && (
              <div className="space-y-1 rounded-xl border border-[#2E415E] bg-[#142033] p-3 text-xs text-[#CBD5E1]">
                <div className="font-semibold text-[#F8FAFC]">
                  Sentence Classifier (v2)
                </div>

                <div>
                  Classes:{" "}
                  <strong>{retrainReport.sentence_v2.num_classes}</strong>
                  {" "}• Total takes:{" "}
                  <strong>{retrainReport.sentence_v2.total_sequences}</strong>
                </div>

                <div>
                  Test Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.sentence_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {multimodalReport && (
        <div className="rounded-2xl border border-[#14B8A6]/40 bg-[#122634] p-4 text-sm text-[#E6FFFA]">
          <div className="flex items-center gap-2 font-semibold text-[#5EEAD4]">
            <CheckCircle2
              className="h-4 w-4"
              aria-hidden="true"
            />
            Multimodal Training Report
          </div>

          <p className="mt-2 text-xs text-[#CBD5E1]">
            This is a separate experimental model using hand, face and
            pose features. A trained model is not automatically more
            accurate; compare its held-out results against the v2 baseline.
          </p>

          <pre className="mt-3 max-h-96 overflow-auto rounded-xl border border-[#2E415E] bg-[#101827] p-3 text-xs text-[#CBD5E1]">
            {JSON.stringify(multimodalReport, null, 2)}
          </pre>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Webcam Recorder */}
        <section className="sb-card space-y-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Webcam Capture Studio
            </h2>

            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  handDetected
                    ? "border-[#14B8A6]/45 bg-[#14B8A6]/15 text-[#5EEAD4]"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <Hand className="h-3 w-3" aria-hidden="true" />
                {handDetected ? `Hands (${numHands})` : "No Hand"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  faceDetected
                    ? "border-amber-400/45 bg-amber-500/15 text-amber-200"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${faceDetected ? "bg-amber-400" : "bg-[#475569]"}`}
                  aria-hidden="true"
                />
                {faceDetected ? "Face" : "No Face"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  poseDetected
                    ? "border-sky-400/45 bg-sky-500/15 text-sky-200"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${poseDetected ? "bg-sky-400" : "bg-[#475569]"}`}
                  aria-hidden="true"
                />
                {poseDetected ? "Upper Body" : "No Body"}
              </span>
            </div>
          </div>

          {previewNote && (
            <p role="status" className="text-xs text-amber-300/90">
              {previewNote}
            </p>
          )}

          {/* Collection pipeline selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Recording Pipeline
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
                    ? "border-[#6366F1] bg-[#6366F1]/20 text-[#F8FAFC]"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <div className="text-sm font-semibold">
                  Hand-only v2
                </div>
                <div className="mt-1 text-[11px]">
                  Existing baseline pipeline
                </div>
              </button>

              <button
                type="button"
                disabled={recording}
                onClick={() => {
                  setRecordingMode("multimodal");
                  setLastSaved(null);
                  setStatusMsg(
                    "Multimodal recording selected: hands + face + pose."
                  );
                }}
                className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                  recordingMode === "multimodal"
                    ? "border-[#14B8A6] bg-[#14B8A6]/15 text-[#5EEAD4]"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <div className="text-sm font-semibold">
                  Multimodal
                </div>
                <div className="mt-1 text-[11px]">
                  Hands + face + pose
                </div>
              </button>
            </div>

            <p className="text-[11px] text-[#94A3B8]">
              {isMultimodal
                ? "Frames are processed by the multimodal extractor on the backend. Face and pose detection counts are reported after recording."
                : "Uses the existing hand-only dataset collector and v2 model training."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Recording Type
            </div>

            <div className="flex rounded-xl border border-[#2E415E] bg-[#142033] p-0.5">
              <button
                type="button"
                disabled={recording}
                onClick={() => setKind("word")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "word"
                    ? "bg-[#6366F1] text-[#F8FAFC]"
                    : "text-[#94A3B8]"
                }`}
              >
                Word (10 frames)
              </button>

              <button
                type="button"
                disabled={recording}
                onClick={() => setKind("sentence")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "sentence"
                    ? "bg-[#6366F1] text-[#F8FAFC]"
                    : "text-[#94A3B8]"
                }`}
              >
                Sentence (20 frames)
              </button>
            </div>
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

            {countdown > 0 && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#101827]/70">
                <span className="rounded-2xl bg-[#6366F1] px-6 py-3 text-4xl font-bold text-[#F8FAFC] shadow-lg">
                  {countdown}
                </span>
              </div>
            )}

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#101827]/85 text-[#94A3B8]">
                <CameraOff
                  className="h-7 w-7 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <span className="text-xs">
                  Start camera to record genuine ISL samples
                </span>
              </div>
            )}
          </div>

          {/* Active Target */}
          <div className="flex items-center justify-between rounded-xl border border-[#14B8A6]/40 bg-[#122634] px-4 py-2.5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
                Active Recording Target
              </div>

              <div className="mt-0.5 font-mono text-base font-bold text-[#F8FAFC]">
                {activeTarget}
              </div>
            </div>

            <span className="rounded-md border border-[#14B8A6]/40 bg-[#142033] px-2.5 py-1 text-xs font-semibold text-[#5EEAD4]">
              {isCustomActive ? "Custom Label" : "Preset"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="target-select"
                className="block text-xs font-medium text-[#CBD5E1]"
              >
                {kind === "word"
                  ? "Select Preset Word"
                  : "Select Preset Sentence"}
              </label>

              {kind === "word" ? (
                <select
                  id="target-select"
                  value={selectedWord}
                  onChange={(e) =>
                    handleSelectPresetWord(e.target.value)
                  }
                  disabled={recording}
                  className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {wordList.map((word) => (
                    <option key={word.label} value={word.label}>
                      {word.label} ({word.category},{" "}
                      {word.total_samples} samples)
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="target-select"
                  value={selectedSentence}
                  onChange={(e) =>
                    handleSelectPresetSentence(e.target.value)
                  }
                  disabled={recording}
                  className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {sentenceList.map((sentence) => (
                    <option
                      key={sentence.sentence}
                      value={sentence.sentence}
                    >
                      {sentence.sentence} ({sentence.category},{" "}
                      {sentence.total_takes} takes)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label
                htmlFor="signer-input"
                className="block text-xs font-medium text-[#CBD5E1]"
              >
                Signer Tag
              </label>

              <input
                id="signer-input"
                type="text"
                value={signer}
                onChange={(e) => setSigner(e.target.value)}
                placeholder="e.g. signer_1"
                disabled={recording}
                className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-label-input"
              className="block text-xs font-medium text-[#CBD5E1]"
            >
              {kind === "word"
                ? "Or Enter New Custom Word"
                : "Or Enter New Custom Sentence"}
            </label>

            <input
              id="custom-label-input"
              type="text"
              value={
                kind === "word" ? customWord : customSentence
              }
              disabled={recording}
              onChange={(e) =>
                kind === "word"
                  ? setCustomWord(e.target.value)
                  : setCustomSentence(e.target.value)
              }
              placeholder={
                kind === "word"
                  ? "e.g. PRESENTATION"
                  : "e.g. please open the slides"
              }
              className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2E415E] bg-[#142033] px-4 py-2 text-sm font-semibold text-[#F8FAFC] hover:bg-[#22324B]"
              >
                <Camera
                  className="h-4 w-4 text-[#14B8A6]"
                  aria-hidden="true"
                />
                Start Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                disabled={recording}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
              >
                <CameraOff
                  className="h-4 w-4"
                  aria-hidden="true"
                />
                Stop Camera
              </button>
            )}

            <button
              type="button"
              onClick={handleRecord}
              disabled={!cameraActive || recording}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-sm font-semibold text-[#F8FAFC] hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:bg-[#2B3B54] disabled:text-[#94A3B8]"
            >
              <Video className="h-4 w-4" aria-hidden="true" />

              {countdown > 0
                ? `Starting in ${countdown}...`
                : recording
                  ? `Recording (${progress.current}/${progress.total})...`
                  : kind === "word"
                    ? "Record Word (3s timer)"
                    : "Record Sentence (3s timer)"}
            </button>

            {lastSaved && !isMultimodal && (
              <button
                type="button"
                onClick={() =>
                  handleDeleteTake(
                    lastSaved.kind,
                    lastSaved.kind === "word"
                      ? lastSaved.label
                      : lastSaved.sentence,
                    lastSaved.take_id
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Discard Last
              </button>
            )}
          </div>

          <p
            aria-live="polite"
            className="text-xs text-[#94A3B8]"
          >
            {statusMsg}
          </p>
        </section>

        {/* Right: Existing v2 Dataset Inventory */}
        <section className="sb-card space-y-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Database
                className="h-4 w-4 text-[#14B8A6]"
                aria-hidden="true"
              />
              Hand-only v2 Dataset Coverage
            </h2>

            <button
              type="button"
              onClick={() => {
                loadSummary();
                loadSamples();
              }}
              disabled={loadingSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E415E] bg-[#142033] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:bg-[#22324B]"
            >
              <RefreshCw
                className={`h-3 w-3 ${
                  loadingSummary ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>

          <p className="text-xs text-[#94A3B8]">
            This inventory displays the existing v2 dataset. Multimodal
            recordings are stored separately and are not included in
            these counts.
          </p>

          {summary?.totals && (
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#2B3B54] bg-[#142033] p-3 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-[#94A3B8]">Word Classes</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
                  {summary.totals.word_classes}
                </dd>
              </div>

              <div>
                <dt className="text-[#94A3B8]">Custom Frames</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#5EEAD4]">
                  {summary.totals.custom_word_frames}
                </dd>
              </div>

              <div>
                <dt className="text-[#94A3B8]">Sentence Classes</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#F8FAFC]">
                  {summary.totals.sentence_classes}
                </dd>
              </div>

              <div>
                <dt className="text-[#94A3B8]">Custom Takes</dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#5EEAD4]">
                  {summary.totals.custom_sentence_takes}
                </dd>
              </div>
            </dl>
          )}

          <div className="max-h-72 overflow-y-auto rounded-xl border border-[#2B3B54] bg-[#142033]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#101827] text-[#94A3B8]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">
                    {kind === "word" ? "Word Gloss" : "Sentence"}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Pack</th>
                  <th className="px-3 py-2.5 font-semibold">Corpus</th>
                  <th className="px-3 py-2.5 font-semibold">Custom</th>
                  <th className="px-3 py-2.5 font-semibold">Total</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#25354C] text-[#CBD5E1]">
                {(kind === "word" ? wordList : sentenceList).map(
                  (item) => {
                    const label =
                      kind === "word"
                        ? item.label
                        : item.sentence;

                    const corpus =
                      kind === "word"
                        ? item.corpus_samples
                        : item.corpus_takes;

                    const custom =
                      kind === "word"
                        ? item.custom_samples
                        : item.custom_takes;

                    const total =
                      kind === "word"
                        ? item.total_samples
                        : item.total_takes;

                    const minNeeded = kind === "word" ? 8 : 4;

                    const isSelected =
                      !isCustomActive && activeTarget === label;

                    return (
                      <tr
                        key={label}
                        onClick={() =>
                          kind === "word"
                            ? handleSelectPresetWord(label)
                            : handleSelectPresetSentence(label)
                        }
                        className={`cursor-pointer transition-colors hover:bg-[#1D2A3D] ${
                          isSelected ? "bg-[#6366F1]/20" : ""
                        }`}
                      >
                        <td className="px-3 py-2 font-medium text-[#F8FAFC]">
                          {label}
                        </td>

                        <td className="px-3 py-2 text-[#94A3B8]">
                          {item.category}
                        </td>

                        <td className="px-3 py-2 font-mono">
                          {corpus}
                        </td>

                        <td className="px-3 py-2 font-mono text-[#5EEAD4]">
                          {custom}
                        </td>

                        <td
                          className={`px-3 py-2 font-mono font-semibold ${
                            total >= minNeeded
                              ? "text-[#5EEAD4]"
                              : "text-amber-300"
                          }`}
                        >
                          {total}{" "}
                          {total < minNeeded
                            ? `(need ${minNeeded})`
                            : ""}
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>

          {/* Existing v2 Custom Recordings Browser */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Saved v2 Custom{" "}
              {kind === "word" ? "Word" : "Sentence"} Takes (
              {samples.length})
            </h3>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#2B3B54] bg-[#142033] p-2">
              {samples.length === 0 ? (
                <p className="p-2 text-xs text-[#94A3B8]">
                  No custom {kind} takes recorded yet. Original corpus
                  samples are preserved separately.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {samples.map((sample) => (
                    <li
                      key={`${sample.kind}-${sample.target}-${sample.take_id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#2E415E] bg-[#1D2A3D] px-3 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#F8FAFC]">
                          {sample.target}
                        </span>{" "}
                        <span className="font-mono text-[#94A3B8]">
                          • {sample.frames} frames • {sample.signer}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteTake(
                            sample.kind,
                            sample.target,
                            sample.take_id
                          )
                        }
                        aria-label={`Delete recording ${sample.take_id} for ${sample.target}`}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <Trash2
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                        Delete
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
