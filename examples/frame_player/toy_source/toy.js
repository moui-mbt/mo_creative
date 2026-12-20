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
const reducedMotion = Boolean(reduceMotionMedia?.matches);

let api = null;
let playing = !reducedMotion;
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

function generateFrame(width, height, timeMs, patternId) {
  const pixels = ensureFrameStorage(width, height);
  const time = timeMs / 1000;
  const centerX = 0.5 + 0.23 * Math.cos(time * 0.9);
  const centerY = 0.5 + 0.19 * Math.sin(time * 1.15);
  for (let y = 0; y < height; y += 1) {
    const v = frameRowV[y];
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      const u = frameColumnU[x];
      const index = row + x;
      if (patternId === 1) {
        const dx = u - 0.5;
        const dy = v - 0.5;
        const plasma =
          Math.sin(u * 11.0 + time * 1.7) +
          Math.sin(v * 8.0 - time * 1.3) +
          Math.sin((u + v) * 9.0 + time * 1.1) +
          Math.sin(Math.hypot(dx, dy) * 22.0 - time * 2.2);
        writePixel(
          pixels,
          index,
          128 + 104 * Math.sin(plasma * 1.2 + time),
          34 + 112 * Math.sin(plasma * 0.8 + 2.1),
          96 + 126 * Math.sin(plasma * 1.05 + 4.2),
        );
        continue;
      }
      if (patternId === 2) {
        const dx = u - centerX;
        const dy = (v - centerY) * 0.78;
        const distance = Math.hypot(dx, dy);
        const ring = Math.exp(-Math.pow((distance - 0.17) * 10.0, 2.0));
        const trail = Math.exp(-Math.pow((distance - 0.31) * 8.0, 2.0));
        const core = Math.exp(-distance * distance * 110.0);
        const sweep = Math.atan2(dy, dx) + time * 1.8;
        writePixel(
          pixels,
          index,
          18 + 220 * ring + 58 * core + 32 * Math.sin(sweep),
          14 + 150 * ring + 170 * core + 22 * Math.cos(sweep * 1.3),
          50 + 210 * trail + 190 * core,
        );
        continue;
      }
      const wave =
        0.5 + 0.5 * Math.sin((u * 2.2 + v * 1.5 + time * 0.7) * Math.PI * 2);
      const diagonal = 0.5 + 0.5 * Math.sin((u - v) * 7.0 - time * 1.4);
      writePixel(
        pixels,
        index,
        30 + 168 * wave + 24 * diagonal,
        64 + 118 * (1 - wave) + 46 * diagonal,
        126 + 112 * wave + 42 * (1 - diagonal),
      );
    }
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
}

function syncSpeedLabel() {
  if (speedOutput) {
    speedOutput.textContent = `${speed.toFixed(2)}×`;
  }
}

function renderHostFrame(drawNow = false) {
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
  if (!api) {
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
    playing = api.runtime_is_playing?.() === 1;
    syncPlayButton();
  });

  reduceMotionMedia?.addEventListener?.("change", event => {
    if (event.matches && playing) {
      playing = api?.runtime_toggle_playing?.() === 1;
      syncPlayButton();
    }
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

window.addEventListener("pagehide", () => {
  exportInterrupted = webmRecording;
  clearWebmRecording(
    exportInterrupted ? "页面隐藏或卸载，WebM 录制已中止" : "",
  );
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) {
    return;
  }
  lastFrameNow = -1;
  lastUploadMs = 0;
  if (exportSupport) {
    updateExportControls(exportSupport);
  }
  if (exportInterrupted) {
    setExportStatus("页面隐藏或卸载，WebM 录制已中止", "limited");
    exportInterrupted = false;
  }
});

window.__moCreativeRegisterFrameHook?.(hostFrame);

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
  readFrameSize();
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
