/**
 * Shared canvas overlay helpers for synchronized SignBridge webcam rendering.
 * Renders upper-body pose, facial mesh/contours, and hand skeletons without
 * interfering with raw video capture or interactive UI controls.
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

// MediaPipe FaceLandmarker brows, eyes, nose, lips, and outer face oval.
export const FACE_CONNECTIONS = [
  // Face oval contour
  [10, 338], [338, 297], [297, 332], [332, 284], [284, 251], [251, 389],
  [389, 356], [356, 454], [454, 323], [323, 361], [361, 288], [288, 397],
  [397, 365], [365, 379], [379, 378], [378, 400], [400, 377], [377, 152],
  [152, 148], [148, 176], [176, 149], [149, 150], [150, 136], [136, 172],
  [172, 58], [58, 132], [132, 93], [93, 234], [234, 127], [127, 162],
  [162, 21], [21, 54], [54, 103], [103, 67], [67, 109], [109, 10],
  // Eyebrows
  [70, 105], [105, 107],
  [336, 334], [334, 300],
  // Eyes
  [33, 159], [159, 133], [133, 145], [145, 33],
  [362, 386], [386, 263], [263, 374], [374, 362],
  // Mouth
  [61, 78], [78, 13], [13, 308], [308, 291], [291, 14], [14, 61],
  // Nose bridge
  [168, 1], [1, 13], [1, 14],
];

// Upper-body pose skeleton: shoulders, arms, and torso.
export const POSE_CONNECTIONS = [
  [11, 12],
  [11, 13], [13, 15],
  [12, 14], [14, 16],
  [11, 23], [12, 24],
  [23, 24],
];

const UPPER_BODY_POSE_INDICES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24];

function inViewport(pt) {
  return (
    Array.isArray(pt) &&
    pt.length >= 2 &&
    Number.isFinite(pt[0]) &&
    Number.isFinite(pt[1]) &&
    pt[0] >= -0.15 &&
    pt[0] <= 1.15 &&
    pt[1] >= -0.15 &&
    pt[1] <= 1.15
  );
}

function drawConnections(ctx, points, connections, color, lineWidth, w, h, clampViewport = false) {
  if (!Array.isArray(points) || points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const [start, end] of connections) {
    const p1 = points[start];
    const p2 = points[end];
    if (!p1 || !p2) continue;
    if (clampViewport && (!inViewport(p1) || !inViewport(p2))) continue;

    ctx.beginPath();
    ctx.moveTo(p1[0] * w, p1[1] * h);
    ctx.lineTo(p2[0] * w, p2[1] * h);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPoints(ctx, points, color, radius, w, h, indices = null) {
  if (!Array.isArray(points) || points.length === 0) return;

  ctx.save();
  ctx.fillStyle = color;

  if (Array.isArray(indices)) {
    for (const idx of indices) {
      const pt = points[idx];
      if (!inViewport(pt)) continue;
      ctx.beginPath();
      ctx.arc(pt[0] * w, pt[1] * h, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const pt of points) {
      if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) continue;
      ctx.beginPath();
      ctx.arc(pt[0] * w, pt[1] * h, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draw synchronized upper-body pose, facial mesh, and hand landmarks onto the overlay canvas.
 */
export function drawMultimodalLandmarks(
  canvas,
  video,
  { hands = [], face = [], pose = [] } = {}
) {
  if (!canvas || !video) return;

  const targetW = video.videoWidth || 640;
  const targetH = video.videoHeight || 480;
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 1. Upper-body pose skeleton (drawn behind face & hands).
  drawConnections(ctx, pose, POSE_CONNECTIONS, "rgba(96, 165, 250, 0.85)", 2.5, w, h, true);
  drawPoints(ctx, pose, "#93C5FD", 3.5, w, h, UPPER_BODY_POSE_INDICES);

  // 2. Facial landmarks and mesh contours.
  drawPoints(ctx, face, "rgba(252, 211, 77, 0.55)", 1.2, w, h);
  drawConnections(ctx, face, FACE_CONNECTIONS, "rgba(245, 158, 11, 0.85)", 1.3, w, h);

  // 3. Hand landmarks and connections (high-contrast teal preserved).
  for (const hand of hands || []) {
    drawConnections(ctx, hand, HAND_CONNECTIONS, "#14B8A6", 2.2, w, h);
    drawPoints(ctx, hand, "#5EEAD4", 4, w, h);
  }
}

/**
 * Capture a resized JPEG frame from the webcam video element onto an offscreen canvas.
 */
export function captureVideoFrameDataUrl(
  video,
  captureCanvasRef,
  targetWidth = 480,
  quality = 0.78
) {
  if (!video || video.readyState < 2 || video.videoWidth === 0) {
    return null;
  }

  if (!captureCanvasRef.current) {
    captureCanvasRef.current = document.createElement("canvas");
  }

  const canvas = captureCanvasRef.current;
  const scale = targetWidth / (video.videoWidth || targetWidth);
  canvas.width = targetWidth;
  canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * Return true if an error message indicates the backend multimodal extractor/models are unavailable.
 */
export function isMultimodalUnavailableError(err) {
  const msg = String(err?.message || "").toLowerCase();
  return (
    msg.includes("unavailable") ||
    msg.includes("missing") ||
    msg.includes("not initialized") ||
    msg.includes("503")
  );
}
