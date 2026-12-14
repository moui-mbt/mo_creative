import "./runtime.js";

const FFT_BINS = 32;
const FFT_SIZE = 1024;

const playToggle = document.querySelector("#play-toggle");
const audioToggle = document.querySelector("#audio-toggle");
const intensityInput = document.querySelector("#intensity");
const intensityOutput = document.querySelector("#intensity-output");
const paletteSelect = document.querySelector("#palette");
const audioStatus = document.querySelector("#audio-status");
const analysisStatus = document.querySelector("#analysis-status");
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let instance = null;
let failureMessage = "";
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

function api() {
  return instance?.exports;
}

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function syncMotionControls() {
  const motion = window.__moCreativeMotion ?? {};
  if (playToggle) {
    playToggle.textContent = motion.paused ? "播放" : "暂停";
    playToggle.setAttribute("aria-pressed", String(!motion.paused));
  }
}

function syncOutputs() {
  if (intensityOutput) {
    const value = Number(
      api()?.runtime_audio_intensity?.() ?? intensityInput?.value ?? 1,
    );
    intensityOutput.textContent = value.toFixed(2);
  }
  if (paletteSelect && api()?.runtime_audio_palette) {
    paletteSelect.value = String(api().runtime_audio_palette());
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
  const exports = api();
  const motion = window.__moCreativeMotion ?? {};
  const state = {
    ready: Boolean(instance && failureMessage.length === 0),
    audioEnabled,
    audioMode,
    audioError,
    contextState: audioContext?.state ?? "none",
    analyserCalls,
    audioPackets,
    featurePackets: exports?.runtime_audio_packets?.() ?? 0,
    fftBins: exports?.runtime_audio_fft_bins?.() ?? 0,
    rms: exports?.runtime_audio_rms?.() ?? 0,
    bass: exports?.runtime_audio_bass?.() ?? 0,
    mid: exports?.runtime_audio_mid?.() ?? 0,
    treble: exports?.runtime_audio_treble?.() ?? 0,
    beat: exports?.runtime_audio_beat?.() ?? 0,
    pulse: exports?.runtime_audio_pulse?.() ?? 0,
    energy: exports?.runtime_audio_energy?.() ?? 0,
    intensity: exports?.runtime_audio_intensity?.() ?? 1,
    palette: exports?.runtime_audio_palette?.() ?? 0,
    frameCount: exports?.runtime_frame_count?.() ?? 0,
    reduced: Boolean(motion.reduced),
    paused: Boolean(motion.paused),
    error: failureMessage,
    lastFeature: lastFeaturePacket,
  };
  window.__audioReactiveInfo = state;
  syncMotionControls();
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
  const centroid =
    total > 0
      ? clamp01(weighted / total / (audioContext.sampleRate / 2))
      : 0;
  const fft = new Array(FFT_BINS);
  for (let index = 0; index < FFT_BINS; index += 1) {
    const from =
      30 * Math.pow((audioContext.sampleRate / 2) / 30, index / FFT_BINS);
    const to =
      30 *
      Math.pow((audioContext.sampleRate / 2) / 30, (index + 1) / FFT_BINS);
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
  const rms = clamp01(
    0.18 + 0.075 * Math.sin(t * 1.7) + 0.035 * Math.sin(t * 3.1),
  );
  const bass = clamp01(
    0.24 + 0.13 * Math.sin(t * 1.08) + 0.04 * Math.sin(t * 2.4),
  );
  const mid = clamp01(0.19 + 0.09 * Math.sin(t * 2.2 + 1.1));
  const treble = clamp01(0.13 + 0.055 * Math.sin(t * 3.6 + 2.0));
  const fft = new Array(FFT_BINS);
  for (let index = 0; index < FFT_BINS; index += 1) {
    const envelope = Math.exp(-index / 20);
    const wave = 0.5 + 0.5 * Math.sin(t * 2.1 + index * 0.55);
    fft[index] = clamp01(
      (0.08 + 0.42 * wave) * envelope +
        bass * 0.28 * Math.exp(-index / 7),
    );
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
  const exports = api();
  if (
    !exports?.runtime_audio_begin ||
    !exports.runtime_audio_bin ||
    !exports.runtime_audio_commit
  ) {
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
  exports.runtime_audio_begin(
    features.rms,
    features.peak,
    features.bass,
    features.mid,
    features.treble,
    features.centroid,
  );
  for (let index = 0; index < FFT_BINS; index += 1) {
    exports.runtime_audio_bin(index, features.fft[index]);
  }
  if (exports.runtime_audio_commit() !== 1) {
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

playToggle?.addEventListener("click", () => {
  const paused = Boolean(window.__moCreativeMotion?.paused);
  window.__moCreativeSetMotionPaused?.(!paused);
  publishState();
});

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
  const value = Number(intensityInput.value);
  api()?.runtime_set_intensity?.(Number.isFinite(value) ? value : 1);
  syncOutputs();
  publishState();
});

paletteSelect?.addEventListener("change", () => {
  api()?.runtime_set_palette?.(Number(paletteSelect.value) || 0);
  publishState();
});

window.addEventListener("mo-creative-input", () => {
  publishState();
});

reduceMotionMedia?.addEventListener?.("change", () => {
  requestAnimationFrame(() => publishState());
});

window.__moCreativeRegisterReadyHook(async runtime => {
  instance = runtime.instance;
  syncMotionControls();
  syncOutputs();
  syncAudioButton();
  setStatus(analysisStatus, "等待第一帧 host 特征…", "busy");
  publishState();
});

window.__moCreativeRegisterFrameHook(nowMs => {
  if (!instance) {
    return;
  }
  pushAudioFeatures(nowMs);
  publishState();
});

setStatus(analysisStatus, "等待第一帧 host 特征…", "busy");
syncMotionControls();
syncAudioButton();
window.__audioReactiveInfo = publishState();
