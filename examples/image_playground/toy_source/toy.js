import { downloadCanvasPng, inspectExportSupport } from "./export-tools.js";
import { loadImageRgba } from "./image-loader.js";
import "./runtime.js";

const IMAGE_URL = "./assets/sample.png";
const FILTER_LABELS = [
  "原图（host RGBA）",
  "灰度 Grayscale",
  "反相 Invert",
  "阈值 Threshold",
  "模糊 Box Blur",
];

const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const filterSelect = document.querySelector("#filter");
const strengthInput = document.querySelector("#strength");
const strengthOutput = document.querySelector("#strength-output");
const resetButton = document.querySelector("#reset-filter");
const pngButton = document.querySelector("#export-png");
const imageStatus = document.querySelector("#image-status");
const exportStatus = document.querySelector("#export-status");
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const reducedMotion = Boolean(reduceMotionMedia?.matches);

let instance = null;
let decodedImage = null;
let frameCount = 0;
let lastFrameError = 0;
let exportSupport = null;
let failureMessage = "";

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function packWord(data, offset) {
  return (
    (data[offset] ?? 0) |
    ((data[offset + 1] ?? 0) << 8) |
    ((data[offset + 2] ?? 0) << 16) |
    ((data[offset + 3] ?? 0) << 24)
  );
}

function publishState() {
  const api = instance?.exports;
  window.__imagePlaygroundState = {
    ready: Boolean(decodedImage && frameCount > 0 && failureMessage.length === 0),
    source: IMAGE_URL,
    sourceType: decodedImage?.sourceType ?? "",
    width: api?.toy_image_width?.() ?? decodedImage?.width ?? 0,
    height: api?.toy_image_height?.() ?? decodedImage?.height ?? 0,
    frameCount: api?.toy_frame_count?.() ?? frameCount,
    hasImage: api?.toy_has_image?.() === 1,
    filterKind: api?.toy_filter_kind?.() ?? Number(filterSelect?.value ?? 1),
    strength: api?.toy_filter_strength?.() ?? Number(strengthInput?.value ?? 1),
    lastFrameError,
    reducedMotion,
    error: failureMessage,
  };
}

function uploadImage() {
  const api = instance?.exports;
  if (!api?.toy_frame_begin || !decodedImage) {
    return false;
  }
  const { width, height, rgba } = decodedImage;
  api.toy_frame_begin(width, height);
  for (let offset = 0; offset < rgba.length; offset += 32) {
    api.toy_frame_chunk(
      offset,
      packWord(rgba, offset),
      packWord(rgba, offset + 4),
      packWord(rgba, offset + 8),
      packWord(rgba, offset + 12),
      packWord(rgba, offset + 16),
      packWord(rgba, offset + 20),
      packWord(rgba, offset + 24),
      packWord(rgba, offset + 28),
    );
  }
  api.toy_frame_end();
  lastFrameError = api.toy_last_frame_error?.() ?? 0;
  frameCount = api.toy_frame_count?.() ?? frameCount;
  if (api.toy_last_frame_ok?.() !== 1) {
    return false;
  }
  api.toy_tick?.(performance.now());
  return true;
}

function showFailure(message) {
  failureMessage = message;
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent = message;
  }
  for (const control of [filterSelect, strengthInput, resetButton, pngButton]) {
    if (control) {
      control.disabled = true;
    }
  }
  setStatus(imageStatus, message, "error");
  publishState();
}

function syncStrengthOutput() {
  if (strengthOutput) {
    strengthOutput.textContent = Number(strengthInput?.value ?? 0).toFixed(2);
  }
}

function applyFilter() {
  const api = instance?.exports;
  if (!api?.toy_set_filter) {
    return false;
  }
  const kind = Number(filterSelect?.value ?? 0);
  const strength = Number(strengthInput?.value ?? 0);
  const ok = api.toy_set_filter(kind, strength) === 1;
  syncStrengthOutput();
  if (!ok) {
    setStatus(
      imageStatus,
      `MoonBit 拒绝了滤镜参数（kind=${kind}, strength=${strength}）`,
      "error",
    );
    publishState();
    return false;
  }
  setStatus(
    imageStatus,
    `${FILTER_LABELS[kind] ?? `kind ${kind}`} · 强度 ${strength.toFixed(2)} · ` +
      `p5.Image ${decodedImage.width}×${decodedImage.height} RGBA8 已在 MoonBit 处理`,
    "ready",
  );
  publishState();
  return true;
}

function resetFilter() {
  const api = instance?.exports;
  if (!api?.toy_reset_filter) {
    return;
  }
  if (api.toy_reset_filter() !== 1) {
    setStatus(imageStatus, "重置滤镜失败：MoonBit 返回错误", "error");
    publishState();
    return;
  }
  if (filterSelect) {
    filterSelect.value = "1";
  }
  if (strengthInput) {
    strengthInput.value = "1";
  }
  syncStrengthOutput();
  setStatus(
    imageStatus,
    "已重置为灰度 Grayscale，强度 1.00（BT.601 亮度权重）",
    "ready",
  );
  publishState();
}

function updateExportControls(support) {
  exportSupport = support;
  if (pngButton) {
    pngButton.disabled = !support.png;
  }
  setStatus(
    exportStatus,
    support.png ? "PNG 快照可用（Canvas2D toBlob）" : "PNG 快照不可用",
    support.png ? "ready" : "error",
  );
  window.__imagePlaygroundExportSupport = {
    png: support.png,
    reason: support.png ? "" : "Canvas2D PNG snapshot APIs are unavailable",
  };
}

function bindControls() {
  filterSelect?.addEventListener("change", applyFilter);
  strengthInput?.addEventListener("input", () => {
    syncStrengthOutput();
    applyFilter();
  });
  resetButton?.addEventListener("click", resetFilter);
  pngButton?.addEventListener("click", async () => {
    if (!exportSupport?.png) {
      setStatus(exportStatus, "当前浏览器不支持 Canvas2D PNG 快照", "error");
      return;
    }
    pngButton.disabled = true;
    setStatus(exportStatus, "正在生成 PNG 快照…", "busy");
    try {
      const result = await downloadCanvasPng(canvas, "image-playground.png");
      setStatus(
        exportStatus,
        `PNG 已下载 (${result.bytes.toLocaleString()} bytes)`,
        "ready",
      );
    } catch (error) {
      setStatus(exportStatus, `PNG 导出失败：${error.message}`, "error");
    } finally {
      pngButton.disabled = !exportSupport.png;
    }
  });
}

syncStrengthOutput();
publishState();

window.__moCreativeRegisterReadyHook?.(async ({ instance: wasmInstance }) => {
  instance = wasmInstance;
  bindControls();
  updateExportControls(inspectExportSupport(canvas));
  setStatus(imageStatus, "浏览器正在 fetch 并解码 sample.png…", "busy");
  try {
    decodedImage = await loadImageRgba(IMAGE_URL);
    if (!uploadImage()) {
      throw new Error(`MoonBit 未能接收 RGBA 图像（错误码 ${lastFrameError}）`);
    }
    loading?.classList.add("is-hidden");
    setStatus(
      imageStatus,
      `浏览器已解码 ${decodedImage.width}×${decodedImage.height} ${decodedImage.sourceType} · ` +
        `${(decodedImage.rgba.length / 1024).toFixed(0)} KiB RGBA8 → p5.Image · Grayscale 1.00`,
      "ready",
    );
    publishState();
  } catch (error) {
    showFailure(
      `图片加载失败：${error.message}。请通过本地 HTTP 服务打开页面，并确认 ` +
        "assets/sample.png 存在。浏览器负责解码；MoonBit 不包含 PNG/JPEG 解码器。",
    );
  }
});
