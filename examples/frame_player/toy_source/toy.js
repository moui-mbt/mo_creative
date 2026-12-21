import {
  createWebmRecorder,
  downloadCanvasPng,
  inspectExportSupport,
} from "./export-tools.js";
import "./runtime.js";

const canvas = document.querySelector("#game");
const playToggle = document.querySelector("#play-toggle");
const speedInput = document.querySelector("#speed");
const speedOutput = document.querySelector("#speed-output");
const patternSelect = document.querySelector("#pattern");
const frameSizeSelect = document.querySelector("#frame-size");
const pngButton = document.querySelector("#export-png");
const webmButton = document.querySelector("#export-webm");
const exportStatus = document.querySelector("#export-status");

const FRAME_SIZES = {
  "160x90": [160, 90],
  "240x135": [240, 135],
  "320x180": [320, 180],
};
const FRAME_INTERVAL_MS = 1000 / 30;
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let reducedMotion = Boolean(reduceMotionMedia?.matches);
const LUT_SIN_SIZE = 4096;
const LUT_SIN_MASK = LUT_SIN_SIZE - 1;
const LUT_SIN_SCALE = LUT_SIN_SIZE / (Math.PI * 2);
const LUT_COS_OFFSET = LUT_SIN_SIZE / 4;
const LUT_SIN = new Float32Array(LUT_SIN_SIZE);
for (let index = 0; index < LUT_SIN_SIZE; index += 1) {
  LUT_SIN[index] = Math.sin((index / LUT_SIN_SIZE) * Math.PI * 2);
}
const LUT_ATAN_SIZE = 2048;
const LUT_ATAN = new Float32Array(LUT_ATAN_SIZE + 1);
for (let index = 0; index <= LUT_ATAN_SIZE; index += 1) {
  LUT_ATAN[index] = Math.atan(index / LUT_ATAN_SIZE);
}
const ORBIT_DISTANCE_SIZE = 2048;
const ORBIT_RED = new Float32Array(ORBIT_DISTANCE_SIZE + 1);
const ORBIT_GREEN = new Float32Array(ORBIT_DISTANCE_SIZE + 1);
const ORBIT_BLUE = new Float32Array(ORBIT_DISTANCE_SIZE + 1);
for (let index = 0; index <= ORBIT_DISTANCE_SIZE; index += 1) {
  const distance = index / ORBIT_DISTANCE_SIZE;
  const ringOffset = (distance - 0.17) * 10.0;
  const trailOffset = (distance - 0.31) * 8.0;
  const ring = Math.exp(-ringOffset * ringOffset);
  const trail = Math.exp(-trailOffset * trailOffset);
  const core = Math.exp(-distance * distance * 110.0);
  ORBIT_RED[index] = 18 + 220 * ring + 58 * core;
  ORBIT_GREEN[index] = 14 + 150 * ring + 170 * core;
  ORBIT_BLUE[index] = 50 + 210 * trail + 190 * core;
}

let api = null;
let playing = !reducedMotion;
let resumeAfterMotion = false;
let speed = 1;
let pattern = 0;
let frameWidth = 240;
let frameHeight = 135;
let sourceTimeMs = 0;
let lastFrameNow = -1;
let lastUploadMs = 0;
let framePixels = new Uint32Array(0);
let frameColumnU = new Float32Array(0);
let frameRowV = new Float32Array(0);
let frameColumnWaveSin = new Float64Array(0);
let frameColumnWaveCos = new Float64Array(0);
let frameColumnDiagonalSin = new Float64Array(0);
let frameColumnDiagonalCos = new Float64Array(0);
let frameColumnPlasmaA = new Float64Array(0);
let frameColumnPlasmaSumSin = new Float64Array(0);
let frameColumnPlasmaSumCos = new Float64Array(0);
let frameColumnDx = new Float64Array(0);
let frameColumnDxSq = new Float64Array(0);
const framePerfStats = {
  samples: 0,
  generateMs: 0,
  uploadMs: 0,
  commitMs: 0,
  totalMs: 0,
  averageTotalMs: 0,
  maxTotalMs: 0,
};
window.__framePlayerPerfStats = framePerfStats;
let exportSupport = null;
let webmRecorder = null;
let webmRecording = false;
let exportInterrupted = false;
let visibilityHidden = Boolean(document.hidden);
let pageHideSuspended = false;

function isLifecycleHidden() {
  return visibilityHidden || pageHideSuspended;
}

function publishLifecycleState() {
  window.__framePlayerLifecycle = {
    visibilityHidden,
    pageHideSuspended,
    lifecycleHidden: isLifecycleHidden(),
    exportInterrupted,
    playing,
  };
}

publishLifecycleState();

function setExportStatus(message, state = "idle") {
  if (!exportStatus) {
    return;
  }
  exportStatus.textContent = message;
  exportStatus.dataset.state = state;
}

function clampByte(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value | 0;
}

function ensureFrameStorage(width, height) {
  const pixelCount = width * height;
  if (
    framePixels.length === pixelCount &&
    frameColumnU.length === width &&
    frameRowV.length === height
  ) {
    return framePixels;
  }
  framePixels = new Uint32Array(pixelCount);
  frameColumnU = new Float32Array(width);
  frameRowV = new Float32Array(height);
  frameColumnWaveSin = new Float64Array(width);
  frameColumnWaveCos = new Float64Array(width);
  frameColumnDiagonalSin = new Float64Array(width);
  frameColumnDiagonalCos = new Float64Array(width);
  frameColumnPlasmaA = new Float64Array(width);
  frameColumnPlasmaSumSin = new Float64Array(width);
  frameColumnPlasmaSumCos = new Float64Array(width);
  frameColumnDx = new Float64Array(width);
  frameColumnDxSq = new Float64Array(width);
  const lastColumn = Math.max(1, width - 1);
  const lastRow = Math.max(1, height - 1);
  for (let x = 0; x < width; x += 1) {
    frameColumnU[x] = x / lastColumn;
  }
  for (let y = 0; y < height; y += 1) {
    frameRowV[y] = y / lastRow;
  }
  return framePixels;
}

// WebAssembly memory is little-endian, so this packs straight RGBA bytes as
// one upload word: alpha in the high byte, then blue, green, and red.
function writePixel(pixels, index, r, g, b) {
  pixels[index] =
    0xff000000 |
    (clampByte(b) << 16) |
    (clampByte(g) << 8) |
    clampByte(r);
}

function lookupSin(angle) {
  return LUT_SIN[((angle * LUT_SIN_SCALE) | 0) & LUT_SIN_MASK];
}

function lookupCos(angle) {
  return LUT_SIN[
    (((angle * LUT_SIN_SCALE) | 0) + LUT_COS_OFFSET) & LUT_SIN_MASK
  ];
}

function lookupAtan2(y, x) {
  if (x === 0 && y === 0) {
    return 0;
  }
  const absX = x < 0 ? -x : x;
  const absY = y < 0 ? -y : y;
  let angle;
  if (absX >= absY) {
    angle = LUT_ATAN[((absY / absX) * LUT_ATAN_SIZE) | 0];
  } else {
    angle =
      Math.PI / 2 - LUT_ATAN[((absX / absY) * LUT_ATAN_SIZE) | 0];
  }
  if (x < 0) {
    angle = Math.PI - angle;
  }
  return y < 0 ? -angle : angle;
}

function generateGradientFrame(pixels, width, height, time) {
  for (let x = 0; x < width; x += 1) {
    const u = frameColumnU[x];
    const waveAngle = (u * 2.2 + time * 0.7) * Math.PI * 2;
    frameColumnWaveSin[x] = Math.sin(waveAngle);
    frameColumnWaveCos[x] = Math.cos(waveAngle);
    const diagonalAngle = u * 7.0 - time * 1.4;
    frameColumnDiagonalSin[x] = Math.sin(diagonalAngle);
    frameColumnDiagonalCos[x] = Math.cos(diagonalAngle);
  }
  for (let y = 0; y < height; y += 1) {
    const v = frameRowV[y];
    const row = y * width;
    const waveAngle = v * 1.5 * Math.PI * 2;
    const waveRowSin = Math.sin(waveAngle);
    const waveRowCos = Math.cos(waveAngle);
    const diagonalAngle = -v * 7.0;
    const diagonalRowSin = Math.sin(diagonalAngle);
    const diagonalRowCos = Math.cos(diagonalAngle);
    for (let x = 0; x < width; x += 1) {
      const wave =
        0.5 +
        0.5 *
          (frameColumnWaveSin[x] * waveRowCos +
            frameColumnWaveCos[x] * waveRowSin);
      const diagonal =
        0.5 +
        0.5 *
          (frameColumnDiagonalSin[x] * diagonalRowCos +
            frameColumnDiagonalCos[x] * diagonalRowSin);
      writePixel(
        pixels,
        row + x,
        30 + 168 * wave + 24 * diagonal,
        64 + 118 * (1 - wave) + 46 * diagonal,
        126 + 112 * wave + 42 * (1 - diagonal),
      );
    }
  }
}

function generatePlasmaFrame(pixels, width, height, time) {
  for (let x = 0; x < width; x += 1) {
    const u = frameColumnU[x];
    frameColumnPlasmaA[x] = Math.sin(u * 11.0 + time * 1.7);
    const sumAngle = u * 9.0 + time * 1.1;
    frameColumnPlasmaSumSin[x] = Math.sin(sumAngle);
    frameColumnPlasmaSumCos[x] = Math.cos(sumAngle);
    const dx = u - 0.5;
    frameColumnDxSq[x] = dx * dx;
  }
  for (let y = 0; y < height; y += 1) {
    const v = frameRowV[y];
    const rowA = Math.sin(v * 8.0 - time * 1.3);
    const sumAngle = v * 9.0;
    const sumSin = Math.sin(sumAngle);
    const sumCos = Math.cos(sumAngle);
    const dy = v - 0.5;
    const dySq = dy * dy;
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const distance = Math.sqrt(frameColumnDxSq[x] + dySq);
      const plasma =
        frameColumnPlasmaA[x] +
        rowA +
        frameColumnPlasmaSumSin[x] * sumCos +
        frameColumnPlasmaSumCos[x] * sumSin +
        lookupSin(distance * 22.0 - time * 2.2);
      writePixel(
        pixels,
        row + x,
        128 + 104 * lookupSin(plasma * 1.2 + time),
        34 + 112 * lookupSin(plasma * 0.8 + 2.1),
        96 + 126 * lookupSin(plasma * 1.05 + 4.2),
      );
    }
  }
}

function generateOrbitFrame(pixels, width, height, time) {
  const centerX = 0.5 + 0.23 * Math.cos(time * 0.9);
  const centerY = 0.5 + 0.19 * Math.sin(time * 1.15);
  for (let x = 0; x < width; x += 1) {
    const dx = frameColumnU[x] - centerX;
    frameColumnDx[x] = dx;
    frameColumnDxSq[x] = dx * dx;
  }
  for (let y = 0; y < height; y += 1) {
    const dy = (frameRowV[y] - centerY) * 0.78;
    const dySq = dy * dy;
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const dx = frameColumnDx[x];
      const distance = Math.sqrt(frameColumnDxSq[x] + dySq);
      const sweep = lookupAtan2(dy, dx) + time * 1.8;
      const distancePosition = Math.min(
        distance * ORBIT_DISTANCE_SIZE,
        ORBIT_DISTANCE_SIZE - 1,
      );
      const distanceIndex = distancePosition | 0;
      const distanceFraction = distancePosition - distanceIndex;
      const nextDistanceIndex = distanceIndex + 1;
      const redBase = ORBIT_RED[distanceIndex];
      const greenBase = ORBIT_GREEN[distanceIndex];
      const blueBase = ORBIT_BLUE[distanceIndex];
      writePixel(
        pixels,
        row + x,
        redBase +
          (ORBIT_RED[nextDistanceIndex] - redBase) * distanceFraction +
          32 * lookupSin(sweep),
        greenBase +
          (ORBIT_GREEN[nextDistanceIndex] - greenBase) * distanceFraction +
          22 * lookupCos(sweep * 1.3),
        blueBase +
          (ORBIT_BLUE[nextDistanceIndex] - blueBase) * distanceFraction,
      );
    }
  }
}

function generateFrame(width, height, timeMs, patternId) {
  const pixels = ensureFrameStorage(width, height);
  const time = timeMs / 1000;
  if (patternId === 1) {
    generatePlasmaFrame(pixels, width, height, time);
  } else if (patternId === 2) {
    generateOrbitFrame(pixels, width, height, time);
  } else {
    generateGradientFrame(pixels, width, height, time);
  }
  return pixels;
}

function uploadFrame() {
  if (!api?.runtime_frame_begin) {
    return false;
  }
  const started = performance.now();
  const pixels = generateFrame(frameWidth, frameHeight, sourceTimeMs, pattern);
  const generated = performance.now();
  api.runtime_frame_begin(frameWidth, frameHeight);
  for (let offset = 0; offset < pixels.length; offset += 8) {
    api.runtime_frame_chunk(
      offset * 4,
      pixels[offset],
      pixels[offset + 1],
      pixels[offset + 2],
      pixels[offset + 3],
      pixels[offset + 4],
      pixels[offset + 5],
      pixels[offset + 6],
      pixels[offset + 7],
    );
  }
  const uploaded = performance.now();
  api.runtime_frame_end();
  const committed = performance.now();
  framePerfStats.samples += 1;
  framePerfStats.generateMs = generated - started;
  framePerfStats.uploadMs = uploaded - generated;
  framePerfStats.commitMs = committed - uploaded;
  framePerfStats.totalMs = committed - started;
  framePerfStats.averageTotalMs +=
    (framePerfStats.totalMs - framePerfStats.averageTotalMs) /
    framePerfStats.samples;
  framePerfStats.maxTotalMs = Math.max(
    framePerfStats.maxTotalMs,
    framePerfStats.totalMs,
  );
  const ok = api.runtime_last_frame_ok?.() === 1;
  window.__framePlayerFrameCount = api.runtime_frame_count?.() ?? 0;
  return ok;
}

function syncPlayButton() {
  if (playToggle) {
    playToggle.textContent = playing ? "暂停" : "播放";
    playToggle.setAttribute("aria-pressed", String(playing));
  }
  window.__moCreativeSetMotionPaused?.(!playing);
  publishLifecycleState();
}

function syncSpeedLabel() {
  if (speedOutput) {
    speedOutput.textContent = `${speed.toFixed(2)}×`;
  }
}

function renderHostFrame(drawNow = false) {
  if (isLifecycleHidden()) {
    return;
  }
  if (!uploadFrame()) {
    setExportStatus("MoonBit 未能接收当前 host 帧", "error");
  } else if (drawNow) {
    api?.runtime_tick?.(performance.now());
  }
}

function readFrameSize() {
  const [width, height] =
    FRAME_SIZES[frameSizeSelect?.value] ?? FRAME_SIZES["240x135"];
  frameWidth = width;
  frameHeight = height;
}

function hostFrame(now) {
  if (!api || isLifecycleHidden()) {
    return;
  }
  const nextPlaying = api.runtime_is_playing?.() === 1;
  if (nextPlaying !== playing) {
    playing = nextPlaying;
    syncPlayButton();
  }
  if (lastFrameNow < 0) {
    lastFrameNow = now;
  }
  const delta = Math.max(0, Math.min(250, now - lastFrameNow));
  lastFrameNow = now;
  if (!playing) {
    return;
  }
  sourceTimeMs += delta * speed;
  if (now - lastUploadMs >= FRAME_INTERVAL_MS) {
    lastUploadMs = now;
    renderHostFrame(false);
  }
}

function bindControls() {
  playToggle?.addEventListener("click", () => {
    playing = api?.runtime_toggle_playing?.() === 1;
    resumeAfterMotion = false;
    syncPlayButton();
    lastFrameNow = -1;
    lastUploadMs = 0;
  });

  speedInput?.addEventListener("input", () => {
    speed = Math.max(0.1, Math.min(4, Number(speedInput.value) || 1));
    syncSpeedLabel();
    api?.runtime_set_speed?.(speed);
  });

  patternSelect?.addEventListener("change", () => {
    pattern = Math.max(0, Number(patternSelect.value) || 0);
    api?.runtime_set_pattern?.(pattern);
    renderHostFrame(true);
  });

  frameSizeSelect?.addEventListener("change", () => {
    readFrameSize();
    renderHostFrame(true);
  });

  window.addEventListener("mo-creative-input", () => {
    if (!api) {
      return;
    }
    const nextPlaying = api.runtime_is_playing?.() === 1;
    if (nextPlaying !== playing) {
      playing = nextPlaying;
      resumeAfterMotion = false;
    }
    syncPlayButton();
  });

  reduceMotionMedia?.addEventListener?.("change", event => {
    reducedMotion = Boolean(event.matches);
    if (event.matches) {
      if (!playing) {
        return;
      }
      playing = api?.runtime_toggle_playing?.() === 1;
      resumeAfterMotion = !playing;
      lastFrameNow = -1;
      lastUploadMs = 0;
      syncPlayButton();
      return;
    }
    if (!resumeAfterMotion) {
      return;
    }
    resumeAfterMotion = false;
    playing = api?.runtime_toggle_playing?.() === 1;
    lastFrameNow = -1;
    lastUploadMs = 0;
    syncPlayButton();
  });
}

function updateExportControls(support) {
  exportSupport = support;
  if (pngButton) {
    pngButton.disabled = !support.png;
  }
  if (webmButton) {
    webmButton.disabled = !support.webm;
  }
  const png = support.png ? "PNG 快照可用" : "PNG 快照不可用";
  const webm = support.webm
    ? `WebM 录制可用 (${support.mimeType})`
    : `WebM 录制不可用：${support.reason}`;
  setExportStatus(`${png} · ${webm}`, support.webm ? "ready" : "limited");
  window.__framePlayerExportSupport = {
    png: support.png,
    webm: support.webm,
    mimeType: support.mimeType ?? null,
    reason: support.reason,
  };
}

function bindExportControls() {
  const support = inspectExportSupport(canvas);
  updateExportControls(support);

  pngButton?.addEventListener("click", async () => {
    if (!exportSupport?.png) {
      setExportStatus("当前浏览器不支持 Canvas2D PNG 快照", "error");
      return;
    }
    pngButton.disabled = true;
    setExportStatus("正在生成 PNG 快照…", "busy");
    try {
      const result = await downloadCanvasPng(canvas, "host-frame-player.png");
      setExportStatus(`PNG 已下载 (${result.bytes.toLocaleString()} bytes)`, "ready");
    } catch (error) {
      setExportStatus(`PNG 导出失败：${error.message}`, "error");
    } finally {
      pngButton.disabled = !exportSupport.png;
    }
  });

  webmButton?.addEventListener("click", async () => {
    if (!exportSupport?.webm) {
      setExportStatus(
        `WebM 导出不可用：${exportSupport?.reason ?? "unknown reason"}`,
        "error",
      );
      return;
    }
    webmRecorder ??= createWebmRecorder(canvas, {
      fps: 30,
      filename: "host-frame-player.webm",
    });
    if (!webmRecording) {
      try {
        webmRecorder.start();
        webmRecording = true;
        exportInterrupted = false;
        publishLifecycleState();
        webmButton.textContent = "停止并下载 WebM";
        setExportStatus("正在录制 WebM…", "busy");
      } catch (error) {
        setExportStatus(`WebM 录制启动失败：${error.message}`, "error");
      }
      return;
    }
    webmRecording = false;
    webmButton.disabled = true;
    setExportStatus("正在完成 WebM 文件…", "busy");
    try {
      const result = await webmRecorder.stop();
      setExportStatus(
        `WebM 已下载 (${result.bytes.toLocaleString()} bytes, ${result.mimeType})`,
        "ready",
      );
    } catch (error) {
      setExportStatus(`WebM 录制失败：${error.message}`, "error");
    } finally {
      webmButton.textContent = "录制 WebM";
      webmButton.disabled = !exportSupport.webm;
    }
  });
}

function clearWebmRecording(message = "") {
  webmRecorder?.dispose();
  webmRecorder = null;
  webmRecording = false;
  if (webmButton) {
    webmButton.textContent = "录制 WebM";
    webmButton.disabled = !exportSupport?.webm;
  }
  if (message) {
    setExportStatus(message, "limited");
  }
}

function interruptWebmRecording() {
  if (!webmRecording) {
    return;
  }
  exportInterrupted = true;
  clearWebmRecording("页面隐藏或卸载，WebM 录制已中止");
  publishLifecycleState();
}

document.addEventListener("visibilitychange", () => {
  visibilityHidden = Boolean(document.hidden);
  if (visibilityHidden) {
    lastFrameNow = -1;
    lastUploadMs = 0;
    interruptWebmRecording();
    publishLifecycleState();
    return;
  }
  lastFrameNow = -1;
  lastUploadMs = 0;
  if (exportSupport) {
    updateExportControls(exportSupport);
  }
  if (exportInterrupted) {
    setExportStatus("页面隐藏或卸载，WebM 录制已中止", "limited");
  }
  exportInterrupted = false;
  publishLifecycleState();
});

window.addEventListener("pagehide", () => {
  pageHideSuspended = true;
  visibilityHidden = Boolean(document.hidden);
  lastFrameNow = -1;
  lastUploadMs = 0;
  if (webmRecording) {
    interruptWebmRecording();
  } else {
    clearWebmRecording();
  }
  publishLifecycleState();
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) {
    return;
  }
  pageHideSuspended = false;
  visibilityHidden = Boolean(document.hidden);
  lastFrameNow = -1;
  lastUploadMs = 0;
  if (exportSupport) {
    updateExportControls(exportSupport);
  }
  if (exportInterrupted) {
    setExportStatus("页面隐藏或卸载，WebM 录制已中止", "limited");
    exportInterrupted = false;
  }
  publishLifecycleState();
});

window.__moCreativeRegisterFrameHook?.(hostFrame);

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
  readFrameSize();
  reducedMotion = Boolean(reduceMotionMedia?.matches);
  playing = api.runtime_is_playing?.() === 1;
  if (playing && reducedMotion) {
    playing = api.runtime_toggle_playing?.() === 1;
  }
  syncPlayButton();
  syncSpeedLabel();
  bindControls();
  bindExportControls();
  api.runtime_set_speed?.(speed);
  api.runtime_set_pattern?.(pattern);
  sourceTimeMs = 0;
  lastUploadMs = performance.now();
  renderHostFrame(true);
});
