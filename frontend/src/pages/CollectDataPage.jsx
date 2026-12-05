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

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

export default function CollectDataPage({ backendStatus, onModelsRetrained, onNotify }) {
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const handCheckTimerRef = useRef(null);
  const handCheckInFlightRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [kind, setKind] = useState("word");
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [samples, setSamples] = useState([]);
  const [selectedWord, setSelectedWord] = useState("MEETING");
  const [customWord, setCustomWord] = useState("");
  const [selectedSentence, setSelectedSentence] = useState("let us start the meeting");
  const [customSentence, setCustomSentence] = useState("");
  const [signer, setSigner] = useState("signer_1");

  const [handDetected, setHandDetected] = useState(false);
  const [numHands, setNumHands] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [retraining, setRetraining] = useState(false);
  const [retrainReport, setRetrainReport] = useState(null);
  const [lastSaved, setLastSaved] = useState(null);
  const [error, setError] = useState("");
  const [statusMsg, setStatusMsg] = useState(
    "Start camera and pick a sign to record genuine samples."
  );

  const isCustomActive =
    kind === "word" ? customWord.trim().length > 0 : customSentence.trim().length > 0;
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
      // keep existing list if backend offline
    }
  }, [kind]);

  useEffect(() => {
    loadSummary();
    loadSamples();
  }, [loadSummary, loadSamples]);

  useEffect(() => {
    return () => {
      if (handCheckTimerRef.current) clearInterval(handCheckTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const clearOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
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
      ctx.strokeStyle = "#14B8A6";
      ctx.lineWidth = 2.2;
      for (const [start, end] of HAND_CONNECTIONS) {
        if (!hand[start] || !hand[end]) continue;
        ctx.beginPath();
        ctx.moveTo(hand[start][0] * canvas.width, hand[start][1] * canvas.height);
        ctx.lineTo(hand[end][0] * canvas.width, hand[end][1] * canvas.height);
        ctx.stroke();
      }
      ctx.fillStyle = "#5EEAD4";
      for (const [nx, ny] of hand) {
        ctx.beginPath();
        ctx.arc(nx * canvas.width, ny * canvas.height, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, []);

  const grabFrameDataUrl = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return null;
    if (!captureCanvasRef.current) {
      captureCanvasRef.current = document.createElement("canvas");
    }
    const canvas = captureCanvasRef.current;
    canvas.width = 480;
    canvas.height = Math.round((video.videoHeight || 360) * (480 / (video.videoWidth || 480)));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }, []);

  const pollHandIndicator = useCallback(async () => {
    if (!cameraActive || recording || handCheckInFlightRef.current) return;
    const frame = grabFrameDataUrl();
    if (!frame) return;
    handCheckInFlightRef.current = true;
    try {
      const res = await api.checkDatasetHand(frame);
      setHandDetected(Boolean(res.hand_detected));
      setNumHands(res.num_hands || 0);
      if (res.hand_detected) {
        drawLandmarks(res.landmarks_pixel);
      } else {
        clearOverlay();
      }
    } catch {
      // silent during background preview check
    } finally {
      handCheckInFlightRef.current = false;
    }
  }, [cameraActive, recording, grabFrameDataUrl, drawLandmarks, clearOverlay]);

  useEffect(() => {
    if (!cameraActive) return;
    handCheckTimerRef.current = setInterval(pollHandIndicator, 450);
    return () => {
      if (handCheckTimerRef.current) clearInterval(handCheckTimerRef.current);
    };
  }, [cameraActive, pollHandIndicator]);

  const startCamera = async () => {
    setError("");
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
      setStatusMsg("Camera active. Verify hand detection before starting capture.");
    } catch (err) {
      setError(`Webcam error: ${err.message}`);
    }
  };

  const stopCamera = () => {
    if (handCheckTimerRef.current) {
      clearInterval(handCheckTimerRef.current);
      handCheckTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    clearOverlay();
    setCameraActive(false);
    setHandDetected(false);
    setNumHands(0);
    setStatusMsg("Camera stopped.");
  };

  const handleSelectPresetWord = (label) => {
    setSelectedWord(label);
    setCustomWord("");
  };

  const handleSelectPresetSentence = (sent) => {
    setSelectedSentence(sent);
    setCustomSentence("");
  };

  const handleRecord = async () => {
    setError("");
    setLastSaved(null);
    if (!cameraActive) {
      setError("Please start the camera first.");
      return;
    }

    const totalFrames = kind === "word" ? 10 : 20;
    const intervalMs = kind === "word" ? 180 : 140;

    setRecording(true);
    setProgress({ current: 0, total: totalFrames });

    for (let sec = 3; sec >= 1; sec -= 1) {
      setCountdown(sec);
      setStatusMsg(`Get ready to sign "${activeTarget}" in ${sec}...`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(0);

    setStatusMsg(
      kind === "word"
        ? `Capturing 10 real frames for "${activeTarget}"...`
        : `Capturing 20 frames for "${activeTarget}"...`
    );

    const frames = [];
    for (let i = 0; i < totalFrames; i += 1) {
      const frame = grabFrameDataUrl();
      if (frame) frames.push(frame);
      setProgress({ current: i + 1, total: totalFrames });
      await new Promise((r) => setTimeout(r, intervalMs));
    }

    try {
      if (kind === "word") {
        const res = await api.recordWord({ label: activeTarget, images: frames, signer });
        setLastSaved(res.saved);
        setStatusMsg(
          `Saved ${res.saved.frames_saved} valid hand frames for "${res.saved.label}".`
        );
        onNotify?.({
          title: `Recorded "${res.saved.label}"`,
          message: `${res.saved.frames_saved} valid frames saved.`,
          tone: "success",
        });
      } else {
        const res = await api.recordSentence({ sentence: activeTarget, images: frames, signer });
        setLastSaved(res.saved);
        setStatusMsg(
          `Saved 20-frame take (${res.saved.frames_with_hand}/20 frames with hands) for "${res.saved.sentence}".`
        );
        onNotify?.({
          title: "Recorded sentence take",
          message: res.saved.sentence,
          tone: "success",
        });
      }
      await Promise.all([loadSummary(), loadSamples()]);
    } catch (err) {
      setError(err.message);
      setStatusMsg("Recording rejected (no valid hands or backend error).");
    } finally {
      setRecording(false);
    }
  };

  const handleDeleteTake = async (takeKind, target, takeId) => {
    setError("");
    try {
      await api.deleteDatasetSample({ kind: takeKind, target, takeId });
      if (lastSaved?.take_id === takeId) {
        setLastSaved(null);
      }
      setStatusMsg(`Deleted take ${takeId} for "${target}".`);
      onNotify?.({ title: "Recording deleted", message: `${target} (${takeId})`, tone: "info" });
      await Promise.all([loadSummary(), loadSamples()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRetrain = async () => {
    setError("");
    setRetraining(true);
    setStatusMsg("Training v2 models on genuine corpus + custom recordings...");
    try {
      const res = await api.retrainModels("both");
      setRetrainReport(res);
      setStatusMsg("v2 models retrained and reloaded with honest validation metrics.");
      onNotify?.({ title: "V2 models retrained", tone: "success" });
      onModelsRetrained?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setRetraining(false);
    }
  };

  const wordList = summary?.words || [];
  const sentenceList = summary?.sentences || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
            ISL Dataset Collector &amp; v2 Retraining
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Record genuine webcam hand landmarks for baseline and meeting signs, then retrain v2 models.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRetrain}
          disabled={retraining || backendStatus?.status !== "ok"}
          className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-sm font-semibold text-[#F8FAFC] transition-colors hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:bg-[#2B3B54] disabled:text-[#94A3B8]"
        >
          <Cpu className={`h-4 w-4 ${retraining ? "animate-spin" : ""}`} aria-hidden="true" />
          {retraining ? "Retraining v2 Models..." : "Retrain v2 Models"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {retrainReport && (
        <div className="rounded-2xl border border-[#14B8A6]/40 bg-[#122634] p-4 text-sm text-[#E6FFFA]">
          <div className="flex items-center gap-2 font-semibold text-[#5EEAD4]">
            <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
            v2 Retraining Complete (Honest Held-Out Validation Metrics)
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {retrainReport.word_v2 && (
              <div className="space-y-1 rounded-xl border border-[#2E415E] bg-[#142033] p-3 text-xs text-[#CBD5E1]">
                <div className="font-semibold text-[#F8FAFC]">
                  Word Classifier (v2: {retrainReport.word_v2.selected_model})
                </div>
                <div>
                  Classes: <strong>{retrainReport.word_v2.num_classes}</strong> • Total samples:{" "}
                  <strong>{retrainReport.word_v2.total_samples}</strong>
                </div>
                <div>
                  80/20 Test Split Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.word_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
                <div>
                  Group-Aware 5-Fold CV Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.word_v2.cv5_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}
            {retrainReport.sentence_v2 && (
              <div className="space-y-1 rounded-xl border border-[#2E415E] bg-[#142033] p-3 text-xs text-[#CBD5E1]">
                <div className="font-semibold text-[#F8FAFC]">Sentence Classifier (v2)</div>
                <div>
                  Classes: <strong>{retrainReport.sentence_v2.num_classes}</strong> • Total takes:{" "}
                  <strong>{retrainReport.sentence_v2.total_sequences}</strong>
                </div>
                <div>
                  Held-Out 80/20 Test Accuracy:{" "}
                  <strong className="text-[#5EEAD4]">
                    {(retrainReport.sentence_v2.eval_split_accuracy * 100).toFixed(1)}%
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Webcam Recorder */}
        <section className="sb-card space-y-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Webcam Capture Studio</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  handDetected
                    ? "border-[#14B8A6]/45 bg-[#14B8A6]/15 text-[#5EEAD4]"
                    : "border-[#2E415E] bg-[#142033] text-[#94A3B8]"
                }`}
              >
                <Hand className="h-3 w-3" aria-hidden="true" />
                {handDetected ? `Hand Detected (${numHands})` : "No Hand Detected"}
              </span>
            </div>

            <div className="flex rounded-xl border border-[#2E415E] bg-[#142033] p-0.5">
              <button
                type="button"
                onClick={() => setKind("word")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "word" ? "bg-[#6366F1] text-[#F8FAFC]" : "text-[#94A3B8]"
                }`}
              >
                Word (10 frames)
              </button>
              <button
                type="button"
                onClick={() => setKind("sentence")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  kind === "sentence" ? "bg-[#6366F1] text-[#F8FAFC]" : "text-[#94A3B8]"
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
                <CameraOff className="h-7 w-7 text-[#94A3B8]" aria-hidden="true" />
                <span className="text-xs">Start camera to record genuine ISL samples</span>
              </div>
            )}
          </div>

          {/* Active Target Banner */}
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
              <label htmlFor="target-select" className="block text-xs font-medium text-[#CBD5E1]">
                {kind === "word" ? "Select Preset Word" : "Select Preset Sentence"}
              </label>
              {kind === "word" ? (
                <select
                  id="target-select"
                  value={selectedWord}
                  onChange={(e) => handleSelectPresetWord(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {wordList.map((w) => (
                    <option key={w.label} value={w.label}>
                      {w.label} ({w.category}, {w.total_samples} samples)
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  id="target-select"
                  value={selectedSentence}
                  onChange={(e) => handleSelectPresetSentence(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC]"
                >
                  {sentenceList.map((s) => (
                    <option key={s.sentence} value={s.sentence}>
                      {s.sentence} ({s.category}, {s.total_takes} takes)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="signer-input" className="block text-xs font-medium text-[#CBD5E1]">
                Signer Tag
              </label>
              <input
                id="signer-input"
                type="text"
                value={signer}
                onChange={(e) => setSigner(e.target.value)}
                placeholder="e.g. signer_1"
                className="mt-1 w-full rounded-xl border border-[#2E415E] bg-[#142033] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="custom-label-input" className="block text-xs font-medium text-[#CBD5E1]">
              {kind === "word"
                ? "Or Enter New Custom Word (cleared when selecting a preset)"
                : "Or Enter New Custom Sentence (cleared when selecting a preset)"}
            </label>
            <input
              id="custom-label-input"
              type="text"
              value={kind === "word" ? customWord : customSentence}
              onChange={(e) =>
                kind === "word"
                  ? setCustomWord(e.target.value)
                  : setCustomSentence(e.target.value)
              }
              placeholder={
                kind === "word" ? "e.g. PRESENTATION" : "e.g. please open the slides"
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
                <Camera className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
                Start Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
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

            {lastSaved && (
              <button
                type="button"
                onClick={() =>
                  handleDeleteTake(
                    lastSaved.kind,
                    lastSaved.kind === "word" ? lastSaved.label : lastSaved.sentence,
                    lastSaved.take_id
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Discard Last
              </button>
            )}
          </div>

          <p aria-live="polite" className="text-xs text-[#94A3B8]">
            {statusMsg}
          </p>
        </section>

        {/* Right: Dataset Inventory & Custom Takes Browser */}
        <section className="sb-card space-y-4 rounded-2xl border border-[#2E415E] bg-[#1D2A3D] p-5 shadow-md lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <Database className="h-4 w-4 text-[#14B8A6]" aria-hidden="true" />
              Genuine Dataset Coverage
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
              <RefreshCw className={`h-3 w-3 ${loadingSummary ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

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
                      className={`cursor-pointer transition-colors hover:bg-[#1D2A3D] ${
                        isSelected ? "bg-[#6366F1]/20" : ""
                      }`}
                    >
                      <td className="px-3 py-2 font-medium text-[#F8FAFC]">{label}</td>
                      <td className="px-3 py-2 text-[#94A3B8]">{item.category}</td>
                      <td className="px-3 py-2 font-mono">{corpus}</td>
                      <td className="px-3 py-2 font-mono text-[#5EEAD4]">{custom}</td>
                      <td
                        className={`px-3 py-2 font-mono font-semibold ${
                          total >= minNeeded ? "text-[#5EEAD4]" : "text-amber-300"
                        }`}
                      >
                        {total} {total < minNeeded ? `(need ${minNeeded})` : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Saved Custom Recordings Browser */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Saved Custom {kind === "word" ? "Word" : "Sentence"} Takes ({samples.length})
            </h3>
            <div className="max-h-40 overflow-y-auto rounded-xl border border-[#2B3B54] bg-[#142033] p-2">
              {samples.length === 0 ? (
                <p className="p-2 text-xs text-[#94A3B8]">
                  No custom {kind} takes recorded yet. Original corpus samples are preserved separately.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {samples.map((s) => (
                    <li
                      key={`${s.kind}-${s.target}-${s.take_id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#2E415E] bg-[#1D2A3D] px-3 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#F8FAFC]">{s.target}</span>{" "}
                        <span className="font-mono text-[#94A3B8]">
                          • {s.frames} frames • {s.signer}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTake(s.kind, s.target, s.take_id)}
                        aria-label={`Delete recording ${s.take_id} for ${s.target}`}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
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
