export const A11Y_STORAGE_KEY = "samwaad_a11y";

export const DEFAULT_A11Y_SETTINGS = {
  fontStep: 0, // -1 (90%), 0 (100%), 1 (112.5%), 2 (125%)
  highContrast: false,
  highlightLinks: false,
  textSpacing: false,
  lineHeight: false,
  bigCursor: false,
  hideImages: false,
};

export const FONT_STEP_SCALES = {
  "-1": { scale: "0.9", percent: 90 },
  "0": { scale: "1", percent: 100 },
  "1": { scale: "1.125", percent: 112.5 },
  "2": { scale: "1.25", percent: 125 },
};

export function sanitizeA11ySettings(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
  const numericStep = Number(raw.fontStep);
  const clampedStep = Number.isFinite(numericStep)
    ? Math.max(-1, Math.min(2, Math.round(numericStep)))
    : 0;

  return {
    fontStep: clampedStep,
    highContrast: Boolean(raw.highContrast),
    highlightLinks: Boolean(raw.highlightLinks),
    textSpacing: Boolean(raw.textSpacing),
    lineHeight: Boolean(raw.lineHeight),
    bigCursor: Boolean(raw.bigCursor),
    hideImages: Boolean(raw.hideImages),
  };
}

export function readStoredA11ySettings() {
  try {
    const raw = localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
    return sanitizeA11ySettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

export function saveA11ySettings(settings) {
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(sanitizeA11ySettings(settings)));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function applyA11yToDocument(settings) {
  if (typeof document === "undefined") return;
  const clean = sanitizeA11ySettings(settings);
  const root = document.documentElement;
  const scaleMeta = FONT_STEP_SCALES[String(clean.fontStep)] || FONT_STEP_SCALES["0"];

  root.style.setProperty("--sm-font-scale", scaleMeta.scale);
  root.dataset.a11yFontStep = String(clean.fontStep);
  root.dataset.a11yContrast = String(clean.highContrast);
  root.dataset.a11yHighlightLinks = String(clean.highlightLinks);
  root.dataset.a11yTextSpacing = String(clean.textSpacing);
  root.dataset.a11yLineHeight = String(clean.lineHeight);
  root.dataset.a11yBigCursor = String(clean.bigCursor);
  root.dataset.a11yHideImages = String(clean.hideImages);
}

export function countActiveA11ySettings(settings) {
  const clean = sanitizeA11ySettings(settings);
  let count = clean.fontStep !== 0 ? 1 : 0;
  if (clean.highContrast) count += 1;
  if (clean.highlightLinks) count += 1;
  if (clean.textSpacing) count += 1;
  if (clean.lineHeight) count += 1;
  if (clean.bigCursor) count += 1;
  if (clean.hideImages) count += 1;
  return count;
}
