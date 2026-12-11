import { downloadCanvasPng, inspectExportSupport } from "./export-tools.js";
import "./runtime.js";

const DEFAULT_TEXT =
  "Host font metrics\nmake honest line breaks.\n浏览器提供 measureText，MoonBit 负责换行、对齐与行高。";
const ALIGNMENTS = ["left", "center", "right"];

const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const textInput = document.querySelector("#text-input");
const fontSizeInput = document.querySelector("#font-size");
const fontSizeOutput = document.querySelector("#font-size-output");
const lineHeightInput = document.querySelector("#line-height");
const lineHeightOutput = document.querySelector("#line-height-output");
const letterSpacingInput = document.querySelector("#letter-spacing");
const letterSpacingOutput = document.querySelector("#letter-spacing-output");
const wrapWidthInput = document.querySelector("#wrap-width");
const wrapWidthOutput = document.querySelector("#wrap-width-output");
const alignSelect = document.querySelector("#align");
const familySelect = document.querySelector("#font-family");
const weightSelect = document.querySelector("#font-weight");
const pngButton = document.querySelector("#export-png");
const fontStatus = document.querySelector("#font-status");
const layoutStatus = document.querySelector("#layout-status");
const exportStatus = document.querySelector("#export-status");
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
const reducedMotion = Boolean(reduceMotionMedia?.matches);

let instance = null;
let exportSupport = null;
let failureMessage = "";
let fontStatusMessage = "正在检查系统字体栈…";

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function controlNumber(element, fallback) {
  const value = Number(element?.value);
  return Number.isFinite(value) ? value : fallback;
}

function syncOutputs() {
  const api = instance?.exports;
  const fontSize = api?.toy_font_size?.() ?? controlNumber(fontSizeInput, 42);
  const lineHeight = api?.toy_line_height?.() ?? controlNumber(lineHeightInput, 58);
  const letterSpacing = api?.toy_letter_spacing?.() ?? controlNumber(letterSpacingInput, 0);
  const wrapWidth = api?.toy_wrap_width?.() ?? controlNumber(wrapWidthInput, 680);
  if (fontSizeOutput) {
    fontSizeOutput.textContent = fontSize.toFixed(0);
  }
  if (lineHeightOutput) {
    lineHeightOutput.textContent = lineHeight.toFixed(0);
  }
  if (letterSpacingOutput) {
    letterSpacingOutput.textContent = letterSpacing.toFixed(1).replace(/\.0$/, "");
  }
  if (wrapWidthOutput) {
    wrapWidthOutput.textContent = wrapWidth.toFixed(0);
  }
  if (lineHeightInput && Math.abs(Number(lineHeightInput.value) - lineHeight) > 0.01) {
    lineHeightInput.value = String(Math.round(lineHeight));
  }
}

function publishState() {
  const api = instance?.exports;
  const hostMetricsState = window.__moCreativeHostTextMetrics ?? null;
  const metricCalls = Number(hostMetricsState?.calls ?? 0);
  const text = textInput?.value ?? "";
  const alignmentCode = api?.toy_alignment?.() ?? Number(alignSelect?.value ?? 0);
  const state = {
    ready: Boolean(
      instance &&
        api?.toy_text_commit &&
        (api?.toy_frame_count?.() ?? 0) > 0 &&
        failureMessage.length === 0,
    ),
    empty: text.length === 0,
    hostMetrics: Boolean(
      metricCalls > 0 &&
        hostMetricsState?.engine === "Canvas2D measureText",
    ),
    metricCalls,
    letterSpacingApi: hostMetricsState?.letterSpacingApi ?? "unavailable",
    fontStack: hostMetricsState?.fontStack ?? "unknown",
    fontStatus: fontStatusMessage,
    text,
    layoutWidth: api?.toy_layout_width?.() ?? 0,
    layoutHeight: api?.toy_layout_height?.() ?? 0,
    lineCount: api?.toy_line_count?.() ?? 0,
    ascent: api?.toy_ascent?.() ?? 0,
    descent: api?.toy_descent?.() ?? 0,
    lineGap: api?.toy_line_gap?.() ?? 0,
    fontSize: api?.toy_font_size?.() ?? controlNumber(fontSizeInput, 42),
    alignment: ALIGNMENTS[alignmentCode] ?? "left",
    alignmentCode,
    letterSpacing: api?.toy_letter_spacing?.() ?? controlNumber(letterSpacingInput, 0),
    lineHeight: api?.toy_line_height?.() ?? controlNumber(lineHeightInput, 58),
    wrapWidth: api?.toy_wrap_width?.() ?? controlNumber(wrapWidthInput, 680),
    family: familySelect?.value ?? "sans-serif",
    weight: api?.toy_weight?.() ?? controlNumber(weightSelect, 600),
    frameCount: api?.toy_frame_count?.() ?? 0,
    truncated: api?.toy_is_truncated?.() === 1,
    reducedMotion,
    error: failureMessage,
  };
  window.__typographyPlaygroundState = state;
  return state;
}

function uploadText(text) {
  const api = instance?.exports;
  if (!api?.toy_text_begin || !api?.toy_text_append || !api?.toy_text_commit) {
    throw new Error("MoonBit 文本上传 API 不可用");
  }
  api.toy_text_begin();
  for (const symbol of text) {
    const codePoint = symbol.codePointAt(0) ?? 0xfffd;
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      api.toy_text_append(0xfffd);
    } else {
      api.toy_text_append(codePoint);
    }
  }
  const ok = api.toy_text_commit();
  if (
    ok !== 1 &&
    api.toy_last_text_upload_ok &&
    api.toy_last_text_upload_ok() !== 1
  ) {
    throw new Error("MoonBit 拒绝了文本上传");
  }
  return true;
}

function describeLayout(state) {
  if (state.empty) {
    return "空文本 · 画布显示空状态；输入文字后立即恢复布局与度量。";
  }
  const suffix = state.truncated ? " · 超出预览高度，末尾整行已截断" : "";
  return (
    `${state.lineCount} 行 · ${state.layoutWidth.toFixed(1)}×` +
    `${state.layoutHeight.toFixed(1)} px · ascent ${state.ascent.toFixed(1)} / ` +
    `descent ${state.descent.toFixed(1)} / line gap ${state.lineGap.toFixed(1)}` +
    suffix
  );
}

function refreshLayoutStatus() {
  const state = publishState();
  syncOutputs();
  setStatus(layoutStatus, describeLayout(state), state.empty ? "empty" : "ready");
  return state;
}

function updateText() {
  if (!instance) {
    return;
  }
  uploadText(textInput?.value ?? "");
  refreshLayoutStatus();
}

function updateNumeric(setterName, input, fallback) {
  const api = instance?.exports;
  if (!api?.[setterName]) {
    return;
  }
  api[setterName](controlNumber(input, fallback));
  refreshLayoutStatus();
}

function updateSelect(setterName, value, fallback = 0) {
  const api = instance?.exports;
  if (!api?.[setterName]) {
    return;
  }
  api[setterName](Number.isFinite(Number(value)) ? Number(value) : fallback);
  refreshLayoutStatus();
}

async function inspectFontStack() {
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    if (document.fonts?.check) {
      const available = document.fonts.check(
        '16px system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif',
      );
      if (available) {
        return "系统字体栈可用 · 字形由浏览器绘制";
      }
      return "系统字体报告未就绪 · 浏览器将使用本地字体回退，布局继续工作";
    }
    return "Font Loading API 不可用 · 使用系统字体栈，布局继续工作";
  } catch (error) {
    return `字体加载状态不可用（${error.message}）· 使用系统字体回退`;
  }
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
  window.__typographyPlaygroundExportSupport = {
    png: support.png,
    reason: support.png ? "" : "Canvas2D PNG snapshot APIs are unavailable",
  };
}

function showFailure(message) {
  failureMessage = message;
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent = message;
  }
  for (const control of [
    textInput,
    fontSizeInput,
    lineHeightInput,
    letterSpacingInput,
    wrapWidthInput,
    alignSelect,
    familySelect,
    weightSelect,
    pngButton,
  ]) {
    if (control) {
      control.disabled = true;
    }
  }
  setStatus(layoutStatus, message, "error");
  publishState();
}

function bindControls() {
  textInput?.addEventListener("input", updateText);
  fontSizeInput?.addEventListener("input", () =>
    updateNumeric("toy_set_font_size", fontSizeInput, 42),
  );
  lineHeightInput?.addEventListener("input", () =>
    updateNumeric("toy_set_line_height", lineHeightInput, 58),
  );
  letterSpacingInput?.addEventListener("input", () =>
    updateNumeric("toy_set_letter_spacing", letterSpacingInput, 0),
  );
  wrapWidthInput?.addEventListener("input", () =>
    updateNumeric("toy_set_wrap_width", wrapWidthInput, 680),
  );
  alignSelect?.addEventListener("change", () =>
    updateSelect("toy_set_align", alignSelect.value),
  );
  familySelect?.addEventListener("change", () => {
    const familyCode = ["sans-serif", "monospace", "serif"].indexOf(
      familySelect.value,
    );
    updateSelect("toy_set_family", Math.max(0, familyCode), 0);
  });
  weightSelect?.addEventListener("change", () =>
    updateSelect("toy_set_weight", weightSelect.value, 600),
  );
  pngButton?.addEventListener("click", async () => {
    if (!exportSupport?.png) {
      setStatus(exportStatus, "当前浏览器不支持 Canvas2D PNG 快照", "error");
      return;
    }
    pngButton.disabled = true;
    setStatus(exportStatus, "正在生成 PNG 快照…", "busy");
    try {
      const result = await downloadCanvasPng(
        canvas,
        "typography-playground.png",
      );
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

if (textInput) {
  textInput.value = DEFAULT_TEXT;
}
syncOutputs();
publishState();

window.__moCreativeRegisterReadyHook?.(async ({ instance: wasmInstance }) => {
  instance = wasmInstance;
  bindControls();
  updateExportControls(inspectExportSupport(canvas));
  setStatus(layoutStatus, "浏览器正在提供 Canvas2D measureText…", "busy");
  try {
    uploadText(textInput?.value ?? DEFAULT_TEXT);
    fontStatusMessage = await inspectFontStack();
    setStatus(
      fontStatus,
      `${fontStatusMessage} · ${window.__moCreativeHostTextMetrics?.fontStack ?? "system"} stack`,
      "ready",
    );
    loading?.classList.add("is-hidden");
    refreshLayoutStatus();
    if (layoutStatus?.dataset.state === "empty") {
      setStatus(
        layoutStatus,
        "空文本 · 画布显示空状态；输入文字后立即恢复布局与度量。",
        "empty",
      );
    }
  } catch (error) {
    showFailure(`Typography Playground 启动失败：${error.message}`);
  }
});
