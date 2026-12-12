const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const MAX_DPR = 2;
const FFT_BINS = 32;
const FFT_SIZE = 1024;
const SYSTEM_FONT_STACK =
  'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONOSPACE_FONT_STACK =
  '"SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
const SERIF_FONT_STACK =
  'Georgia, "Times New Roman", "Songti SC", "SimSun", serif';

const config = document.querySelector("script[data-state-key]")?.dataset ?? {};
const stateKey = config.stateKey || "__audioReactiveState";
const title = config.title || "Audio Reactive Visualizer";
const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const playToggle = document.querySelector("#play-toggle");
const audioToggle = document.querySelector("#audio-toggle");
const intensityInput = document.querySelector("#intensity");
const intensityOutput = document.querySelector("#intensity-output");
const paletteSelect = document.querySelector("#palette");
const audioStatus = document.querySelector("#audio-status");
const analysisStatus = document.querySelector("#analysis-status");
const ctx = canvas.getContext("2d", {
  alpha: false,
  desynchronized: true,
});
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let reducedMotion = Boolean(reduceMotionMedia?.matches);
let motionPaused = reducedMotion;
let frameLoopStarted = false;
let lastFrameMs = -1;
let instance = null;
let failureMessage = "";
let dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));

let audioContext = null;
let analyser = null;
let masterGain = null;
let bassVoice = null;
let bassOctaveVoice = null;
let midVoice = null;
let highVoice = null;
let noiseGain = null;
let patternTimer = null;
let audioEnabled = false;
let audioMode = "synthetic";
let audioError = "";
let analyserCalls = 0;
let audioPackets = 0;
let lastFeaturePacket = null;
let timeData = null;
let frequencyData = null;

const textHandles = new Map();
let nextTextHandle = 1;
const imageHandles = new Map();
let nextImageHandle = 1;
const imageScratch = document.createElement("canvas");
const imageScratchContext = imageScratch.getContext("2d");
const imageTintScratch = document.createElement("canvas");
const imageTintContext = imageTintScratch.getContext("2d");

window.__moCreativeOwnsMotionKeys = true;
window.__moCreativeMotion = { reduced: reducedMotion, paused: motionPaused };
window.__moCreativeSetMotionPaused = paused => setMotionPaused(paused);

function setState(value) {
  window[stateKey] = value;
}

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function fail(error) {
  console.error(error);
  failureMessage = error?.message ?? String(error);
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent =
      `${title} 启动失败。请通过本地 HTTP 服务打开页面，并确认 app.wasm 存在。`;
  }
  setState("failed");
  publishState();
}

function configureCanvas() {
  dpr = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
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
    const handle = nextImageHandle++;
    const imageData = new ImageData(
      Math.max(1, Number(width) || 0),
      Math.max(1, Number(height) || 0),
    );
    imageHandles.set(handle, {
      width: imageData.width,
      height: imageData.height,
      data: imageData.data,
      imageData,
    });
    return handle;
  },

  image_chunk(handle, chunk, w0, w1, w2, w3, w4, w5, w6, w7) {
    const entry = imageHandles.get(handle);
    if (!entry) {
      return;
    }
    const words = [w0, w1, w2, w3, w4, w5, w6, w7];
    const view = new DataView(entry.data.buffer);
    const base = Number(chunk) * 32;
    for (let index = 0; index < words.length; index += 1) {
      const offset = base + index * 4;
      if (offset + 4 <= entry.data.length) {
        view.setInt32(offset, words[index] | 0, true);
      }
    }
  },

  draw_image(handle, x, y, width, height, opacity, hasTint, tr, tg, tb, ta) {
    const entry = imageHandles.get(handle);
    if (!entry || width <= 0 || height <= 0) {
      return;
    }
    imageScratch.width = entry.width;
    imageScratch.height = entry.height;
    imageScratchContext.putImageData(entry.imageData, 0, 0);
    let source = imageScratch;
    if (Number(hasTint)) {
      imageTintScratch.width = entry.width;
      imageTintScratch.height = entry.height;
      imageTintContext.clearRect(0, 0, entry.width, entry.height);
      imageTintContext.drawImage(imageScratch, 0, 0);
      imageTintContext.globalCompositeOperation = "multiply";
      imageTintContext.globalAlpha = alpha(ta);
      imageTintContext.fillStyle = colorChannels(tr, tg, tb);
      imageTintContext.fillRect(0, 0, entry.width, entry.height);
      imageTintContext.globalCompositeOperation = "destination-in";
      imageTintContext.globalAlpha = 1;
      imageTintContext.drawImage(imageScratch, 0, 0);
      imageTintContext.globalCompositeOperation = "source-over";
      source = imageTintScratch;
    }
    ctx.save();
    ctx.globalAlpha = alpha(opacity);
    ctx.drawImage(source, x, y, width, height);
    ctx.restore();
  },

  end_image(handle) {
    imageHandles.delete(handle);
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
    } else {
      const metrics = textMetricValues(fontSize);
      if (Number(field) === 1) result = metrics.ascent;
      if (Number(field) === 2) result = metrics.descent;
      if (Number(field) === 3) result = metrics.lineGap;
    }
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

function publishMotionState() {
  window.__moCreativeMotion = { reduced: reducedMotion, paused: motionPaused };
  if (playToggle) {
    playToggle.textContent = motionPaused ? "播放" : "暂停";
    playToggle.setAttribute("aria-pressed", String(!motionPaused));
  }
}

function setMotionPaused(paused) {
  motionPaused = paused;
  publishMotionState();
  publishState();
  if (!motionPaused) {
    startFrameLoop();
  }
}

function bindInput() {
  playToggle?.addEventListener("click", () => setMotionPaused(!motionPaused));
  audioToggle?.addEventListener("click", () => {
    toggleAudio().catch(error => {
      audioError = error.message;
      audioMode = "synthetic";
      audioEnabled = false;
      syncAudioButton();
      setStatus(audioStatus, `Web Audio 无法启动：${error.message}`, "error");
    });
  });
  intensityInput?.addEventListener("input", () => {
    const api = instance?.exports;
    const value = Number(intensityInput.value);
    api?.toy_set_intensity?.(Number.isFinite(value) ? value : 1);
    syncOutputs();
    publishState();
  });
  paletteSelect?.addEventListener("change", () => {
    const api = instance?.exports;
    api?.toy_set_palette?.(Number(paletteSelect.value) || 0);
    publishState();
  });
  canvas.addEventListener("keydown", event => {
    if (event.code === "Space" || event.code === "KeyP") {
      event.preventDefault();
      setMotionPaused(!motionPaused);
    }
  });
  canvas.addEventListener("pointermove", event => {
    const [x, y] = localPoint(event);
    instance?.exports.toy_pointer_move?.(x, y);
  });
  canvas.addEventListener("pointerdown", event => {
    canvas.focus({ preventScroll: true });
    event.preventDefault();
    const [x, y] = localPoint(event);
    instance?.exports.toy_pointer_down?.(x, y);
  });
  const releasePointer = event => {
    const [x, y] = localPoint(event);
    instance?.exports.toy_pointer_up?.(x, y);
  };
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", () => {
    instance?.exports.toy_pointer_leave?.();
  });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
  reduceMotionMedia?.addEventListener?.("change", event => {
    reducedMotion = Boolean(event.matches);
    if (reducedMotion) {
      setMotionPaused(true);
    } else {
      publishMotionState();
    }
  });
}

function syncOutputs() {
  if (intensityOutput) {
    const value = Number(
      instance?.exports.toy_audio_intensity?.() ??
        intensityInput?.value ??
        1,
    );
    intensityOutput.textContent = value.toFixed(2);
  }
  if (paletteSelect && instance?.exports.toy_audio_palette) {
    paletteSelect.value = String(instance.exports.toy_audio_palette());
  }
}

function syncAudioButton() {
  if (audioToggle) {
    audioToggle.textContent = audioEnabled ? "静音" : "启用声音";
    audioToggle.setAttribute("aria-pressed", String(audioEnabled));
  }
  setStatus(
    audioStatus,
    audioEnabled
      ? `Web Audio 运行中 · ${audioContext?.state ?? "unknown"} · oscillator + seeded noise`
      : audioError
        ? `Web Audio 未启用：${audioError} · 当前使用 synthetic fallback`
        : "声音默认关闭；点击启用 Web Audio 自生成信号。当前使用 synthetic fallback。",
    audioEnabled ? "ready" : audioError ? "error" : "idle",
  );
}

function publishState() {
  const api = instance?.exports;
  const state = {
    ready: Boolean(instance && failureMessage.length === 0),
    audioEnabled,
    audioMode,
    audioError,
    contextState: audioContext?.state ?? "none",
    analyserCalls,
    audioPackets,
    featurePackets: api?.toy_audio_packets?.() ?? 0,
    fftBins: api?.toy_audio_fft_bins?.() ?? 0,
    rms: api?.toy_audio_rms?.() ?? 0,
    bass: api?.toy_audio_bass?.() ?? 0,
    mid: api?.toy_audio_mid?.() ?? 0,
    treble: api?.toy_audio_treble?.() ?? 0,
    beat: api?.toy_audio_beat?.() ?? 0,
    pulse: api?.toy_audio_pulse?.() ?? 0,
    energy: api?.toy_audio_energy?.() ?? 0,
    intensity: api?.toy_audio_intensity?.() ?? 1,
    palette: api?.toy_audio_palette?.() ?? 0,
    frameCount: api?.toy_frame_count?.() ?? 0,
    reduced: reducedMotion,
    paused: motionPaused,
    error: failureMessage,
    lastFeature: lastFeaturePacket,
  };
  window.__audioReactiveInfo = state;
  return state;
}

function seededNoiseBuffer(context) {
  const length = Math.max(context.sampleRate, 2 * context.sampleRate);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x51f15e;
  for (let index = 0; index < data.length; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[index] = (seed / 4294967296) * 2 - 1;
  }
  return buffer;
}

function connectVoice(source, gainValue, destination) {
  const gain = audioContext.createGain();
  gain.gain.value = gainValue;
  source.connect(gain);
  gain.connect(destination);
  source.start();
  return { source, gain };
}

function ensureAudioGraph() {
  if (audioContext) {
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) {
    throw new Error("浏览器不支持 Web Audio API");
  }
  audioContext = new AudioCtor({ latencyHint: "interactive" });
  analyser = audioContext.createAnalyser();
  analyser.fftSize = FFT_SIZE;
  analyser.smoothingTimeConstant = 0.72;
  analyser.minDecibels = -92;
  analyser.maxDecibels = -12;
  timeData = new Float32Array(analyser.fftSize);
  frequencyData = new Uint8Array(analyser.frequencyBinCount);
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.0;
  masterGain.connect(analyser);
  analyser.connect(audioContext.destination);

  const bass = audioContext.createOscillator();
  bass.type = "sine";
  bass.frequency.value = 55;
  bassVoice = connectVoice(bass, 0.30, masterGain);
  const octave = audioContext.createOscillator();
  octave.type = "sine";
  octave.frequency.value = 82.41;
  bassOctaveVoice = connectVoice(octave, 0.12, masterGain);
  const mid = audioContext.createOscillator();
  mid.type = "triangle";
  mid.frequency.value = 220;
  midVoice = connectVoice(mid, 0.09, masterGain);
  const high = audioContext.createOscillator();
  high.type = "square";
  high.frequency.value = 660;
  highVoice = connectVoice(high, 0.022, masterGain);

  const noise = audioContext.createBufferSource();
  noise.buffer = seededNoiseBuffer(audioContext);
  noise.loop = true;
  const band = audioContext.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3200;
  band.Q.value = 0.7;
  noise.connect(band);
  const noiseGainNode = audioContext.createGain();
  noiseGainNode.gain.value = 0.012;
  band.connect(noiseGainNode);
  noiseGainNode.connect(masterGain);
  noiseGain = { source: noise, gain: noiseGainNode, filter: band };
  noise.start();

  const notes = [220, 277.18, 329.63, 392, 440];
  let step = 0;
  patternTimer = setInterval(() => {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }
    const now = audioContext.currentTime;
    midVoice.source.frequency.setTargetAtTime(
      notes[step % notes.length],
      now,
      0.025,
    );
    bassVoice.source.frequency.setTargetAtTime(
      step % 4 === 0 ? 55 : 82.41,
      now,
      0.03,
    );
    bassOctaveVoice.source.frequency.setTargetAtTime(
      step % 4 === 0 ? 82.41 : 110,
      now,
      0.035,
    );
    highVoice.gain.gain.setTargetAtTime(
      step % 3 === 0 ? 0.032 : 0.012,
      now,
      0.05,
    );
    noiseGain.gain.setTargetAtTime(
      0.010 + (step % 2) * 0.012,
      now,
      0.08,
    );
    step += 1;
  }, 220);
}

async function toggleAudio() {
  if (!audioEnabled) {
    ensureAudioGraph();
    await audioContext.resume();
    if (audioContext.state !== "running") {
      throw new Error(`AudioContext state is ${audioContext.state}`);
    }
    audioEnabled = true;
    audioMode = "web-audio";
    audioError = "";
    masterGain.gain.setTargetAtTime(0.16, audioContext.currentTime, 0.04);
  } else {
    audioEnabled = false;
    audioMode = "web-audio-muted";
    masterGain?.gain.setTargetAtTime(0, audioContext.currentTime, 0.04);
  }
  syncAudioButton();
  publishState();
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function averageBin(data, from, to) {
  const start = Math.max(1, Math.floor(from));
  const end = Math.min(data.length, Math.max(start + 1, Math.ceil(to)));
  let sum = 0;
  for (let index = start; index < end; index += 1) {
    sum += data[index] / 255;
  }
  return clamp01(sum / Math.max(1, end - start));
}

function analyseAudio() {
  analyser.getFloatTimeDomainData(timeData);
  analyser.getByteFrequencyData(frequencyData);
  analyserCalls += 1;
  let sumSquares = 0;
  let peak = 0;
  for (const sample of timeData) {
    sumSquares += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  const rms = clamp01(Math.sqrt(sumSquares / timeData.length) * 2.8);
  const binHz = audioContext.sampleRate / analyser.fftSize;
  const bass = Math.pow(averageBin(frequencyData, 20 / binHz, 250 / binHz), 0.72);
  const mid = Math.pow(
    averageBin(frequencyData, 250 / binHz, 2000 / binHz),
    0.72,
  );
  const treble = Math.pow(
    averageBin(frequencyData, 2000 / binHz, 8000 / binHz),
    0.72,
  );
  let weighted = 0;
  let total = 0;
  for (let index = 1; index < frequencyData.length; index += 1) {
    const magnitude = frequencyData[index] / 255;
    weighted += index * binHz * magnitude;
    total += magnitude;
  }
  const centroid = total > 0 ? clamp01(weighted / total / (audioContext.sampleRate / 2)) : 0;
  const fft = new Array(FFT_BINS);
  for (let index = 0; index < FFT_BINS; index += 1) {
    const from = 30 * Math.pow((audioContext.sampleRate / 2) / 30, index / FFT_BINS);
    const to = 30 * Math.pow((audioContext.sampleRate / 2) / 30, (index + 1) / FFT_BINS);
    const value = averageBin(frequencyData, from / binHz, to / binHz);
    fft[index] = clamp01(Math.pow(value, 0.82));
  }
  return {
    rms,
    peak: clamp01(peak * 1.8),
    bass,
    mid,
    treble,
    centroid,
    fft,
    source: "Web Audio AnalyserNode",
  };
}

function fallbackFeatures(seconds) {
  const t = seconds;
  const rms = clamp01(0.18 + 0.075 * Math.sin(t * 1.7) + 0.035 * Math.sin(t * 3.1));
  const bass = clamp01(0.24 + 0.13 * Math.sin(t * 1.08) + 0.04 * Math.sin(t * 2.4));
  const mid = clamp01(0.19 + 0.09 * Math.sin(t * 2.2 + 1.1));
  const treble = clamp01(0.13 + 0.055 * Math.sin(t * 3.6 + 2.0));
  const fft = new Array(FFT_BINS);
  for (let index = 0; index < FFT_BINS; index += 1) {
    const envelope = Math.exp(-index / 20);
    const wave = 0.5 + 0.5 * Math.sin(t * 2.1 + index * 0.55);
    fft[index] = clamp01((0.08 + 0.42 * wave) * envelope + bass * 0.28 * Math.exp(-index / 7));
  }
  return {
    rms,
    peak: clamp01(rms * 1.55),
    bass,
    mid,
    treble,
    centroid: clamp01(0.42 + 0.09 * Math.sin(t * 0.7)),
    fft,
    source: "synthetic fallback",
  };
}

function pushAudioFeatures(nowMs) {
  const api = instance?.exports;
  if (!api?.toy_audio_begin || !api?.toy_audio_bin || !api?.toy_audio_commit) {
    return;
  }
  const features =
    audioEnabled && analyser && audioContext?.state === "running"
      ? analyseAudio()
      : fallbackFeatures(nowMs / 1000);
  lastFeaturePacket = {
    source: features.source,
    rms: features.rms,
    bass: features.bass,
    mid: features.mid,
    treble: features.treble,
  };
  api.toy_audio_begin(
    features.rms,
    features.peak,
    features.bass,
    features.mid,
    features.treble,
    features.centroid,
  );
  for (let index = 0; index < FFT_BINS; index += 1) {
    api.toy_audio_bin(index, features.fft[index]);
  }
  const ok = api.toy_audio_commit() === 1;
  if (!ok) {
    audioError = "MoonBit rejected the audio feature packet";
  }
  audioPackets += 1;
  setStatus(
    analysisStatus,
    `${features.source} · rms ${features.rms.toFixed(2)} · ` +
      `bass ${features.bass.toFixed(2)} · mid ${features.mid.toFixed(2)} · ` +
      `treble ${features.treble.toFixed(2)} · fft ${FFT_BINS}`,
    "ready",
  );
}

function startFrameLoop() {
  if (frameLoopStarted || !instance) {
    return;
  }
  frameLoopStarted = true;
  lastFrameMs = -1;
  const frame = now => {
    const next = Math.max(now, lastFrameMs);
    const delta = lastFrameMs < 0 ? 16.6667 : Math.min(50, next - lastFrameMs);
    lastFrameMs = next;
    if (!motionPaused) {
      pushAudioFeatures(next);
      instance.exports.toy_tick?.(next);
      publishState();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function boot() {
  setState("loading");
  configureCanvas();
  bindInput();
  syncOutputs();
  syncAudioButton();
  publishMotionState();
  publishState();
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
  syncOutputs();
  loading?.classList.add("is-hidden");
  setState("running");
  setStatus(analysisStatus, "等待第一帧 host 特征…", "busy");
  publishState();
  if (!motionPaused) {
    startFrameLoop();
  }
}

window.addEventListener("resize", () => {
  const next = Math.max(1, Math.min(MAX_DPR, window.devicePixelRatio || 1));
  if (next !== dpr) {
    configureCanvas();
  }
});

setState("loading");
boot().catch(fail);
