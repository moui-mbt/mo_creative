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
const LITTLE_ENDIAN_WORD_VIEW =
  new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04;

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

let api = null;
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

const uploadDiagnostic = {
  littleEndianWordView: LITTLE_ENDIAN_WORD_VIEW,
  mode: LITTLE_ENDIAN_WORD_VIEW ? "typed-word-view" : "pack-word",
  wordCount: 0,
  chunkCount: 0,
};
window.__imagePlaygroundUpload = uploadDiagnostic;

function publishState() {
  window.__imagePlaygroundState = {
    ready: Boolean(decodedImage && frameCount > 0 && failureMessage.length === 0),
    source: IMAGE_URL,
    sourceType: decodedImage?.sourceType ?? "",
    width: api?.runtime_image_width?.() ?? decodedImage?.width ?? 0,
    height: api?.runtime_image_height?.() ?? decodedImage?.height ?? 0,
    frameCount: api?.runtime_frame_count?.() ?? frameCount,
    hasImage: api?.runtime_has_image?.() === 1,
    filterKind: api?.runtime_filter_kind?.() ?? Number(filterSelect?.value ?? 1),
    strength:
      api?.runtime_filter_strength?.() ?? Number(strengthInput?.value ?? 1),
    lastFrameError,
    reducedMotion: Boolean(reduceMotionMedia?.matches),
    error: failureMessage,
  };
}

function uploadImage() {
  if (!api?.runtime_frame_begin || !decodedImage) {
    return false;
  }
  const { width, height, rgba } = decodedImage;
  const wordCount = rgba.length >>> 2;
  const chunkCount = Math.ceil(rgba.length / 32);
  api.runtime_frame_begin(width, height);
  if (LITTLE_ENDIAN_WORD_VIEW) {
    const words = new Uint32Array(
      rgba.buffer,
      rgba.byteOffset,
      rgba.length >>> 2,
    );
    const fullChunkWords = words.length - (words.length % 8);
    for (let word = 0; word < fullChunkWords; word += 8) {
      api.runtime_frame_chunk(
        word * 4,
        words[word],
        words[word + 1],
        words[word + 2],
        words[word + 3],
        words[word + 4],
        words[word + 5],
        words[word + 6],
        words[word + 7],
      );
    }
    if (fullChunkWords < words.length) {
      api.runtime_frame_chunk(
        fullChunkWords * 4,
        words[fullChunkWords] ?? 0,
        words[fullChunkWords + 1] ?? 0,
        words[fullChunkWords + 2] ?? 0,
        words[fullChunkWords + 3] ?? 0,
        words[fullChunkWords + 4] ?? 0,
        words[fullChunkWords + 5] ?? 0,
        words[fullChunkWords + 6] ?? 0,
        words[fullChunkWords + 7] ?? 0,
      );
    }
  } else {
    for (let offset = 0; offset < rgba.length; offset += 32) {
      api.runtime_frame_chunk(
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
  }
  api.runtime_frame_end();
  lastFrameError = api.runtime_last_frame_error?.() ?? 0;
  frameCount = api.runtime_frame_count?.() ?? frameCount;
  if (api.runtime_last_frame_ok?.() !== 1) {
    return false;
  }
  api.runtime_tick?.(performance.now());
  uploadDiagnostic.mode = LITTLE_ENDIAN_WORD_VIEW
    ? "typed-word-view"
    : "pack-word";
  uploadDiagnostic.wordCount = wordCount;
  uploadDiagnostic.chunkCount = chunkCount;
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
  if (!api?.runtime_set_filter) {
    return false;
  }
  const kind = Number(filterSelect?.value ?? 0);
  const strength = Number(strengthInput?.value ?? 0);
  const ok = api.runtime_set_filter(kind, strength) === 1;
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
  if (!api?.runtime_reset_filter) {
    return;
  }
  if (api.runtime_reset_filter() !== 1) {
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
reduceMotionMedia?.addEventListener?.("change", () => publishState());

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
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
