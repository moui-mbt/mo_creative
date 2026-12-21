import { downloadCanvasPng, inspectExportSupport } from "./export-tools.js";
import "./runtime.js";

const DEFAULT_TEXT =
  "Host font metrics\nmake honest line breaks.\n浏览器提供 measureText，MoonBit 负责换行、对齐与行高。";
const ALIGNMENTS = ["left", "center", "right"];
const MAX_INPUT_BYTES = 16384;
const INPUT_SAFETY_SCENE = "typography.text";
const TOY_SDK_URL = "https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js";
const TOY_SDK_TIMEOUT_MS = 8_000;

const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const textInput = document.querySelector("#text-input");
const applyButton = document.querySelector("#apply-text");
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
const inputSafetyStatus = document.querySelector("#input-safety-status");
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let api = null;
let exportSupport = null;
let failureMessage = "";
let fontStatusMessage = "正在检查系统字体栈…";
let approvedText = "";
let approvedSafety = {
  status: "initial",
  message: "默认示例文本；玩家修改后需通过内容检测。",
};
let applying = false;
let applyGeneration = 0;
let toySdkPromise = null;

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

function utf8ByteLength(text) {
  if (typeof TextEncoder === "function") {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (const symbol of text) {
    const codePoint = symbol.codePointAt(0) ?? 0xfffd;
    if (codePoint <= 0x7f) {
      bytes += 1;
    } else if (codePoint <= 0x7ff) {
      bytes += 2;
    } else if (codePoint <= 0xffff) {
      bytes += 3;
    } else {
      bytes += 4;
    }
  }
  return bytes;
}

function isBilibiliToyHost() {
  const host = window.location.hostname.toLowerCase();
  return (
    host === "bilibili.com" ||
    host.endsWith(".bilibili.com") ||
    host === "bilibilitoy.com" ||
    host.endsWith(".bilibilitoy.com") ||
    host === "b23.tv" ||
    host.endsWith(".b23.tv")
  );
}

function isToySafetyEnabled() {
  return (
    isBilibiliToyHost() ||
    new URLSearchParams(window.location.search).has("toy-host")
  );
}

async function ensureToySdk() {
  if (window.toy?.checkInputSafety) {
    return true;
  }
  if (!isToySafetyEnabled()) {
    return false;
  }
  if (toySdkPromise) {
    return toySdkPromise;
  }
  if (document.querySelector("script[data-toy-sdk]")) {
    toySdkPromise = (async () => {
      const started = performance.now();
      while (performance.now() - started < TOY_SDK_TIMEOUT_MS) {
        if (window.toy?.checkInputSafety) {
          return true;
        }
        await new Promise(resolve => window.setTimeout(resolve, 50));
      }
      toySdkPromise = null;
      return Boolean(window.toy?.checkInputSafety);
    })();
    return toySdkPromise;
  }
  toySdkPromise = new Promise(resolve => {
    let settled = false;
    let timeout = 0;
    const finish = value => {
      if (settled) {
        return;
      }
      settled = true;
      if (timeout) {
        window.clearTimeout(timeout);
      }
      if (!value) {
        toySdkPromise = null;
      }
      resolve(value);
    };
    const script = document.createElement("script");
    script.src = TOY_SDK_URL;
    script.async = true;
    script.onload = () => finish(Boolean(window.toy?.checkInputSafety));
    script.onerror = () => finish(false);
    document.head.append(script);
    timeout = window.setTimeout(
      () => finish(Boolean(window.toy?.checkInputSafety)),
      TOY_SDK_TIMEOUT_MS,
    );
  });
  return toySdkPromise;
}

async function checkTextSafety(text) {
  if (text.length === 0) {
    return {
      allowed: true,
      status: "empty",
      message: "空文本不需要内容检测，画布显示空状态。",
    };
  }
  const bytes = utf8ByteLength(text);
  if (bytes > MAX_INPUT_BYTES) {
    return {
      allowed: false,
      status: "too-long",
      message: `文本为 ${bytes} 字节，超过 ${MAX_INPUT_BYTES} 字节上限；请缩短后重试。`,
    };
  }
  if (!isToySafetyEnabled()) {
    return {
      allowed: true,
      status: "preview",
      message: "预览模式：非 B站 Toy 页面，不执行平台内容检测。",
    };
  }
  const sdkReady = await ensureToySdk();
  const toy = window.toy;
  if (!sdkReady || !toy || typeof toy.checkInputSafety !== "function") {
    return {
      allowed: false,
      status: "unavailable",
      message:
        "玩家输入内容检测 SDK 未加载，暂时无法显示这段文本；请刷新页面后重试。",
    };
  }
  if (typeof toy.isSupport === "function") {
    try {
      const supported = await toy.isSupport("checkInputSafety");
      if (!supported) {
        return {
          allowed: false,
          status: "unavailable",
          message: "当前环境不支持玩家输入内容检测，暂时无法显示这段文本。",
        };
      }
    } catch {
      // Older SDKs may not expose isSupport; the guarded call below remains authoritative.
    }
  }
  try {
    const result = await toy.checkInputSafety({
      text,
      scene: INPUT_SAFETY_SCENE,
    });
    if (result?.status === "ok" && result?.passed === true) {
      return {
        allowed: true,
        status: "ok",
        message: "内容检测通过，已显示新文本。",
      };
    }
    if (result?.status === "rejected") {
      return {
        allowed: false,
        status: "rejected",
        message: "这段文本未通过内容检测，请修改后重试。",
      };
    }
    return {
      allowed: false,
      status: "unavailable",
      message:
        result?.status === "unavailable"
          ? "内容检测暂时不可用，文本未显示；请稍后重试。"
          : "内容检测返回了未知结果，按未通过处理；请稍后重试。",
    };
  } catch (error) {
    if (Number(error?.code) === 307044) {
      return {
        allowed: false,
        status: "rate-limited",
        message: "内容检测请求过于频繁（307044），请稍后再试。",
      };
    }
    if (error?.type === "not_logged_in" || error?.code === "not_logged_in") {
      return {
        allowed: false,
        status: "login-required",
        message: "请先登录 B站账号，再提交文本。",
      };
    }
    const detail =
      typeof error?.message === "string" ? error.message.slice(0, 120) : "未知错误";
    return {
      allowed: false,
      status: "unavailable",
      message: `内容检测没跑成（${detail}），文本未显示；请稍后重试。`,
    };
  }
}

function syncOutputs() {
  const fontSize = api?.runtime_font_size?.() ?? controlNumber(fontSizeInput, 42);
  const lineHeight = api?.runtime_line_height?.() ?? controlNumber(lineHeightInput, 58);
  const letterSpacing =
    api?.runtime_letter_spacing?.() ?? controlNumber(letterSpacingInput, 0);
  const wrapWidth = api?.runtime_wrap_width?.() ?? controlNumber(wrapWidthInput, 680);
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
  const hostMetricsState = window.__moCreativeHostTextMetrics ?? null;
  const metricCalls = Number(hostMetricsState?.calls ?? 0);
  const text = approvedText;
  const pendingText = textInput?.value ?? "";
  const alignmentCode = api?.runtime_alignment?.() ?? Number(alignSelect?.value ?? 0);
  const state = {
    ready: Boolean(
      api &&
        api.runtime_text_commit &&
        (api.runtime_frame_count?.() ?? 0) > 0 &&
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
    pendingText,
    textDirty: pendingText !== text,
    pendingBytes: utf8ByteLength(pendingText),
    inputSafety: approvedSafety.status,
    inputSafetyMessage: approvedSafety.message,
    layoutWidth: api?.runtime_layout_width?.() ?? 0,
    layoutHeight: api?.runtime_layout_height?.() ?? 0,
    lineCount: api?.runtime_line_count?.() ?? 0,
    ascent: api?.runtime_ascent?.() ?? 0,
    descent: api?.runtime_descent?.() ?? 0,
    lineGap: api?.runtime_line_gap?.() ?? 0,
    fontSize: api?.runtime_font_size?.() ?? controlNumber(fontSizeInput, 42),
    alignment: ALIGNMENTS[alignmentCode] ?? "left",
    alignmentCode,
    letterSpacing:
      api?.runtime_letter_spacing?.() ?? controlNumber(letterSpacingInput, 0),
    lineHeight: api?.runtime_line_height?.() ?? controlNumber(lineHeightInput, 58),
    wrapWidth: api?.runtime_wrap_width?.() ?? controlNumber(wrapWidthInput, 680),
    family: familySelect?.value ?? "sans-serif",
    weight: api?.runtime_weight?.() ?? controlNumber(weightSelect, 600),
    frameCount: api?.runtime_frame_count?.() ?? 0,
    truncated: api?.runtime_is_truncated?.() === 1,
    reducedMotion: Boolean(reduceMotionMedia?.matches),
    error: failureMessage,
  };
  window.__typographyPlaygroundState = state;
  return state;
}

function uploadText(text) {
  if (!api?.runtime_text_begin || !api?.runtime_text_append || !api?.runtime_text_commit) {
    throw new Error("MoonBit 文本上传 API 不可用");
  }
  api.runtime_text_begin();
  for (const symbol of text) {
    const codePoint = symbol.codePointAt(0) ?? 0xfffd;
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      api.runtime_text_append(0xfffd);
    } else {
      api.runtime_text_append(codePoint);
    }
  }
  const ok = api.runtime_text_commit();
  if (ok !== 1 && api.runtime_last_text_upload_ok?.() !== 1) {
    throw new Error("MoonBit 拒绝了文本上传");
  }
  return true;
}

function describeLayout(state) {
  if (state.empty) {
    return "空文本 · 画布显示空状态；提交文本并通过内容检测后恢复布局与度量。";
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

function handleTextInput() {
  if (!api) {
    return;
  }
  const pendingText = textInput?.value ?? "";
  const bytes = utf8ByteLength(pendingText);
  if (pendingText === approvedText) {
    setStatus(inputSafetyStatus, "当前文本已应用。", "ready");
  } else if (bytes > MAX_INPUT_BYTES) {
    setStatus(
      inputSafetyStatus,
      `文本为 ${bytes} 字节，超过 ${MAX_INPUT_BYTES} 字节上限；请缩短后提交。`,
      "warn",
    );
  } else {
    setStatus(
      inputSafetyStatus,
      "文本已修改；点击“应用文本”或按 Ctrl / ⌘ + Enter 提交内容检测。",
      "warn",
    );
  }
  publishState();
}

async function applyText() {
  if (!api || applying) {
    return;
  }
  const submittedText = textInput?.value ?? "";
  if (submittedText === approvedText) {
    setStatus(inputSafetyStatus, "当前文本已应用。", "ready");
    publishState();
    return;
  }
  applying = true;
  const generation = ++applyGeneration;
  if (applyButton) {
    applyButton.disabled = true;
  }
  setStatus(inputSafetyStatus, "正在检测文本内容…", "busy");
  publishState();
  try {
    const verdict = await checkTextSafety(submittedText);
    if (generation !== applyGeneration) {
      return;
    }
    if ((textInput?.value ?? "") !== submittedText) {
      setStatus(
        inputSafetyStatus,
        "文本在检测期间发生变化；请重新提交。",
        "warn",
      );
      publishState();
      return;
    }
    approvedSafety = {
      status: verdict.status,
      message: verdict.message,
    };
    if (!verdict.allowed) {
      setStatus(
        inputSafetyStatus,
        verdict.message,
        verdict.status === "preview" ? "warn" : "error",
      );
      publishState();
      return;
    }
    uploadText(submittedText);
    approvedText = submittedText;
    setStatus(
      inputSafetyStatus,
      verdict.message,
      verdict.status === "preview" ? "warn" : "ready",
    );
    refreshLayoutStatus();
  } catch (error) {
    approvedSafety = {
      status: "error",
      message: `文本应用失败：${error.message}`,
    };
    setStatus(inputSafetyStatus, approvedSafety.message, "error");
    publishState();
  } finally {
    applying = false;
    if (applyButton) {
      applyButton.disabled = false;
    }
  }
}

function updateNumeric(setterName, input, fallback) {
  if (!api?.[setterName]) {
    return;
  }
  api[setterName](controlNumber(input, fallback));
  refreshLayoutStatus();
}

function updateSelect(setterName, value, fallback = 0) {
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
    applyButton,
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
  textInput?.addEventListener("input", handleTextInput);
  textInput?.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      applyText();
    }
  });
  applyButton?.addEventListener("click", applyText);
  fontSizeInput?.addEventListener("input", () =>
    updateNumeric("runtime_set_font_size", fontSizeInput, 42),
  );
  lineHeightInput?.addEventListener("input", () =>
    updateNumeric("runtime_set_line_height", lineHeightInput, 58),
  );
  letterSpacingInput?.addEventListener("input", () =>
    updateNumeric("runtime_set_letter_spacing", letterSpacingInput, 0),
  );
  wrapWidthInput?.addEventListener("input", () =>
    updateNumeric("runtime_set_wrap_width", wrapWidthInput, 680),
  );
  alignSelect?.addEventListener("change", () =>
    updateSelect("runtime_set_align", alignSelect.value),
  );
  familySelect?.addEventListener("change", () => {
    const familyCode = ["sans-serif", "monospace", "serif"].indexOf(
      familySelect.value,
    );
    updateSelect("runtime_set_family", Math.max(0, familyCode), 0);
  });
  weightSelect?.addEventListener("change", () =>
    updateSelect("runtime_set_weight", weightSelect.value, 600),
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
reduceMotionMedia?.addEventListener?.("change", () => publishState());

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
  bindControls();
  updateExportControls(inspectExportSupport(canvas));
  setStatus(layoutStatus, "浏览器正在提供 Canvas2D measureText…", "busy");
  try {
    const initialText = textInput?.value ?? DEFAULT_TEXT;
    uploadText(initialText);
    approvedText = initialText;
    approvedSafety = {
      status: "initial",
      message: "默认示例文本；玩家修改后需通过内容检测。",
    };
    setStatus(
      inputSafetyStatus,
      "默认示例文本；玩家修改后需通过内容检测。",
      "ready",
    );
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
        "空文本 · 画布显示空状态；提交文本并通过内容检测后恢复布局与度量。",
        "empty",
      );
    }
  } catch (error) {
    showFailure(`Typography Playground 启动失败：${error.message}`);
  }
});
