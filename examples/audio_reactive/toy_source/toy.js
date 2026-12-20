import "./runtime.js";
import { ASSET_BUDGETS, loadAudioBuffer } from "./asset-loader.js";

const FFT_BINS = 32;
const FFT_SIZE = 1024;
const FIXTURE_PATH = "assets/sample.wav";
const FIXTURE_URL = `./${FIXTURE_PATH}`;
const MAX_FIXTURE_BYTES = ASSET_BUDGETS.audio;
const WEB_AUDIO_SOURCE = "Web Audio AnalyserNode";
const FIXTURE_SOURCE_LABEL = `${WEB_AUDIO_SOURCE} · ${FIXTURE_PATH} loop`;
const SYNTH_NOTES = [220, 277.18, 329.63, 392, 440];
const PATTERN_INTERVAL_MS = 220;

const playToggle = document.querySelector("#play-toggle");
const audioToggle = document.querySelector("#audio-toggle");
const audioSourceSelect = document.querySelector("#audio-source");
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
let synthBus = null;
let fixtureGain = null;
let fixtureSource = null;
let fixtureBuffer = null;
let fixtureRequest = null;
let bassVoice = null;
let bassOctaveVoice = null;
let midVoice = null;
let highVoice = null;
let noiseGain = null;
let patternTimer = null;
let patternStep = 0;
let audioEnabled = false;
let audioMode = "synthetic";
let audioSource = "synth";
let audioTogglePending = false;
let fixtureState = "idle";
let fixtureError = "";
let fixtureErrorCode = "";
let fixtureBytes = 0;
let fixtureFetches = 0;
let audioError = "";
let analyserCalls = 0;
let audioPackets = 0;
let lastFeaturePacket = null;
let timeData = null;
let frequencyData = null;
let visibilityHidden = Boolean(document.hidden);
let pageHideSuspended = false;
let lifecycleQueue = Promise.resolve();

function api() {
  return instance?.exports;
}

function isLifecycleHidden() {
  return visibilityHidden || pageHideSuspended;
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

function fixtureSummary() {
  if (fixtureState === "decoded" && fixtureBuffer) {
    return (
      `decoded ${fixtureBuffer.duration.toFixed(2)} s · ` +
      `${fixtureBuffer.sampleRate} Hz · ${fixtureBuffer.numberOfChannels}ch · ` +
      `${fixtureBytes} B`
    );
  }
  if (fixtureState === "loading") {
    return `${FIXTURE_PATH} 正在 fetch + decodeAudioData`;
  }
  if (fixtureState === "error") {
    return `${FIXTURE_PATH} 解码失败：${fixtureError}`;
  }
  return `${FIXTURE_PATH} 尚未解码`;
}

function syncAudioButton() {
  if (audioToggle) {
    audioToggle.textContent = audioEnabled ? "静音" : "启用声音";
    audioToggle.setAttribute("aria-pressed", String(audioEnabled));
  }
  if (audioSourceSelect) {
    audioSourceSelect.value = audioSource;
  }
  let message;
  let state;
  if (audioEnabled) {
    let sourceText;
    if (
      audioSource === "fixture" &&
      (fixtureSource || (fixtureState === "decoded" && fixtureBuffer))
    ) {
      sourceText = `${FIXTURE_PATH} loop（${fixtureSummary()}）`;
    } else if (audioSource === "fixture" && fixtureState === "loading") {
      sourceText = `${fixtureSummary()}，当前继续 oscillator + seeded noise`;
    } else if (audioSource === "fixture" && fixtureState === "error") {
      sourceText = `${fixtureSummary()}，当前继续 oscillator + seeded noise`;
    } else {
      sourceText = "oscillator + seeded noise";
    }
    const contextState = audioContext?.state ?? "unknown";
    const contextStatus =
      contextState === "running"
        ? "Web Audio 运行中"
        : contextState === "suspended"
          ? isLifecycleHidden()
            ? "Web Audio 已挂起（页面隐藏）"
            : "Web Audio 已暂停"
          : "Web Audio 未运行";
    const errorSuffix = audioError ? ` · ${audioError}` : "";
    message = `${contextStatus} · ${contextState} · ${sourceText}${errorSuffix}`;
    state = audioError
      ? "error"
      : audioSource === "fixture" && fixtureState === "error"
        ? "error"
        : audioSource === "fixture" && fixtureState === "loading"
          ? "busy"
          : "ready";
  } else if (audioError) {
    message = `Web Audio 未启用：${audioError} · 当前使用 synthetic fallback`;
    state = "error";
  } else if (audioSource === "fixture" && fixtureState === "error") {
    message = `${fixtureSummary()}，当前使用 synthetic fallback`;
    state = "error";
  } else if (
    audioSource === "fixture" &&
    fixtureState === "decoded" &&
    fixtureBuffer
  ) {
    message = `声音默认关闭；${fixtureSummary()}；点击启用声音循环播放。当前使用 synthetic fallback。`;
    state = "idle";
  } else if (audioSource === "fixture" && fixtureState === "loading") {
    message =
      `声音默认关闭；正在 fetch + decodeAudioData 解码 ${FIXTURE_PATH}，` +
      "当前使用 synthetic fallback。";
    state = "busy";
  } else if (audioSource === "fixture") {
    message =
      `声音默认关闭；点击启用声音会 fetch + decodeAudioData 解码 ` +
      `${FIXTURE_URL} 并循环播放。当前使用 synthetic fallback。`;
    state = "idle";
  } else {
    message = "声音默认关闭；点击启用 Web Audio 自生成信号。当前使用 synthetic fallback。";
    state = "idle";
  }
  setStatus(audioStatus, message, state);
}

function publishState() {
  const exports = api();
  const motion = window.__moCreativeMotion ?? {};
  const state = {
    ready: Boolean(instance && failureMessage.length === 0),
    audioSource,
    audioEnabled,
    audioMode,
    audioError,
    lifecycleHidden: isLifecycleHidden(),
    patternTimerActive: patternTimer !== null,
    patternStep,
    contextState: audioContext?.state ?? "none",
    contextSampleRate: audioContext?.sampleRate ?? 0,
    fixtureUrl: FIXTURE_URL,
    fixtureState,
    fixtureDecoded: Boolean(fixtureBuffer),
    fixtureBytes,
    fixtureErrorCode,
    fixtureSampleRate: fixtureBuffer?.sampleRate ?? 0,
    fixtureChannels: fixtureBuffer?.numberOfChannels ?? 0,
    fixtureDuration: fixtureBuffer?.duration ?? 0,
    fixtureLoop: Boolean(fixtureSource?.loop),
    fixturePlaying: Boolean(fixtureSource),
    fixtureFetches,
    fixtureError,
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

function applyAudioSourceRouting() {
  if (!audioContext || !synthBus || !fixtureGain) {
    return;
  }
  const now = audioContext.currentTime;
  const fixtureActive = audioSource === "fixture" && Boolean(fixtureSource);
  synthBus.gain.setTargetAtTime(fixtureActive ? 0 : 1, now, 0.02);
  fixtureGain.gain.setTargetAtTime(fixtureActive ? 1 : 0, now, 0.02);
}

async function ensureFixtureDecoded() {
  if (fixtureBuffer) {
    return fixtureBuffer;
  }
  if (fixtureRequest) {
    return fixtureRequest;
  }
  if (!audioContext) {
    throw new Error(`AudioContext 尚未创建，无法解码 ${FIXTURE_PATH}`);
  }
  fixtureState = "loading";
  fixtureError = "";
  fixtureErrorCode = "";
  fixtureBytes = 0;
  fixtureFetches += 1;
  syncAudioButton();
  publishState();
  fixtureRequest = (async () => {
    try {
      const loaded = await loadAudioBuffer(FIXTURE_URL, audioContext, {
        maxBytes: MAX_FIXTURE_BYTES,
      });
      fixtureBuffer = loaded.buffer;
      fixtureBytes = loaded.byteLength;
      fixtureState = "decoded";
      fixtureError = "";
      fixtureErrorCode = "";
      syncAudioButton();
      publishState();
      return loaded.buffer;
    } catch (error) {
      fixtureState = "error";
      fixtureError = error?.message ?? String(error);
      fixtureErrorCode = error?.code ?? "";
      fixtureBytes = Number.isSafeInteger(error?.actualBytes)
        ? error.actualBytes
        : 0;
      fixtureRequest = null;
      syncAudioButton();
      publishState();
      throw error;
    }
  })();
  return fixtureRequest;
}

function startFixtureLoop() {
  if (
    !audioContext ||
    !fixtureGain ||
    !fixtureBuffer ||
    isLifecycleHidden()
  ) {
    return false;
  }
  if (fixtureSource) {
    return true;
  }
  const source = audioContext.createBufferSource();
  source.buffer = fixtureBuffer;
  source.loop = true;
  source.loopStart = 0;
  source.loopEnd = fixtureBuffer.duration;
  source.connect(fixtureGain);
  source.start(audioContext.currentTime);
  fixtureSource = source;
  return true;
}

function stopFixtureLoop() {
  if (!fixtureSource) {
    return;
  }
  try {
    fixtureSource.stop();
  } catch {}
  fixtureSource.disconnect();
  fixtureSource = null;
}

function synthPatternTick() {
  if (
    !audioEnabled ||
    !audioContext ||
    audioContext.state !== "running" ||
    isLifecycleHidden() ||
    !bassVoice ||
    !bassOctaveVoice ||
    !midVoice ||
    !highVoice ||
    !noiseGain
  ) {
    return;
  }
  const now = audioContext.currentTime;
  midVoice.source.frequency.setTargetAtTime(
    SYNTH_NOTES[patternStep % SYNTH_NOTES.length],
    now,
    0.025,
  );
  bassVoice.source.frequency.setTargetAtTime(
    patternStep % 4 === 0 ? 55 : 82.41,
    now,
    0.03,
  );
  bassOctaveVoice.source.frequency.setTargetAtTime(
    patternStep % 4 === 0 ? 82.41 : 110,
    now,
    0.035,
  );
  highVoice.gain.gain.setTargetAtTime(
    patternStep % 3 === 0 ? 0.032 : 0.012,
    now,
    0.05,
  );
  noiseGain.gainNode.gain.setTargetAtTime(
    0.010 + (patternStep % 2) * 0.012,
    now,
    0.08,
  );
  patternStep += 1;
}

function ensurePatternTimer() {
  if (patternTimer !== null) {
    return;
  }
  if (
    !audioEnabled ||
    !audioContext ||
    audioContext.state !== "running" ||
    isLifecycleHidden() ||
    audioMode === "web-audio-muted"
  ) {
    return;
  }
  patternTimer = setInterval(synthPatternTick, PATTERN_INTERVAL_MS);
}

function stopPatternTimer() {
  if (patternTimer === null) {
    return;
  }
  clearInterval(patternTimer);
  patternTimer = null;
}

function restoreAudioGraph() {
  if (
    !audioContext ||
    !audioEnabled ||
    audioContext.state !== "running" ||
    isLifecycleHidden()
  ) {
    return;
  }
  if (audioSource === "fixture" && fixtureBuffer) {
    startFixtureLoop();
  } else {
    stopFixtureLoop();
  }
  applyAudioSourceRouting();
  const targetGain = audioSource === "fixture" && fixtureSource ? 0.24 : 0.16;
  masterGain?.gain.setTargetAtTime(targetGain, audioContext.currentTime, 0.04);
  ensurePatternTimer();
}

async function applyAudioLifecycle() {
  if (isLifecycleHidden()) {
    stopPatternTimer();
    stopFixtureLoop();
    if (audioContext && audioContext.state === "running") {
      try {
        await audioContext.suspend();
      } catch (error) {
        audioError = `挂起 Web Audio 失败：${error?.message ?? String(error)}`;
      }
    }
    syncAudioButton();
    publishState();
    return;
  }

  if (audioEnabled && audioContext) {
    if (audioContext.state === "suspended") {
      try {
        await audioContext.resume();
        if (audioContext.state !== "running") {
          audioError = `AudioContext 恢复后仍为 ${audioContext.state}`;
        }
      } catch (error) {
        audioError = `恢复 Web Audio 失败：${error?.message ?? String(error)}`;
      }
    }
    if (isLifecycleHidden()) {
      return;
    }
    if (audioContext.state === "running") {
      audioError = "";
      restoreAudioGraph();
    } else {
      stopPatternTimer();
      stopFixtureLoop();
    }
  }
  syncAudioButton();
  publishState();
}

function scheduleAudioLifecycle() {
  lifecycleQueue = lifecycleQueue
    .then(() => applyAudioLifecycle())
    .catch(error => {
      audioError = `音频生命周期更新失败：${error?.message ?? String(error)}`;
      syncAudioButton();
      publishState();
    });
  return lifecycleQueue;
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
  synthBus = audioContext.createGain();
  synthBus.gain.value = audioSource === "synth" ? 1 : 0;
  synthBus.connect(masterGain);
  fixtureGain = audioContext.createGain();
  fixtureGain.gain.value = 0;
  fixtureGain.connect(masterGain);

  const bass = audioContext.createOscillator();
  bass.type = "sine";
  bass.frequency.value = 55;
  bassVoice = connectVoice(bass, 0.30, synthBus);
  const octave = audioContext.createOscillator();
  octave.type = "sine";
  octave.frequency.value = 82.41;
  bassOctaveVoice = connectVoice(octave, 0.12, synthBus);
  const mid = audioContext.createOscillator();
  mid.type = "triangle";
  mid.frequency.value = 220;
  midVoice = connectVoice(mid, 0.09, synthBus);
  const high = audioContext.createOscillator();
  high.type = "square";
  high.frequency.value = 660;
  highVoice = connectVoice(high, 0.022, synthBus);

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
  noiseGainNode.connect(synthBus);
  noiseGain = { source: noise, gainNode: noiseGainNode, filter: band };
  noise.start();
}

async function toggleAudio() {
  if (!audioEnabled) {
    audioError = "";
    ensureAudioGraph();
    await audioContext.resume();
    if (audioContext.state !== "running") {
      throw new Error(`AudioContext state is ${audioContext.state}`);
    }
    if (audioSource === "fixture") {
      await ensureFixtureDecoded();
    }
    audioEnabled = true;
    audioMode = "web-audio";
    audioError = "";
    restoreAudioGraph();
  } else {
    audioEnabled = false;
    audioMode = "web-audio-muted";
    masterGain?.gain.setTargetAtTime(0, audioContext.currentTime, 0.04);
    stopFixtureLoop();
    stopPatternTimer();
    applyAudioSourceRouting();
  }
  syncAudioButton();
  publishState();
}

async function setAudioSource(nextSource) {
  const normalized = nextSource === "fixture" ? "fixture" : "synth";
  if (normalized === audioSource) {
    if (audioSourceSelect) {
      audioSourceSelect.value = audioSource;
    }
    return;
  }
  audioSource = normalized;
  audioError = "";

  if (normalized === "synth") {
    stopFixtureLoop();
    applyAudioSourceRouting();
    syncAudioButton();
    publishState();
    return;
  }

  if (fixtureState === "error") {
    fixtureState = "idle";
    fixtureError = "";
    fixtureErrorCode = "";
  }
  syncAudioButton();
  publishState();

  if (!audioContext || !audioEnabled) {
    return;
  }

  try {
    await ensureFixtureDecoded();
  } catch {
    syncAudioButton();
    publishState();
    return;
  }

  if (audioSource !== normalized) {
    syncAudioButton();
    publishState();
    return;
  }

  if (audioEnabled && audioContext.state === "running") {
    startFixtureLoop();
    applyAudioSourceRouting();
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
    source:
      audioSource === "fixture" && fixtureSource
        ? FIXTURE_SOURCE_LABEL
        : WEB_AUDIO_SOURCE,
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
  if (audioTogglePending) {
    return;
  }
  audioTogglePending = true;
  toggleAudio()
    .catch(error => {
      audioError = error.message;
      audioMode = "synthetic";
      audioEnabled = false;
      stopFixtureLoop();
      stopPatternTimer();
      syncAudioButton();
      setStatus(audioStatus, `Web Audio 无法启动：${error.message}`, "error");
      publishState();
    })
    .finally(() => {
      audioTogglePending = false;
    });
});

audioSourceSelect?.addEventListener("change", () => {
  setAudioSource(audioSourceSelect.value).catch(error => {
    fixtureState = "error";
    fixtureError = error?.message ?? String(error);
    fixtureErrorCode = error?.code ?? "";
    syncAudioButton();
    publishState();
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

document.addEventListener("visibilitychange", () => {
  visibilityHidden = Boolean(document.hidden);
  if (isLifecycleHidden()) {
    stopPatternTimer();
    stopFixtureLoop();
  }
  scheduleAudioLifecycle();
});

window.addEventListener("pagehide", () => {
  pageHideSuspended = true;
  visibilityHidden = Boolean(document.hidden);
  stopPatternTimer();
  stopFixtureLoop();
  scheduleAudioLifecycle();
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) {
    return;
  }
  pageHideSuspended = false;
  visibilityHidden = Boolean(document.hidden);
  scheduleAudioLifecycle();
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
