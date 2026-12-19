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
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(minimum, Math.min(maximum, parsed));
}
const LOGICAL_WIDTH = boundedNumber(config.logicalWidth, 960, 320, 1920);
const LOGICAL_HEIGHT = boundedNumber(config.logicalHeight, 540, 240, 1920);
const MAX_DPR = boundedNumber(config.maxDpr, 2, 1, 2);
const runWhenReduced = config.runWhenReduced === "true";
const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const liveRegion = document.querySelector("#game-live");
const ctx = canvas.getContext("2d", {
  alpha: false,
  desynchronized: true,
});
const hostTextMetricsState = {
  engine: "Canvas2D measureText",
  calls: 0,
  fontStack: "system",
  letterSpacingApi: "letterSpacing" in ctx ? "canvas2d" : "manual-per-glyph",
  lastWidth: 0,
};
window.__moCreativeHostTextMetrics = hostTextMetricsState;

let dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
let instance = null;
let textHandles = new Map();
let nextTextHandle = 1;
let imageHandles = new Map();
let nextImageHandle = 1;
let reusableImage = null;
const MAX_HOST_IMAGE_BYTES = 64 * 1024 * 1024;
const MAX_CACHED_IMAGE_COUNT = 8;
const MAX_CACHED_IMAGE_BYTES = 32 * 1024 * 1024;
const MAX_FREE_IMAGE_COUNT = 4;
const MAX_FREE_IMAGE_BYTES = 4 * 1024 * 1024;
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
};
window.__moCreativeImageCacheStats = imageCacheStats;
const imageScratch = document.createElement("canvas");
const imageScratchContext = imageScratch.getContext("2d");
const imageTintScratch = document.createElement("canvas");
const imageTintContext = imageTintScratch.getContext("2d");
const readyHooks = [];
const frameHooks = [];
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const motionToggle = document.querySelector("[data-motion-toggle]");
const lifecycleController = new AbortController();
const consumedKeys = new Set();
let activePointerId = null;
let motionPaused = Boolean(reduceMotionMedia?.matches);
let frameLoopStarted = false;
let frameLoopStopped = false;
let pageHidden = Boolean(document.hidden);
let rafId = 0;
let lastFrameMs = -1;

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

function setMotionPaused(paused) {
  motionPaused = paused;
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
  return {
    width: imageData.width,
    height: imageData.height,
    data: imageData.data,
    imageData,
    length: imageData.data.length,
    view: new DataView(imageData.data.buffer),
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

function configureCanvas() {
  dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  // "high" forces expensive resampling on Canvas2D upscales; medium keeps
  // full-rate animation on software-rendered headless and low-end browsers.
  ctx.imageSmoothingQuality = "medium";
}

function colorChannels(r, g, b) {
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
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

function applyTextFont(fontSize, fontWeight, italic, familyCode) {
  const family = fontStackFor(familyCode);
  const style = Number(italic) ? "italic " : "";
  const weight = Math.max(100, Math.min(900, Number(fontWeight) || 400));
  ctx.font = `${style}${weight} ${Math.max(1, Number(fontSize) || 1)}px ${family.stack}`;
  hostTextMetricsState.fontStack = family.name;
  return family;
}

function canvasLetterSpacingSupported() {
  return "letterSpacing" in ctx;
}

function setCanvasLetterSpacing(spacing) {
  const value = Number.isFinite(Number(spacing)) ? Number(spacing) : 0;
  if (canvasLetterSpacingSupported()) {
    ctx.letterSpacing = `${value}px`;
  }
  return value;
}

function measureTextWidth(value, spacing) {
  const letterSpacing = Number.isFinite(Number(spacing)) ? Number(spacing) : 0;
  if (letterSpacing === 0 || canvasLetterSpacingSupported()) {
    return Math.max(0, ctx.measureText(value).width);
  }
  const parts = Array.from(value);
  if (parts.length === 0) {
    return 0;
  }
  let width = 0;
  for (const part of parts) {
    width += ctx.measureText(part).width;
  }
  return Math.max(0, width + Math.max(0, parts.length - 1) * letterSpacing);
}

function textMetricValues(fontSize) {
  const probe = ctx.measureText("Mg");
  const size = Math.max(1, Number(fontSize) || 1);
  const ascent = Math.max(
    0,
    Number.isFinite(probe.fontBoundingBoxAscent)
      ? probe.fontBoundingBoxAscent
      : Number.isFinite(probe.actualBoundingBoxAscent)
        ? probe.actualBoundingBoxAscent
        : size * 0.8,
  );
  const descent = Math.max(
    0,
    Number.isFinite(probe.fontBoundingBoxDescent)
      ? probe.fontBoundingBoxDescent
      : Number.isFinite(probe.actualBoundingBoxDescent)
        ? probe.actualBoundingBoxDescent
        : size * 0.2,
  );
  const lineGap = Math.max(0, size * 1.2 - ascent - descent);
  return { ascent, descent, lineGap };
}

function roundedRectPath(x, y, width, height, radius) {
  const maximum = Math.max(0, Math.min(Math.abs(width), Math.abs(height)) / 2);
  const r = Math.max(0, Math.min(radius, maximum));
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function setStrokeStyle(r, g, b, a, lineWidth, cap, join) {
  ctx.strokeStyle = colorChannels(r, g, b);
  ctx.globalAlpha = alpha(a);
  ctx.lineWidth = Math.max(0.01, Number(lineWidth) || 1);
  ctx.lineCap = ["round", "square", "butt"][Number(cap) || 0] || "round";
  ctx.lineJoin = ["miter", "bevel", "round"][Number(join) || 0] || "miter";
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
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(() => {});
    }
    return audioContext;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) {
    return null;
  }
  try {
    audioContext = new AudioCtor();
    audioMaster = audioContext.createGain();
    audioMaster.gain.value = 0.32;
    audioMaster.connect(audioContext.destination);
    if (audioContext.state === "suspended") {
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
  if (!audioContext || !scoreBus || audioContext.state !== "running") {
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
  if (!ambientScoreKind || scoreState.started) {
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
  scoreTimer = window.setInterval(scheduleAmbientScore, 250);
  window.addEventListener(
    "pagehide",
    () => {
      if (scoreTimer) {
        clearInterval(scoreTimer);
        scoreTimer = 0;
      }
    },
    { once: true },
  );
}

if (ambientScoreKind) {
  for (const type of ["pointerdown", "keydown"]) {
    window.addEventListener(type, startAmbientScore, {
      capture: true,
      passive: true,
    });
  }
}

function playCue(kind) {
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
    default:
      break;
  }
}

const canvasImports = {
  begin_frame(width, height) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (canvasLetterSpacingSupported()) {
      ctx.letterSpacing = "0px";
    }
    ctx.clearRect(0, 0, width * dpr, height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  end_frame() {},

  publish_text(handle) {
    const value = textHandles.get(handle);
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
    const value = textHandles.get(handle);
    textHandles.delete(handle);
    if (!liveRegion || value === undefined) {
      return;
    }
    liveRegion.textContent = value;
  },

  prefers_reduced_motion() {
    return reduceMotionMedia?.matches ? 1 : 0;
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
    ctx.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, tx * dpr, ty * dpr);
  },

  save() {
    ctx.save();
  },

  restore() {
    ctx.restore();
  },

  fill_rect(x, y, width, height, r, g, b, a) {
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fillRect(x, y, width, height);
  },

  fill_rounded_rect(x, y, width, height, radius, r, g, b, a) {
    roundedRectPath(x, y, width, height, radius);
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fill();
  },

  stroke_rounded_rect(x, y, width, height, radius, widthOfStroke, r, g, b, a) {
    roundedRectPath(x, y, width, height, radius);
    setStrokeStyle(r, g, b, a, widthOfStroke, 0, 0);
    ctx.stroke();
  },

  clear_rect(x, y, width, height) {
    ctx.clearRect(x, y, width, height);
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
    } else {
      let imageData;
      try {
        imageData = new ImageData(imageWidth, imageHeight);
      } catch (error) {
        console.error(`begin_image: ${imageWidth}x${imageHeight} RGBA allocation failed`, error);
        return 0;
      }
      entry = {
        width: imageData.width,
        height: imageData.height,
        data: imageData.data,
        imageData,
        length: imageData.data.length,
        view: new DataView(imageData.data.buffer),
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

  image_chunk(handle, chunk, ...words) {
    const entry = imageHandles.get(handle);
    if (!entry) {
      return;
    }
    const base = Number(chunk) * 32;
    if (!Number.isSafeInteger(base) || base < 0 || base >= entry.length) {
      return;
    }
    const view = entry.view;
    for (let index = 0; index < words.length; index += 1) {
      const offset = base + index * 4;
      if (offset + 4 <= entry.length) {
        view.setInt32(offset, words[index] | 0, true);
      }
    }
  },

  draw_image(handle, x, y, width, height, opacity, hasTint, tr, tg, tb, ta) {
    const entry = imageHandles.get(handle);
    if (!entry || width <= 0 || height <= 0) {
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
    ctx.drawImage(source, x, y, width, height);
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

  begin_path() {
    ctx.beginPath();
  },

  path_move_to(x, y) {
    ctx.moveTo(x, y);
  },

  path_line_to(x, y) {
    ctx.lineTo(x, y);
  },

  path_quad_to(cx, cy, x, y) {
    ctx.quadraticCurveTo(cx, cy, x, y);
  },

  path_cubic_to(c1x, c1y, c2x, c2y, x, y) {
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
  },

  path_close() {
    ctx.closePath();
  },

  fill_path(r, g, b, a) {
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    ctx.fill();
  },

  stroke_path(r, g, b, a, strokeWidth, cap, join) {
    setStrokeStyle(r, g, b, a, strokeWidth, cap, join);
    ctx.stroke();
  },

  clip_path() {
    ctx.save();
    ctx.clip();
  },

  clip_end() {
    ctx.restore();
  },

  begin_text() {
    const handle = nextTextHandle++;
    textHandles.set(handle, "");
    return handle;
  },

  text_append(handle, codePoint) {
    const value = textHandles.get(handle);
    if (value !== undefined) {
      textHandles.set(handle, value + String.fromCodePoint(Number(codePoint)));
    }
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
    const value = textHandles.get(handle) ?? "";
    applyTextFont(fontSize, fontWeight, italic, familyCode);
    const spacing = setCanvasLetterSpacing(letterSpacing);
    let result = 0;
    if (Number(field) === 0) {
      result = measureTextWidth(value, spacing);
      hostTextMetricsState.lastWidth = result;
    } else {
      const metrics = textMetricValues(fontSize);
      if (Number(field) === 1) result = metrics.ascent;
      if (Number(field) === 2) result = metrics.descent;
      if (Number(field) === 3) result = metrics.lineGap;
    }
    hostTextMetricsState.calls += 1;
    hostTextMetricsState.letterSpacingApi = canvasLetterSpacingSupported()
      ? "canvas2d"
      : "manual-per-glyph";
    return result;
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
    const value = textHandles.get(handle) ?? "";
    textHandles.delete(handle);
    if (value.length === 0) {
      return;
    }
    applyTextFont(fontSize, fontWeight, italic, familyCode);
    const spacing = setCanvasLetterSpacing(letterSpacing);
    ctx.textAlign = ["left", "center", "right"][Number(alignH) || 0] ?? "left";
    ctx.textBaseline =
      ["top", "middle", "bottom", "alphabetic"][Number(alignV) || 0] ??
      "alphabetic";
    ctx.fillStyle = colorChannels(r, g, b);
    ctx.globalAlpha = alpha(a);
    const manualSpacing = spacing !== 0 && !canvasLetterSpacingSupported();
    if (manualSpacing) {
      const total = measureTextWidth(value, spacing);
      let cursor =
        x -
        (Number(alignH) === 1 ? total / 2 : Number(alignH) === 2 ? total : 0);
      ctx.textAlign = "left";
      for (const part of Array.from(value)) {
        ctx.fillText(part, cursor, y);
        cursor += ctx.measureText(part).width + spacing;
      }
      if (Number(hasStroke)) {
        setStrokeStyle(sr, sg, sb, sa, strokeWidth, 0, 0);
        cursor =
          x -
          (Number(alignH) === 1 ? total / 2 : Number(alignH) === 2 ? total : 0);
        for (const part of Array.from(value)) {
          ctx.strokeText(part, cursor, y);
          cursor += ctx.measureText(part).width + spacing;
        }
      }
    } else {
      ctx.fillText(value, x, y);
      if (Number(hasStroke)) {
        setStrokeStyle(sr, sg, sb, sa, strokeWidth, 0, 0);
        ctx.strokeText(value, x, y);
      }
    }
  },

  set_blend_mode(mode) {
    ctx.globalCompositeOperation =
      compositeModes[Number(mode) || 0] ?? "source-over";
  },

  set_smoothing(enabled) {
    ctx.imageSmoothingEnabled = Boolean(Number(enabled));
  },
};

function localPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return [
    ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
    ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
  ];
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
    return 48 + Number(event.code.slice(5));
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
      const [x, y] = localPoint(event);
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
      activePointerId = event.pointerId;
      canvas.focus({ preventScroll: true });
      event.preventDefault();
      try {
        canvas.setPointerCapture?.(event.pointerId);
      } catch {}
      const [x, y] = localPoint(event);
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
      const [x, y] = localPoint(event);
      instance?.exports.runtime_pointer_up?.(x, y);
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
      const consumed = instance?.exports.runtime_wheel?.(event.deltaY) === 1;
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
        setMotionPaused(true);
      } else {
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
  window.addEventListener(
    "resize",
    () => {
      const next = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
      if (next !== dpr) {
        configureCanvas();
      }
    },
    options,
  );

  document.addEventListener(
    "visibilitychange",
    () => {
      pageHidden = Boolean(document.hidden);
      if (pageHidden) {
        stopFrameLoop();
        instance?.exports.runtime_blur?.();
      } else if (!motionPaused || runWhenReduced) {
        startFrameLoop();
      }
    },
    options,
  );

  window.addEventListener(
    "pagehide",
    event => {
      frameLoopStopped = true;
      stopFrameLoop();
      if (!event.persisted) lifecycleController.abort();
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
      frameLoopStopped = false;
      pageHidden = Boolean(document.hidden);
      if (!motionPaused || runWhenReduced) {
        startFrameLoop();
      }
      setState("running");
    },
    { signal: lifecycleController.signal },
  );
}

async function boot() {
  setState("loading");
  configureCanvas();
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
    setState,
    setMotionPaused,
    startFrameLoop,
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
