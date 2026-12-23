const SYSTEM_FONT_STACK =
  'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONOSPACE_FONT_STACK =
  '"SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
const SERIF_FONT_STACK =
  'Georgia, "Times New Roman", "Songti SC", "SimSun", serif';

const config =
  document.querySelector("script[data-state-key], script[data-game-state-key]")
    ?.dataset ?? {};
const stateKey = config.stateKey || "__moCreativeState";
const gameStateKey = config.gameStateKey || "__moCreativeGameState";
const title = config.title || "Mo Creative sketch";
const ambientScoreKind =
  typeof config.ambientScore === "string" ? config.ambientScore.trim() : "";
function boundedNumber(value, fallback, minimum, maximum) {
  let parsed;
  try {
    parsed = Number(value);
  } catch {
    return fallback;
  }
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(minimum, Math.min(maximum, parsed));
}
const MAX_HOST_FRAME_DIMENSION = 8192;
const MAX_HOST_TRANSFORM_VALUE = 1_000_000;
const MAX_HOST_COORDINATE = 10_000_000;
const MAX_HOST_STROKE_WIDTH = 1024;
const MAX_HOST_FONT_SIZE = 2048;
const MAX_HOST_LETTER_SPACING = 1024;

function finiteOr(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function finiteCoordinate(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= MAX_HOST_COORDINATE
    ? parsed
    : null;
}

function finiteTransformComponent(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= MAX_HOST_TRANSFORM_VALUE
    ? parsed
    : null;
}

function safeFrameDimension(value, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.min(MAX_HOST_FRAME_DIMENSION, parsed);
}

function normalizedStrokeWidth(value, fallback = 1) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  if (parsed === 0) {
    return fallback;
  }
  return Math.max(0.01, Math.min(MAX_HOST_STROKE_WIDTH, parsed));
}

function safeEnumIndex(value, count) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed < count
    ? parsed
    : null;
}

function enumOption(value, options, fallback) {
  const index = safeEnumIndex(value, options.length);
  return index === null ? fallback : options[index];
}

const DEFAULT_LOGICAL_WIDTH = 960;
const DEFAULT_LOGICAL_HEIGHT = 540;
const MAX_LOGICAL_WIDTH = 1920;
const MAX_LOGICAL_HEIGHT = 1920;
const MIN_LOGICAL_WIDTH = 320;
const MIN_LOGICAL_HEIGHT = 240;
function clampLogicalWidth(value) {
  return boundedNumber(
    value,
    DEFAULT_LOGICAL_WIDTH,
    MIN_LOGICAL_WIDTH,
    MAX_LOGICAL_WIDTH,
  );
}
function clampLogicalHeight(value) {
  return boundedNumber(
    value,
    DEFAULT_LOGICAL_HEIGHT,
    MIN_LOGICAL_HEIGHT,
    MAX_LOGICAL_HEIGHT,
  );
}
let logicalWidth = clampLogicalWidth(config.logicalWidth);
let logicalHeight = clampLogicalHeight(config.logicalHeight);
const MAX_DPR = boundedNumber(config.maxDpr, 2, 1, 2);
const runWhenReduced = config.runWhenReduced === "true";
const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const liveRegion = document.querySelector("#game-live");
const ctx = (() => {
  try {
    return (
      canvas?.getContext?.("2d", {
        alpha: false,
        desynchronized: true,
      }) ?? null
    );
  } catch {
    return null;
  }
})();
let currentPathInvalid = false;
const hostTextMetricsState = {
  engine: "Canvas2D measureText",
  calls: 0,
  appendedCodePoints: 0,
  measuredCharacters: 0,
  incrementalMeasureReuses: 0,
  fontStack: "system",
  letterSpacingApi:
    ctx && "letterSpacing" in ctx ? "canvas2d" : "manual-per-glyph",
  lastWidth: 0,
};
window.__moCreativeHostTextMetrics = hostTextMetricsState;

let dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
let instance = null;
let textHandles = new Map();
let nextTextHandle = 1;

function textHandleValue(handle) {
  const entry = textHandles.get(handle);
  if (entry === undefined) {
    return undefined;
  }
  if (entry.joinedLength < entry.parts.length) {
    entry.value += entry.parts.slice(entry.joinedLength).join("");
    entry.joinedLength = entry.parts.length;
  }
  return entry.value;
}

let imageHandles = new Map();
let nextImageHandle = 1;
let reusableImage = null;
const MAX_HOST_IMAGE_BYTES = 64 * 1024 * 1024;
const MAX_CACHED_IMAGE_COUNT = 8;
const MAX_CACHED_IMAGE_BYTES = 32 * 1024 * 1024;
const MAX_FREE_IMAGE_COUNT = 4;
const MAX_FREE_IMAGE_BYTES = 4 * 1024 * 1024;
const LITTLE_ENDIAN_WORD_VIEW =
  new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04;
const imageContentCache = new Map();
const imageFreeList = [];
let cachedImageBytes = 0;
let freeImageBytes = 0;
let imageUseClock = 0;
const imageCacheStats = {
  hits: 0,
  uploads: 0,
  evictions: 0,
  entries: 0,
  cachedBytes: 0,
  freeEntries: 0,
  freeBytes: 0,
  maxEntries: MAX_CACHED_IMAGE_COUNT,
  maxBytes: MAX_CACHED_IMAGE_BYTES,
  maxFreeEntries: MAX_FREE_IMAGE_COUNT,
  maxFreeBytes: MAX_FREE_IMAGE_BYTES,
  littleEndianWordView: LITTLE_ENDIAN_WORD_VIEW,
};
window.__moCreativeImageCacheStats = imageCacheStats;
const imageScratch = document.createElement("canvas");
const imageScratchContext = imageScratch.getContext("2d");
const imageTintScratch = document.createElement("canvas");
const imageTintContext = imageTintScratch.getContext("2d");
const readyHooks = [];
const frameHooks = [];
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const coarsePointerMedia = window.matchMedia?.("(pointer: coarse)");
const motionToggle = document.querySelector("[data-motion-toggle]");
const lifecycleController = new AbortController();
const consumedKeys = new Set();
let activePointerId = null;
let motionPaused = Boolean(reduceMotionMedia?.matches);
let motionPreferencePause = false;
let frameLoopStarted = false;
let frameLoopStopped = false;
let pageHidden = Boolean(document.hidden);
let pageHideSuspended = false;
let rafId = 0;
let lastFrameMs = -1;
let resizeObserver = null;

function lifecycleHidden() {
  return pageHidden || pageHideSuspended;
}

window.__moCreativeRegisterReadyHook = hook => {
  if (typeof hook === "function") {
    readyHooks.push(hook);
  }
};

window.__moCreativeRegisterFrameHook = hook => {
  if (typeof hook === "function") {
    frameHooks.push(hook);
  }
};

window.__moCreativeRuntimeTickCount = 0;

function publishMotionState(reduced = Boolean(reduceMotionMedia?.matches)) {
  window.__moCreativeMotion = { reduced, paused: motionPaused };
}

function syncMotionControl() {
  if (!motionToggle) {
    return;
  }
  motionToggle.textContent = motionPaused ? "播放" : "暂停";
  motionToggle.setAttribute("aria-pressed", String(!motionPaused));
}

function stopFrameLoop() {
  if (rafId !== 0) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  frameLoopStarted = false;
}

function startFrameLoop() {
  if (
    frameLoopStarted ||
    frameLoopStopped ||
    pageHidden ||
    (!runWhenReduced && motionPaused) ||
    !instance
  ) {
    return;
  }
  frameLoopStarted = true;
  lastFrameMs = -1;
  const frame = now => {
    rafId = 0;
    if (frameLoopStopped || pageHidden || (!runWhenReduced && motionPaused) || !instance) {
      frameLoopStarted = false;
      return;
    }
    const next = Math.max(now, lastFrameMs);
    lastFrameMs = next;
    for (const hook of frameHooks) {
      hook(next);
    }
    instance.exports.runtime_tick?.(next);
    window.__moCreativeRuntimeTickCount += 1;
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
}

function setMotionPaused(paused, preferencePause = false) {
  motionPaused = paused;
  motionPreferencePause = Boolean(paused && preferencePause);
  publishMotionState();
  syncMotionControl();
  if (motionPaused && !runWhenReduced) {
    stopFrameLoop();
  } else {
    startFrameLoop();
  }
}

window.__moCreativeSetMotionPaused = setMotionPaused;
publishMotionState();
syncMotionControl();

function setState(value) {
  window[stateKey] = value;
}

function syncImageCacheStats() {
  imageCacheStats.entries = imageContentCache.size;
  imageCacheStats.cachedBytes = cachedImageBytes;
  imageCacheStats.freeEntries = imageFreeList.length;
  imageCacheStats.freeBytes = freeImageBytes;
}

function imageStorageFrom(imageData) {
  const data = imageData.data;
  return {
    data,
    length: data.length,
    view: new DataView(data.buffer),
    wordView: LITTLE_ENDIAN_WORD_VIEW
      ? new Uint32Array(data.buffer, data.byteOffset, data.length >>> 2)
      : null,
  };
}

function createImageEntry(width, height) {
  let imageData;
  try {
    imageData = new ImageData(width, height);
  } catch (error) {
    console.error(
      `begin_cached_image: ${width}x${height} RGBA allocation failed`,
      error,
    );
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    return null;
  }
  const storage = imageStorageFrom(imageData);
  return {
    width: imageData.width,
    height: imageData.height,
    data: storage.data,
    imageData,
    length: storage.length,
    view: storage.view,
    wordView: storage.wordView,
    canvas,
    context,
    ready: false,
    key: "",
    handle: 0,
    lastUsed: 0,
  };
}

function acquireImageEntry(width, height) {
  for (let index = imageFreeList.length - 1; index >= 0; index -= 1) {
    const entry = imageFreeList[index];
    if (entry.width === width && entry.height === height) {
      imageFreeList.splice(index, 1);
      freeImageBytes -= entry.length;
      entry.data.fill(0);
      entry.ready = false;
      entry.key = "";
      entry.handle = 0;
      syncImageCacheStats();
      return entry;
    }
  }
  return createImageEntry(width, height);
}

function trimFreeImageEntries() {
  while (
    imageFreeList.length > MAX_FREE_IMAGE_COUNT ||
    freeImageBytes > MAX_FREE_IMAGE_BYTES
  ) {
    const dropped = imageFreeList.shift();
    freeImageBytes -= dropped.length;
    dropped.canvas.width = 0;
    dropped.canvas.height = 0;
    dropped.imageData = null;
    dropped.data = null;
    dropped.view = null;
    dropped.wordView = null;
    dropped.context = null;
  }
  syncImageCacheStats();
}

function evictImageEntries(keep) {
  while (
    imageContentCache.size > MAX_CACHED_IMAGE_COUNT ||
    cachedImageBytes > MAX_CACHED_IMAGE_BYTES
  ) {
    let oldest = null;
    for (const entry of imageContentCache.values()) {
      if (entry !== keep && (!oldest || entry.lastUsed < oldest.lastUsed)) {
        oldest = entry;
      }
    }
    if (!oldest) {
      return;
    }
    imageContentCache.delete(oldest.key);
    imageHandles.delete(oldest.handle);
    cachedImageBytes -= oldest.length;
    imageCacheStats.evictions += 1;
    oldest.key = "";
    oldest.handle = 0;
    oldest.ready = false;
    imageFreeList.push(oldest);
    freeImageBytes += oldest.length;
    trimFreeImageEntries();
  }
}

function fail(error) {
  console.error(error);
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent =
      `${title} 启动失败。请通过本地 HTTP 服务打开页面，并确认 app.wasm 存在。`;
  }
  setState("failed");
}

function safeViewportDimension(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function liveCssViewportWidth() {
  return safeViewportDimension(window.innerWidth, DEFAULT_LOGICAL_WIDTH);
}

function liveCssViewportHeight() {
  return safeViewportDimension(window.innerHeight, DEFAULT_LOGICAL_HEIGHT);
}

function canvasCssRect() {
  if (!canvas || typeof canvas.getBoundingClientRect !== "function") {
    return { width: 0, height: 0, left: 0, top: 0 };
  }
  try {
    const rect = canvas.getBoundingClientRect();
    const width = Number(rect?.width);
    const height = Number(rect?.height);
    const left = Number(rect?.left);
    const top = Number(rect?.top);
    return {
      width: Number.isFinite(width) && width > 0 ? width : 0,
      height: Number.isFinite(height) && height > 0 ? height : 0,
      left: Number.isFinite(left) ? left : 0,
      top: Number.isFinite(top) ? top : 0,
    };
  } catch {
    return { width: 0, height: 0, left: 0, top: 0 };
  }
}

function coarsePointerMatches() {
  try {
    return Boolean(
      (coarsePointerMedia ?? window.matchMedia?.("(pointer: coarse)"))?.matches,
    );
  } catch {
    return false;
  }
}

const viewportState = {
  cssWidth: DEFAULT_LOGICAL_WIDTH,
  cssHeight: DEFAULT_LOGICAL_HEIGHT,
  canvasWidth: 0,
  canvasHeight: 0,
  coarsePointer: false,
  portrait: false,
  logicalWidth: logicalWidth,
  logicalHeight: logicalHeight,
};
window.__moCreativeViewport = viewportState;

function publishViewportState() {
  const cssWidth = liveCssViewportWidth();
  const cssHeight = liveCssViewportHeight();
  const rect = canvasCssRect();
  viewportState.cssWidth = cssWidth;
  viewportState.cssHeight = cssHeight;
  viewportState.canvasWidth = rect.width;
  viewportState.canvasHeight = rect.height;
  viewportState.coarsePointer = coarsePointerMatches();
  viewportState.portrait = cssWidth < cssHeight;
  viewportState.logicalWidth = logicalWidth;
  viewportState.logicalHeight = logicalHeight;
}

function publishLogicalProperties() {
  const rootStyle = document.documentElement?.style;
  if (!rootStyle) {
    return;
  }
  rootStyle.setProperty("--mo-logical-width", `${logicalWidth}px`);
  rootStyle.setProperty("--mo-logical-height", `${logicalHeight}px`);
  rootStyle.setProperty(
    "--mo-logical-aspect",
    `${logicalWidth} / ${logicalHeight}`,
  );
}

function configureCanvas() {
  dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
  if (canvas) {
    canvas.width = Math.round(logicalWidth * dpr);
    canvas.height = Math.round(logicalHeight * dpr);
  }
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    // "high" forces expensive resampling on Canvas2D upscales; medium keeps
    // full-rate animation on software-rendered headless and low-end browsers.
    ctx.imageSmoothingQuality = "medium";
  }
  publishLogicalProperties();
  publishViewportState();
}

function colorChannel(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 0;
  }
  return Math.round(Math.max(0, Math.min(1, number)) * 255);
}

function observeCanvasRect() {
  if (!canvas || typeof ResizeObserver !== "function") {
    return;
  }
  resizeObserver ??= new ResizeObserver(() => publishViewportState());
  resizeObserver.observe(canvas);
}

function setLogicalSize(width, height) {
  const nextWidth = clampLogicalWidth(width);
  const nextHeight = clampLogicalHeight(height);
  if (nextWidth === logicalWidth && nextHeight === logicalHeight) {
    publishLogicalProperties();
    publishViewportState();
    return;
  }
  logicalWidth = nextWidth;
  logicalHeight = nextHeight;
  configureCanvas();
}

publishViewportState();

function colorChannels(r, g, b) {
  return `rgb(${colorChannel(r)},${colorChannel(g)},${colorChannel(b)})`;
}

function alpha(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

function fontStackFor(familyCode) {
  if (Number(familyCode) === 1) {
    return { name: "monospace", stack: MONOSPACE_FONT_STACK };
  }
  if (Number(familyCode) === 2) {
    return { name: "serif", stack: SERIF_FONT_STACK };
  }
  return { name: "system", stack: SYSTEM_FONT_STACK };
}

function textSize(value) {
  return boundedNumber(value, 1, 1, MAX_HOST_FONT_SIZE);
}

function normalizedFontWeight(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed === 0) {
    return 400;
  }
  return Math.max(100, Math.min(900, parsed));
}

function applyTextFont(fontSize, fontWeight, italic, familyCode) {
  const family = fontStackFor(familyCode);
  const style = Number(italic) ? "italic " : "";
  const weight = normalizedFontWeight(fontWeight);
  ctx.font = `${style}${weight} ${textSize(fontSize)}px ${family.stack}`;
  hostTextMetricsState.fontStack = family.name;
  return family;
}

function canvasLetterSpacingSupported() {
  return Boolean(ctx) && "letterSpacing" in ctx;
}

function setCanvasLetterSpacing(spacing) {
  const value = boundedNumber(
    spacing,
    0,
    -MAX_HOST_LETTER_SPACING,
    MAX_HOST_LETTER_SPACING,
  );
  if (canvasLetterSpacingSupported()) {
    ctx.letterSpacing = `${value}px`;
  }
  return value;
}

function measuredWidth(width) {
  return Number.isFinite(width) ? Math.max(0, width) : 0;
}

function measureTextWidth(value, spacing) {
  const letterSpacing = boundedNumber(
    spacing,
    0,
    -MAX_HOST_LETTER_SPACING,
    MAX_HOST_LETTER_SPACING,
  );
  if (letterSpacing === 0 || canvasLetterSpacingSupported()) {
    return measuredWidth(ctx.measureText(value).width);
  }
  const parts = Array.from(value);
  if (parts.length === 0) {
    return 0;
  }
  let width = 0;
  for (const part of parts) {
    width += measuredWidth(ctx.measureText(part).width);
  }
  width += Math.max(0, parts.length - 1) * letterSpacing;
  return measuredWidth(width);
}

function textMetricValues(fontSize) {
  const probe = ctx.measureText("Mg");
  const size = textSize(fontSize);
  const rawAscent = Number.isFinite(probe.fontBoundingBoxAscent)
    ? probe.fontBoundingBoxAscent
    : Number.isFinite(probe.actualBoundingBoxAscent)
      ? probe.actualBoundingBoxAscent
      : size * 0.8;
  const ascent = Math.max(0, finiteOr(rawAscent, 0));
  const rawDescent = Number.isFinite(probe.fontBoundingBoxDescent)
    ? probe.fontBoundingBoxDescent
    : Number.isFinite(probe.actualBoundingBoxDescent)
      ? probe.actualBoundingBoxDescent
      : size * 0.2;
  const descent = Math.max(0, finiteOr(rawDescent, 0));
  const rawLineGap = size * 1.2 - ascent - descent;
  const lineGap = Number.isFinite(rawLineGap) ? Math.max(0, rawLineGap) : 0;
  return { ascent, descent, lineGap };
}

function roundedRectPath(x, y, width, height, radius) {
  const px = finiteCoordinate(x);
  const py = finiteCoordinate(y);
  const pw = finiteCoordinate(width);
  const ph = finiteCoordinate(height);
  const pr = finiteCoordinate(radius);
  if (px === null || py === null || pw === null || ph === null || pr === null) {
    return false;
  }
  const maximum = Math.max(0, Math.min(Math.abs(pw), Math.abs(ph)) / 2);
  const r = Math.max(0, Math.min(pr, maximum));
  ctx.beginPath();
  currentPathInvalid = false;
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(px, py, pw, ph, r);
    return true;
  }
  ctx.moveTo(px + r, py);
  ctx.lineTo(px + pw - r, py);
  ctx.quadraticCurveTo(px + pw, py, px + pw, py + r);
  ctx.lineTo(px + pw, py + ph - r);
  ctx.quadraticCurveTo(px + pw, py + ph, px + pw - r, py + ph);
  ctx.lineTo(px + r, py + ph);
  ctx.quadraticCurveTo(px, py + ph, px, py + ph - r);
  ctx.lineTo(px, py + r);
  ctx.quadraticCurveTo(px, py, px + r, py);
  ctx.closePath();
  return true;
}

const strokeCaps = ["round", "square", "butt"];
const strokeJoins = ["miter", "bevel", "round"];
const horizontalAlignments = ["left", "center", "right"];
const verticalAlignments = ["top", "middle", "bottom", "alphabetic"];

function setStrokeStyle(r, g, b, a, lineWidth, cap, join) {
  ctx.strokeStyle = colorChannels(r, g, b);
  ctx.globalAlpha = alpha(a);
  ctx.lineWidth = normalizedStrokeWidth(lineWidth);
  ctx.lineCap = enumOption(cap, strokeCaps, "round");
  ctx.lineJoin = enumOption(join, strokeJoins, "miter");
}

const compositeModes = [
  "source-over",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "lighter",
  "difference",
  "exclusion",
  "hard-light",
  "soft-light",
  "color-dodge",
  "color-burn",
];

let audioContext = null;
let audioMaster = null;

function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === "suspended" && !lifecycleHidden()) {
      audioContext.resume().catch(() => {});
    }
    return audioContext;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor || lifecycleHidden()) {
    return null;
  }
  try {
    audioContext = new AudioCtor();
    audioMaster = audioContext.createGain();
    audioMaster.gain.value = 0.32;
    audioMaster.connect(audioContext.destination);
    if (audioContext.state === "suspended" && !lifecycleHidden()) {
      audioContext.resume().catch(() => {});
    }
  } catch {
    audioContext = null;
    audioMaster = null;
  }
  return audioContext;
}

function tone(
  context,
  start,
  frequency,
  duration,
  type,
  volume,
  endFrequency,
  destination = audioMaster,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(30, endFrequency),
      start + duration,
    );
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

function noiseBurst(
  context,
  start,
  duration,
  volume,
  cutoff,
  destination = audioMaster,
) {
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start(start);
}

const SCORE_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const SCORE_PATTERN = [0, 2, 4, 3, 1, 2, 5, 4, 0, 3, 2, 4, 1, 5, 3, 2];
const scoreState = {
  kind: ambientScoreKind,
  started: false,
  gain: 0,
  level: 0,
};
window.__moCreativeScore = scoreState;
let scoreMaster = null;
let scoreBus = null;
let scoreNextTime = 0;
let scoreStep = 0;
let scoreTimer = 0;

const scoreLifecycleState = {
  get pageHidden() {
    return pageHidden;
  },
  get pageHideSuspended() {
    return pageHideSuspended;
  },
  get hidden() {
    return lifecycleHidden();
  },
  get timerActive() {
    return scoreTimer !== 0;
  },
  get contextState() {
    const state = audioContext?.state;
    return state === "running" || state === "suspended" || state === "closed"
      ? state
      : "none";
  },
  get started() {
    return scoreState.started;
  },
};
window.__moCreativeScoreLifecycle = scoreLifecycleState;

function stopScoreTimer() {
  if (scoreTimer) {
    try {
      window.clearInterval(scoreTimer);
    } catch {}
    scoreTimer = 0;
  }
}

function pauseScoreForLifecycle() {
  stopScoreTimer();
  scoreNextTime = 0;
  if (audioContext?.state === "running") {
    try {
      audioContext.suspend().catch(() => {});
    } catch {}
  }
}

function resumeScoreForLifecycle() {
  if (!scoreState.started || lifecycleHidden()) {
    return;
  }
  const state = audioContext?.state;
  if (state === "closed") {
    return;
  }
  if (state === "suspended") {
    try {
      audioContext.resume().catch(() => {});
    } catch {}
  }
  if (!scoreTimer) {
    scoreTimer = window.setInterval(scheduleAmbientScore, 250);
  }
}

function ensureScoreBus(context) {
  if (scoreMaster) {
    return true;
  }
  scoreMaster = context.createGain();
  scoreMaster.gain.value = 0.0001;
  scoreMaster.connect(audioMaster);
  scoreBus = context.createGain();
  scoreBus.gain.value = 0.7;
  scoreBus.connect(scoreMaster);
  const droneFilter = context.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 270;
  droneFilter.Q.value = 0.6;
  droneFilter.connect(scoreBus);
  for (const [frequency, detune, type, volume] of [
    [73.42, -7, "sine", 0.020],
    [110, 5, "sine", 0.012],
    [146.83, 0, "triangle", 0.008],
  ]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    gain.gain.value = volume;
    oscillator.connect(gain);
    gain.connect(droneFilter);
    oscillator.start();
  }
  return true;
}

function scoreIntensity() {
  const state = window[gameStateKey];
  if (!state || typeof state !== "object" || state.muted) {
    return 0;
  }
  const explicit = Number(state.music_level);
  if (Number.isFinite(explicit)) {
    return Math.max(0, Math.min(1, explicit));
  }
  return 0.4;
}

function scheduleScoreStep(context, start, step, level) {
  if (!scoreBus) {
    return;
  }
  const bar = step % 16;
  if (step % 2 === 0) {
    const note = SCORE_NOTES[SCORE_PATTERN[(step / 2) % 16]];
    tone(context, start, note, 0.38, "triangle", 0.024 * level, note, scoreBus);
    if (step % 8 === 0) {
      tone(
        context,
        start,
        note * 2,
        0.22,
        "sine",
        0.012 * level,
        note,
        scoreBus,
      );
    }
  }
  if (level > 0.6 && (bar === 0 || bar === 4 || bar === 8 || bar === 12)) {
    tone(context, start, 58, 0.24, "sine", 0.055 * level, 38, scoreBus);
    tone(context, start, 112, 0.1, "triangle", 0.018 * level, 72, scoreBus);
  }
  if (level > 0.72 && bar % 4 === 2) {
    noiseBurst(context, start, 0.045, 0.012 * level, 1900, scoreBus);
  }
  if (level > 0.95 && step % 16 === 0) {
    tone(context, start, 73.42, 0.95, "sine", 0.05, 49, scoreBus);
  }
}

function scheduleAmbientScore() {
  if (
    lifecycleHidden() ||
    !audioContext ||
    !scoreBus ||
    audioContext.state !== "running"
  ) {
    return;
  }
  const level = scoreIntensity();
  scoreState.level = level;
  scoreState.gain = level;
  const now = audioContext.currentTime;
  scoreBus.gain.setTargetAtTime(
    level <= 0 ? 0.0001 : 0.35 + level * 0.65,
    now,
    0.28,
  );
  if (level <= 0) {
    scoreNextTime = now + 0.1;
    return;
  }
  if (scoreNextTime < now) {
    scoreNextTime = now + 0.05;
  }
  while (scoreNextTime < now + 0.8) {
    scheduleScoreStep(audioContext, scoreNextTime, scoreStep, level);
    scoreStep += 1;
    scoreNextTime += 0.48;
  }
}

function startAmbientScore() {
  if (!ambientScoreKind || scoreState.started || lifecycleHidden()) {
    return;
  }
  const context = ensureAudio();
  if (!context || !audioMaster || !ensureScoreBus(context)) {
    return;
  }
  scoreState.started = true;
  scoreNextTime = context.currentTime + 0.14;
  scoreMaster.gain.setValueAtTime(0.0001, context.currentTime);
  scoreMaster.gain.exponentialRampToValueAtTime(
    0.2,
    context.currentTime + 0.9,
  );
  if (!scoreTimer) {
    scoreTimer = window.setInterval(scheduleAmbientScore, 250);
  }
}

if (ambientScoreKind) {
  for (const type of ["pointerdown", "keydown"]) {
    window.addEventListener(type, startAmbientScore, {
      capture: true,
      passive: true,
      signal: lifecycleController.signal,
    });
  }
}

function playCue(kind) {
  if (lifecycleHidden()) {
    return;
  }
  const context = ensureAudio();
  if (!context || !audioMaster) {
    return;
  }
  const start = context.currentTime + 0.006;
  switch (kind) {
    case 0:
      tone(context, start, 520, 0.045, "triangle", 0.035);
      break;
    case 1:
      tone(context, start, 660, 0.07, "triangle", 0.05);
      tone(context, start + 0.055, 880, 0.09, "triangle", 0.045);
      break;
    case 2:
      tone(context, start, 523, 0.08, "sine", 0.06);
      tone(context, start + 0.07, 659, 0.08, "sine", 0.055);
      tone(context, start + 0.14, 784, 0.14, "sine", 0.05);
      break;
    case 3:
      noiseBurst(context, start, 0.16, 0.10, 900);
      tone(context, start, 120, 0.20, "sawtooth", 0.07, 70);
      break;
    case 4:
      tone(context, start, 523, 0.10, "sine", 0.06);
      tone(context, start + 0.09, 659, 0.10, "sine", 0.06);
      tone(context, start + 0.18, 784, 0.11, "sine", 0.06);
      tone(context, start + 0.29, 1047, 0.22, "sine", 0.055);
      break;
    case 5:
      tone(context, start, 220, 0.18, "sawtooth", 0.07, 150);
      tone(context, start + 0.16, 165, 0.28, "sawtooth", 0.06, 110);
      break;
    case 6:
      tone(context, start, 784, 0.09, "sine", 0.055);
      tone(context, start + 0.08, 988, 0.13, "sine", 0.05);
      tone(context, start + 0.18, 1175, 0.18, "sine", 0.045);
      break;
    case 7:
      tone(context, start, 880, 0.34, "sine", 0.07, 330);
      break;
    case 8:
      tone(context, start, 392, 0.11, "triangle", 0.055);
      tone(context, start + 0.1, 523, 0.18, "triangle", 0.05);
      break;
    case 9:
      tone(context, start, 620, 0.06, "triangle", 0.04);
      tone(context, start + 0.05, 760, 0.08, "triangle", 0.035);
      break;
    case 10:
      tone(context, start, 190, 0.14, "square", 0.045, 130);
      break;
    case 11:
      tone(context, start, 740, 0.07, "triangle", 0.055);
      tone(context, start + 0.06, 987, 0.08, "triangle", 0.05);
      tone(context, start + 0.13, 1318, 0.14, "sine", 0.045);
      break;
    default:
      break;
  }
}

const LOCAL_DATE_FALLBACK = 19700101;

function localDateKey() {
  try {
    const now = new Date();
    const year = now?.getFullYear?.();
    const month = now?.getMonth?.();
    const day = now?.getDate?.();
    if (
      !Number.isInteger(year) ||
      !Number.isInteger(month) ||
      !Number.isInteger(day) ||
      year < 1970 ||
      year > 9999 ||
      month < 0 ||
      month > 11 ||
      day < 1 ||
      day > 31
    ) {
      return LOCAL_DATE_FALLBACK;
    }
    return year * 10000 + (month + 1) * 100 + day;
  } catch {
    return LOCAL_DATE_FALLBACK;
  }
}

const canvasImports = {
  begin_frame(_width, _height) {
    if (!ctx) {
      return;
    }
    const fallbackWidth = Math.round(logicalWidth * dpr);
    const fallbackHeight = Math.round(logicalHeight * dpr);
    const clearWidth = safeFrameDimension(canvas?.width, fallbackWidth);
    const clearHeight = safeFrameDimension(canvas?.height, fallbackHeight);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (canvasLetterSpacingSupported()) {
      ctx.letterSpacing = "0px";
    }
    ctx.clearRect(0, 0, clearWidth, clearHeight);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  end_frame() {},

  publish_text(handle) {
    const value = textHandleValue(handle);
    textHandles.delete(handle);
    if (value === undefined) {
      return;
    }
    try {
      window[gameStateKey] = JSON.parse(value);
    } catch (error) {
      console.error("publish_state: invalid JSON", error);
      window[gameStateKey] = value;
    }
    syncCommandDeck();
  },

  announce_text(handle) {
    const value = textHandleValue(handle);
    textHandles.delete(handle);
    if (!liveRegion || value === undefined) {
      return;
    }
    liveRegion.textContent = value;
  },

  prefers_reduced_motion() {
    return reduceMotionMedia?.matches ? 1 : 0;
  },

  viewport_css_width() {
    return liveCssViewportWidth();
  },

  viewport_css_height() {
    return liveCssViewportHeight();
  },

  canvas_css_width() {
    return canvasCssRect().width;
  },

  canvas_css_height() {
    return canvasCssRect().height;
  },

  coarse_pointer() {
    return coarsePointerMatches() ? 1 : 0;
  },

  local_date_key() {
    return localDateKey();
  },

  set_logical_size(width, height) {
    setLogicalSize(width, height);
  },

  play_sound(kind) {
    playCue(Number(kind) || 0);
  },

  storage_get(key, fallback) {
    try {
      const raw = window.localStorage.getItem(
        `moCreative:${stateKey}:${Number(key) || 0}`,
      );
      if (raw === null) {
        return fallback;
      }
      const value = Number(raw);
      return Number.isFinite(value) ? value : fallback;
    } catch {
      return fallback;
    }
  },

  storage_set(key, value) {
    try {
      window.localStorage.setItem(
        `moCreative:${stateKey}:${Number(key) || 0}`,
        String(Number(value) || 0),
      );
    } catch {
      // Storage can be disabled by privacy settings; records are optional.
    }
  },

  set_transform(a, b, c, d, tx, ty) {
    const pa = finiteTransformComponent(a);
    const pb = finiteTransformComponent(b);
    const pc = finiteTransformComponent(c);
    const pd = finiteTransformComponent(d);
    const ptx = finiteTransformComponent(tx);
    const pty = finiteTransformComponent(ty);
    if (
      pa === null ||
      pb === null ||
      pc === null ||
      pd === null ||
      ptx === null ||
      pty === null
    ) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    const sa = pa * dpr;
    const sb = pb * dpr;
    const sc = pc * dpr;
    const sd = pd * dpr;
    const stx = ptx * dpr;
    const sty = pty * dpr;
    if (
      !Number.isFinite(sa) ||
      !Number.isFinite(sb) ||
      !Number.isFinite(sc) ||
      !Number.isFinite(sd) ||
      !Number.isFinite(stx) ||
      !Number.isFinite(sty)
    ) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    ctx.setTransform(sa, sb, sc, sd, stx, sty);
  },

  save() {
    ctx.save();
  },

  restore() {
    ctx.restore();
  },

  fill_rect(x, y, width, height, r, g, b, a) {
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    const pw = finiteCoordinate(width);
    const ph = finiteCoordinate(height);
    if (px === null || py === null || pw === null || ph === null) {
      return;
    }
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fillRect(px, py, pw, ph);
  },

  fill_rounded_rect(x, y, width, height, radius, r, g, b, a) {
    if (!roundedRectPath(x, y, width, height, radius)) {
      return;
    }
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fill();
  },

  stroke_rounded_rect(x, y, width, height, radius, widthOfStroke, r, g, b, a) {
    if (!roundedRectPath(x, y, width, height, radius)) {
      return;
    }
    setStrokeStyle(r, g, b, a, widthOfStroke, 0, 0);
    ctx.stroke();
  },

  clear_rect(x, y, width, height) {
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    const pw = finiteCoordinate(width);
    const ph = finiteCoordinate(height);
    if (px === null || py === null || pw === null || ph === null) {
      return;
    }
    ctx.clearRect(px, py, pw, ph);
  },

  begin_image(width, height) {
    const imageWidth = Number(width);
    const imageHeight = Number(height);
    if (
      !Number.isInteger(imageWidth) ||
      !Number.isInteger(imageHeight) ||
      imageWidth <= 0 ||
      imageHeight <= 0
    ) {
      return 0;
    }
    const byteLength = imageWidth * imageHeight * 4;
    if (!Number.isSafeInteger(byteLength) || byteLength > MAX_HOST_IMAGE_BYTES) {
      return 0;
    }
    const handle = nextImageHandle++;
    let entry = reusableImage;
    reusableImage = null;
    if (entry?.width !== imageWidth || entry?.height !== imageHeight) {
      entry = null;
    }
    if (entry) {
      entry.data.fill(0);
      entry.ready = false;
      entry.key = "";
    } else {
      let imageData;
      try {
        imageData = new ImageData(imageWidth, imageHeight);
      } catch (error) {
        console.error(`begin_image: ${imageWidth}x${imageHeight} RGBA allocation failed`, error);
        return 0;
      }
      const storage = imageStorageFrom(imageData);
      entry = {
        width: imageData.width,
        height: imageData.height,
        data: storage.data,
        imageData,
        length: storage.length,
        view: storage.view,
        wordView: storage.wordView,
      };
    }
    imageHandles.set(handle, entry);
    return handle;
  },

  begin_cached_image(width, height, digestHi, digestLo) {
    const imageWidth = Number(width);
    const imageHeight = Number(height);
    if (
      !Number.isInteger(imageWidth) ||
      !Number.isInteger(imageHeight) ||
      imageWidth <= 0 ||
      imageHeight <= 0
    ) {
      return 0;
    }
    const byteLength = imageWidth * imageHeight * 4;
    if (!Number.isSafeInteger(byteLength) || byteLength > MAX_HOST_IMAGE_BYTES) {
      return 0;
    }
    const key =
      `${imageWidth}x${imageHeight}:` +
      `${digestHi >>> 0}:${digestLo >>> 0}`;
    const cached = imageContentCache.get(key);
    if (cached) {
      cached.lastUsed = ++imageUseClock;
      imageCacheStats.hits += 1;
      return cached.handle;
    }
    if (byteLength > MAX_CACHED_IMAGE_BYTES) {
      let entry = reusableImage;
      reusableImage = null;
      if (
        entry?.width !== imageWidth ||
        entry?.height !== imageHeight ||
        !entry.imageData ||
        !entry.context
      ) {
        entry = createImageEntry(imageWidth, imageHeight);
      } else {
        entry.data.fill(0);
      }
      if (!entry) {
        return 0;
      }
      const handle = nextImageHandle++;
      entry.handle = handle;
      entry.lastUsed = ++imageUseClock;
      entry.ready = false;
      entry.key = "";
      imageHandles.set(handle, entry);
      return handle;
    }
    const entry = acquireImageEntry(imageWidth, imageHeight);
    if (!entry) {
      return 0;
    }
    const handle = nextImageHandle++;
    entry.ready = false;
    entry.key = key;
    entry.handle = handle;
    entry.lastUsed = ++imageUseClock;
    imageHandles.set(handle, entry);
    imageContentCache.set(key, entry);
    cachedImageBytes += entry.length;
    evictImageEntries(entry);
    syncImageCacheStats();
    return handle;
  },

  cached_image_ready(handle) {
    return imageHandles.get(handle)?.ready ? 1 : 0;
  },

  commit_cached_image(handle) {
    const entry = imageHandles.get(handle);
    if (!entry || !entry.context) {
      return;
    }
    try {
      entry.context.putImageData(entry.imageData, 0, 0);
      entry.ready = true;
      imageCacheStats.uploads += 1;
    } catch (error) {
      entry.ready = false;
      console.error("commit_cached_image: RGBA upload failed", error);
    }
  },

  image_chunk(handle, chunk, w0, w1, w2, w3, w4, w5, w6, w7) {
    const entry = imageHandles.get(handle);
    if (!entry) {
      return;
    }
    const chunkIndex = Number(chunk);
    const base = chunkIndex * 32;
    if (
      !Number.isSafeInteger(chunkIndex) ||
      chunkIndex < 0 ||
      !Number.isSafeInteger(base) ||
      base >= entry.length
    ) {
      return;
    }
    const view = entry.view;
    if (base + 32 <= entry.length) {
      const wordView = entry.wordView;
      if (wordView) {
        const wordBase = chunkIndex * 8;
        wordView[wordBase] = w0 | 0;
        wordView[wordBase + 1] = w1 | 0;
        wordView[wordBase + 2] = w2 | 0;
        wordView[wordBase + 3] = w3 | 0;
        wordView[wordBase + 4] = w4 | 0;
        wordView[wordBase + 5] = w5 | 0;
        wordView[wordBase + 6] = w6 | 0;
        wordView[wordBase + 7] = w7 | 0;
      } else {
        view.setInt32(base, w0 | 0, true);
        view.setInt32(base + 4, w1 | 0, true);
        view.setInt32(base + 8, w2 | 0, true);
        view.setInt32(base + 12, w3 | 0, true);
        view.setInt32(base + 16, w4 | 0, true);
        view.setInt32(base + 20, w5 | 0, true);
        view.setInt32(base + 24, w6 | 0, true);
        view.setInt32(base + 28, w7 | 0, true);
      }
    } else {
      const words = [w0, w1, w2, w3, w4, w5, w6, w7];
      for (let index = 0; index < words.length; index += 1) {
        const offset = base + index * 4;
        if (offset + 4 <= entry.length) {
          view.setInt32(offset, words[index] | 0, true);
        }
      }
    }
  },

  draw_image(handle, x, y, width, height, opacity, hasTint, tr, tg, tb, ta) {
    const entry = imageHandles.get(handle);
    const drawX = finiteCoordinate(x);
    const drawY = finiteCoordinate(y);
    const drawWidth = finiteCoordinate(width);
    const drawHeight = finiteCoordinate(height);
    if (
      !entry ||
      drawX === null ||
      drawY === null ||
      drawWidth === null ||
      drawHeight === null ||
      drawWidth <= 0 ||
      drawHeight <= 0
    ) {
      return;
    }
    let source = entry.ready ? entry.canvas : null;
    if (!source) {
      imageScratch.width = entry.width;
      imageScratch.height = entry.height;
      imageScratchContext.putImageData(entry.imageData, 0, 0);
      source = imageScratch;
    }
    if (Number(hasTint)) {
      imageTintScratch.width = entry.width;
      imageTintScratch.height = entry.height;
      imageTintContext.clearRect(0, 0, entry.width, entry.height);
      imageTintContext.drawImage(source, 0, 0);
      imageTintContext.globalCompositeOperation = "multiply";
      imageTintContext.globalAlpha = alpha(ta);
      imageTintContext.fillStyle = colorChannels(tr, tg, tb);
      imageTintContext.fillRect(0, 0, entry.width, entry.height);
      imageTintContext.globalCompositeOperation = "destination-in";
      imageTintContext.globalAlpha = 1;
      imageTintContext.drawImage(source, 0, 0);
      imageTintContext.globalCompositeOperation = "source-over";
      source = imageTintScratch;
    }
    ctx.save();
    ctx.globalAlpha = alpha(opacity);
    ctx.drawImage(source, drawX, drawY, drawWidth, drawHeight);
    ctx.restore();
  },

  end_image(handle) {
    const entry = imageHandles.get(handle);
    if (!entry) {
      return;
    }
    imageHandles.delete(handle);
    if (entry.key) {
      imageContentCache.delete(entry.key);
      cachedImageBytes -= entry.length;
      entry.key = "";
      entry.ready = false;
      syncImageCacheStats();
    }
    reusableImage = entry;
  },

  release_image(handle) {
    const entry = imageHandles.get(handle);
    if (!entry || entry.key) {
      return;
    }
    imageHandles.delete(handle);
    entry.ready = false;
    reusableImage = entry;
  },

  begin_path() {
    ctx.beginPath();
    currentPathInvalid = false;
  },

  path_move_to(x, y) {
    if (currentPathInvalid) {
      return;
    }
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    if (px === null || py === null) {
      currentPathInvalid = true;
      return;
    }
    ctx.moveTo(px, py);
  },

  path_line_to(x, y) {
    if (currentPathInvalid) {
      return;
    }
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    if (px === null || py === null) {
      currentPathInvalid = true;
      return;
    }
    ctx.lineTo(px, py);
  },

  path_quad_to(cx, cy, x, y) {
    if (currentPathInvalid) {
      return;
    }
    const pcx = finiteCoordinate(cx);
    const pcy = finiteCoordinate(cy);
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    if (pcx === null || pcy === null || px === null || py === null) {
      currentPathInvalid = true;
      return;
    }
    ctx.quadraticCurveTo(pcx, pcy, px, py);
  },

  path_cubic_to(c1x, c1y, c2x, c2y, x, y) {
    if (currentPathInvalid) {
      return;
    }
    const pc1x = finiteCoordinate(c1x);
    const pc1y = finiteCoordinate(c1y);
    const pc2x = finiteCoordinate(c2x);
    const pc2y = finiteCoordinate(c2y);
    const px = finiteCoordinate(x);
    const py = finiteCoordinate(y);
    if (
      pc1x === null ||
      pc1y === null ||
      pc2x === null ||
      pc2y === null ||
      px === null ||
      py === null
    ) {
      currentPathInvalid = true;
      return;
    }
    ctx.bezierCurveTo(pc1x, pc1y, pc2x, pc2y, px, py);
  },

  path_close() {
    if (currentPathInvalid) {
      return;
    }
    ctx.closePath();
  },

  fill_path(r, g, b, a) {
    if (currentPathInvalid) {
      return;
    }
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fill();
  },

  stroke_path(r, g, b, a, strokeWidth, cap, join) {
    if (currentPathInvalid) {
      return;
    }
    setStrokeStyle(r, g, b, a, strokeWidth, cap, join);
    ctx.stroke();
  },

  clip_path() {
    ctx.save();
    if (currentPathInvalid) {
      ctx.beginPath();
      ctx.clip();
      currentPathInvalid = false;
      return;
    }
    ctx.clip();
  },

  clip_end() {
    ctx.restore();
  },

  begin_text() {
    const handle = nextTextHandle++;
    textHandles.set(handle, {
      parts: [],
      value: "",
      joinedLength: 0,
      widthMeasureCalls: 0,
    });
    return handle;
  },

  text_append(handle, codePoint) {
    const entry = textHandles.get(handle);
    const value = Number(codePoint);
    if (
      entry === undefined ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 0x10ffff ||
      (value >= 0xd800 && value <= 0xdfff)
    ) {
      return;
    }
    entry.parts.push(String.fromCodePoint(value));
    hostTextMetricsState.appendedCodePoints += 1;
  },

  measure_text(
    handle,
    fontSize,
    fontWeight,
    italic,
    familyCode,
    letterSpacing,
    field,
  ) {
    const entry = textHandles.get(handle);
    const value = textHandleValue(handle) ?? "";
    applyTextFont(fontSize, fontWeight, italic, familyCode);
    const spacing = setCanvasLetterSpacing(letterSpacing);
    let result = 0;
    const fieldNumber = Number(field);
    if (fieldNumber === 0) {
      result = measureTextWidth(value, spacing);
      hostTextMetricsState.lastWidth = result;
    } else {
      const metrics = textMetricValues(fontSize);
      if (fieldNumber === 1) result = metrics.ascent;
      if (fieldNumber === 2) result = metrics.descent;
      if (fieldNumber === 3) result = metrics.lineGap;
    }
    if (entry !== undefined) {
      if (fieldNumber === 0) {
        if (entry.widthMeasureCalls > 0) {
          hostTextMetricsState.incrementalMeasureReuses += 1;
        }
        entry.widthMeasureCalls += 1;
        hostTextMetricsState.measuredCharacters += value.length;
      }
    }
    hostTextMetricsState.calls += 1;
    hostTextMetricsState.letterSpacingApi = canvasLetterSpacingSupported()
      ? "canvas2d"
      : "manual-per-glyph";
    return Number.isFinite(result) ? result : 0;
  },

  end_text(handle) {
    textHandles.delete(handle);
  },

  fill_text(
    handle,
    x,
    y,
    r,
    g,
    b,
    a,
    fontSize,
    fontWeight,
    italic,
    familyCode,
    alignH,
    alignV,
    hasStroke,
    sr,
    sg,
    sb,
    sa,
    strokeWidth,
    letterSpacing,
  ) {
    const value = textHandleValue(handle) ?? "";
    textHandles.delete(handle);
    if (value.length === 0) {
      return;
    }
    const drawX = finiteCoordinate(x);
    const drawY = finiteCoordinate(y);
    if (drawX === null || drawY === null) {
      return;
    }
    applyTextFont(fontSize, fontWeight, italic, familyCode);
    const spacing = setCanvasLetterSpacing(letterSpacing);
    const alignHIndex = safeEnumIndex(alignH, horizontalAlignments.length);
    ctx.textAlign =
      alignHIndex === null ? "left" : horizontalAlignments[alignHIndex];
    ctx.textBaseline = enumOption(
      alignV,
      verticalAlignments,
      "alphabetic",
    );
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    const manualSpacing = spacing !== 0 && !canvasLetterSpacingSupported();
    if (manualSpacing) {
      const total = measureTextWidth(value, spacing);
      let cursor =
        drawX -
        (alignHIndex === 1 ? total / 2 : alignHIndex === 2 ? total : 0);
      ctx.textAlign = "left";
      for (const part of Array.from(value)) {
        ctx.fillText(part, cursor, drawY);
        cursor += measuredWidth(ctx.measureText(part).width) + spacing;
      }
      if (Number(hasStroke)) {
        setStrokeStyle(sr, sg, sb, sa, strokeWidth, 0, 0);
        cursor =
          drawX -
          (alignHIndex === 1 ? total / 2 : alignHIndex === 2 ? total : 0);
        for (const part of Array.from(value)) {
          ctx.strokeText(part, cursor, drawY);
          cursor += measuredWidth(ctx.measureText(part).width) + spacing;
        }
      }
    } else {
      ctx.fillText(value, drawX, drawY);
      if (Number(hasStroke)) {
        setStrokeStyle(sr, sg, sb, sa, strokeWidth, 0, 0);
        ctx.strokeText(value, drawX, drawY);
      }
    }
  },

  set_blend_mode(mode) {
    ctx.globalCompositeOperation =
      enumOption(mode, compositeModes, "source-over");
  },

  set_smoothing(enabled) {
    ctx.imageSmoothingEnabled = Boolean(Number(enabled));
  },
};

function abiViewportSnapshot() {
  const cssWidth = canvasImports.viewport_css_width();
  const cssHeight = canvasImports.viewport_css_height();
  return {
    cssWidth,
    cssHeight,
    canvasWidth: canvasImports.canvas_css_width(),
    canvasHeight: canvasImports.canvas_css_height(),
    coarsePointer: canvasImports.coarse_pointer() === 1,
    portrait: cssWidth < cssHeight,
  };
}

function localPoint(event) {
  if (!canvas || typeof canvas.getBoundingClientRect !== "function") {
    return null;
  }
  let rect;
  try {
    rect = canvas.getBoundingClientRect();
  } catch {
    return null;
  }
  const clientX = Number(event?.clientX);
  const clientY = Number(event?.clientY);
  if (
    !rect ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return null;
  }
  const x = ((clientX - rect.left) / rect.width) * logicalWidth;
  const y = ((clientY - rect.top) / rect.height) * logicalHeight;
  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

function notifyInput() {
  window.__moCreativeInputHook?.();
  window.dispatchEvent(new Event("mo-creative-input"));
}

const KEY_CODES = {
  Enter: 13,
  ShiftLeft: 16,
  ShiftRight: 16,
  Escape: 27,
  Space: 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  KeyA: 65,
  KeyD: 68,
  KeyN: 78,
  KeyP: 80,
  KeyR: 82,
  KeyS: 83,
  KeyW: 87,
};

function keyCodeFor(event) {
  const code = Number(event.keyCode);
  if (Number.isInteger(code) && code > 0) {
    return code;
  }
  if (event.code?.startsWith("Digit")) {
    const digit = Number(event.code.slice(5));
    if (
      event.code.length === 6 &&
      Number.isInteger(digit) &&
      digit >= 0 &&
      digit <= 9
    ) {
      return 48 + digit;
    }
  }
  return KEY_CODES[event.code] ?? 0;
}

function modifierMask(event) {
  return (
    (event.shiftKey ? 1 : 0) |
    (event.ctrlKey ? 2 : 0) |
    (event.altKey ? 4 : 0) |
    (event.metaKey ? 8 : 0)
  );
}

function forwardKey(event, down) {
  const target = event.target;
  if (
    target !== canvas &&
    target !== document.body &&
    target !== document.documentElement &&
    target !== window
  ) {
    return;
  }
  const code = keyCodeFor(event);
  if (code === 0) {
    return;
  }
  if (down && event.repeat) {
    if (consumedKeys.has(code)) {
      event.preventDefault();
    }
    return;
  }
  const consumed = instance?.exports.runtime_key?.(code, modifierMask(event), down ? 1 : 0) === 1;
  if (consumed) {
    event.preventDefault();
    if (down) {
      consumedKeys.add(code);
    } else {
      consumedKeys.delete(code);
    }
  } else if (
    down &&
    !window.__moCreativeOwnsMotionKeys &&
    (code === 32 || code === 80)
  ) {
    event.preventDefault();
    setMotionPaused(!motionPaused);
  }
  notifyInput();
}

function bindInput() {
  const options = { signal: lifecycleController.signal };
  canvas.addEventListener(
    "pointermove",
    event => {
      if (
        (activePointerId !== null && event.pointerId !== activePointerId) ||
        event.isPrimary === false
      ) {
        return;
      }
      const point = localPoint(event);
      if (!point) {
        return;
      }
      const [x, y] = point;
      instance?.exports.runtime_pointer_move?.(x, y);
      notifyInput();
    },
    options,
  );

  canvas.addEventListener(
    "pointerdown",
    event => {
      if (
        event.isPrimary === false ||
        event.button !== 0 ||
        activePointerId !== null
      ) {
        return;
      }
      const point = localPoint(event);
      if (!point) {
        return;
      }
      activePointerId = event.pointerId;
      canvas.focus({ preventScroll: true });
      event.preventDefault();
      try {
        canvas.setPointerCapture?.(event.pointerId);
      } catch {}
      const [x, y] = point;
      instance?.exports.runtime_pointer_down?.(x, y);
      notifyInput();
    },
    options,
  );

  window.addEventListener(
    "pointerup",
    event => {
      if (event.pointerId !== activePointerId) {
        return;
      }
      activePointerId = null;
      const point = localPoint(event);
      if (point) {
        const [x, y] = point;
        instance?.exports.runtime_pointer_up?.(x, y);
      } else {
        instance?.exports.runtime_pointer_cancel?.();
      }
      notifyInput();
    },
    options,
  );

  window.addEventListener(
    "pointercancel",
    event => {
      if (event.pointerId !== activePointerId) {
        return;
      }
      activePointerId = null;
      instance?.exports.runtime_pointer_cancel?.();
      notifyInput();
    },
    options,
  );

  canvas.addEventListener(
    "pointerleave",
    event => {
      if (event.pointerId !== activePointerId && event.buttons === 0) {
        instance?.exports.runtime_pointer_cancel?.();
        notifyInput();
      }
    },
    options,
  );

  canvas.addEventListener("contextmenu", event => event.preventDefault(), options);
  window.addEventListener("keydown", event => forwardKey(event, true), options);
  window.addEventListener("keyup", event => forwardKey(event, false), options);
  window.addEventListener(
    "blur",
    () => {
      consumedKeys.clear();
      activePointerId = null;
      instance?.exports.runtime_blur?.();
      notifyInput();
    },
    options,
  );

  canvas.addEventListener(
    "wheel",
    event => {
      const consumed =
        instance?.exports.runtime_wheel?.(finiteOr(event.deltaY, 0)) === 1;
      if (consumed) {
        event.preventDefault();
      }
      notifyInput();
    },
    { passive: false, signal: lifecycleController.signal },
  );

  if (motionToggle) {
    motionToggle.addEventListener(
      "click",
      () => {
        setMotionPaused(!motionPaused);
      },
      options,
    );
  }
  reduceMotionMedia?.addEventListener?.(
    "change",
    event => {
      if (event.matches) {
        if (!motionPaused) {
          setMotionPaused(true, true);
        } else {
          publishMotionState(true);
        }
      } else if (motionPreferencePause && !runWhenReduced) {
        setMotionPaused(false);
      } else {
        motionPreferencePause = false;
        publishMotionState(false);
      }
    },
    options,
  );
}

function bindPageTools() {
  const toggle = document.querySelector("[data-fullscreen-toggle]");
  if (!toggle) {
    return;
  }
  const supported = Boolean(
    document.fullscreenEnabled &&
      document.documentElement.requestFullscreen,
  );
  if (!supported) {
    toggle.hidden = true;
    return;
  }
  const options = { signal: lifecycleController.signal };
  const sync = () => {
    const active = Boolean(document.fullscreenElement);
    toggle.textContent = active ? "退出全屏" : "全屏";
    toggle.setAttribute("aria-pressed", String(active));
  };
  toggle.addEventListener(
    "click",
    () => {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    },
    options,
  );
  document.addEventListener("fullscreenchange", sync, options);
  sync();
}

const commandDeckState = {
  commands: 0,
  last: -1,
  visible: [],
};
window.__moCreativeCommandDeck = commandDeckState;

function syncCommandDeck() {
  const deck = document.querySelector("[data-command-deck]");
  if (!deck) {
    return;
  }
  const state = window[gameStateKey];
  const screen =
    state && typeof state === "object" && typeof state.screen === "string"
      ? state.screen
      : "";
  const visible = [];
  for (const button of deck.querySelectorAll("button[data-command]")) {
    const screens = String(button.dataset.screens || "")
      .split(/\s+/)
      .filter(Boolean);
    button.hidden = screens.length > 0 && !screens.includes(screen);
    if (!button.hidden) {
      visible.push(button.textContent.trim());
    }
  }
  commandDeckState.visible = visible;
}

function bindCommandDeck() {
  const deck = document.querySelector("[data-command-deck]");
  if (!deck) {
    return;
  }
  deck.addEventListener(
    "click",
    event => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const button = target.closest("button[data-command]");
      if (
        !(button instanceof HTMLButtonElement) ||
        button.hidden ||
        button.disabled
      ) {
        return;
      }
      const command = Number(button.dataset.command);
      if (!Number.isInteger(command) || command < 0) {
        return;
      }
      const consumed = instance?.exports.runtime_command?.(command) === 1;
      if (consumed) {
        commandDeckState.commands += 1;
        commandDeckState.last = command;
        syncCommandDeck();
        notifyInput();
      }
    },
    { signal: lifecycleController.signal },
  );
  syncCommandDeck();
}

function bindLifecycle() {
  const options = { signal: lifecycleController.signal };
  observeCanvasRect();
  coarsePointerMedia?.addEventListener?.(
    "change",
    () => publishViewportState(),
    options,
  );
  window.visualViewport?.addEventListener?.(
    "resize",
    () => publishViewportState(),
    options,
  );
  window.addEventListener(
    "orientationchange",
    () => publishViewportState(),
    options,
  );
  window.addEventListener(
    "resize",
    () => {
      const next = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
      if (next !== dpr) {
        configureCanvas();
      } else {
        publishViewportState();
      }
    },
    options,
  );

  document.addEventListener(
    "visibilitychange",
    () => {
      pageHidden = Boolean(document.hidden);
      if (pageHidden) {
        pauseScoreForLifecycle();
        stopFrameLoop();
        instance?.exports.runtime_blur?.();
      } else {
        resumeScoreForLifecycle();
        if (!motionPaused || runWhenReduced) {
          startFrameLoop();
        }
      }
    },
    options,
  );

  window.addEventListener(
    "pagehide",
    event => {
      pageHideSuspended = true;
      pauseScoreForLifecycle();
      frameLoopStopped = true;
      stopFrameLoop();
      if (!event.persisted) lifecycleController.abort();
      if (!event.persisted) {
        resizeObserver?.disconnect();
        resizeObserver = null;
      }
      consumedKeys.clear();
      instance?.exports.runtime_blur?.();
      setState("hidden");
    },
    { signal: lifecycleController.signal },
  );

  window.addEventListener(
    "pageshow",
    event => {
      if (!event.persisted) {
        return;
      }
      pageHideSuspended = false;
      pageHidden = Boolean(document.hidden);
      frameLoopStopped = false;
      if (!motionPaused || runWhenReduced) {
        startFrameLoop();
      }
      observeCanvasRect();
      publishViewportState();
      setState("running");
      resumeScoreForLifecycle();
    },
    { signal: lifecycleController.signal },
  );
}

async function boot() {
  setState("loading");
  configureCanvas();
  if (!canvas || !ctx) {
    fail(new Error("#game canvas or 2D context is unavailable"));
    return;
  }
  bindInput();
  bindPageTools();
  bindCommandDeck();
  bindLifecycle();
  const response = await fetch("./app.wasm", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`app.wasm: ${response.status} ${response.statusText}`);
  }
  const bytes = await response.arrayBuffer();
  const result = await WebAssembly.instantiate(bytes, {
    moon_game_canvas: canvasImports,
  });
  instance = result.instance;
  instance.exports._start?.();
  window.__moCreativeRuntime = {
    instance,
    canvas,
    ctx,
    imports: canvasImports,
    localPoint,
    setState,
    setMotionPaused,
    startFrameLoop,
    setLogicalSize,
    viewport: abiViewportSnapshot,
    localDateKey,
    get exports() {
      return instance?.exports;
    },
  };
  for (const hook of readyHooks) {
    await hook({
      instance,
      canvas,
      ctx,
      setState,
      setMotionPaused,
      title,
    });
  }
  loading?.classList.add("is-hidden");
  if (!frameLoopStopped) {
    setState("running");
  }
  syncMotionControl();
  if ((!motionPaused || runWhenReduced) && !pageHidden && !frameLoopStopped) {
    startFrameLoop();
  }
}

setState("loading");
boot().catch(fail);
