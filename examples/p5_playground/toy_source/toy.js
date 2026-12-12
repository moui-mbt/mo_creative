import "./runtime.js";

const DEMOS = [
  {
    name: "Shapes",
    hint: "拖动绘制轨迹，R 清空，N 触发一次粒子爆发。",
  },
  {
    name: "Flow",
    hint: "点击重新播种 300 个粒子，滚轮调整速度，R 重置。",
  },
  {
    name: "Bouncing Balls",
    hint: "点击或空格加球，按住指针推开小球，R 重置。",
  },
  {
    name: "Introduction",
    hint: "20 秒自动循环的绘制层、宿主边界与 Surface 目标介绍。",
  },
];

const canvas = document.querySelector("#game");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const status = document.querySelector("#demo-status");
const resetButton = document.querySelector("#reset-demo");
const motionToggle = document.querySelector("[data-motion-toggle]");
const demoButtons = [...document.querySelectorAll("[data-demo]")];
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let instance = null;
let failureMessage = "";
let demo = 0;

// Space is a demo action for Bouncing Balls, so the shared runtime must not
// consume it as a motion toggle.
window.__moCreativeOwnsMotionKeys = true;

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function syncButtons() {
  for (const button of demoButtons) {
    const selected = Number(button.dataset.demo) === demo;
    button.setAttribute("aria-pressed", String(selected));
  }
}

function publishState() {
  const api = instance?.exports;
  const state = {
    ready: Boolean(instance && api?.toy_demo && failureMessage.length === 0),
    demo,
    demoName: DEMOS[demo]?.name ?? "Shapes",
    demoCount: DEMOS.length,
    paused: Boolean(window.__moCreativeMotion?.paused),
    reducedMotion: Boolean(reduceMotionMedia?.matches),
    error: failureMessage,
  };
  window.__p5PlaygroundState = state;
  return state;
}

function describeDemo() {
  const api = instance?.exports;
  if (!api) {
    return "正在启动 MoonBit p5 绘制层…";
  }
  if (api.toy_demo) {
    demo = api.toy_demo() | 0;
  }
  syncButtons();
  return `当前：${DEMOS[demo].name} · ${DEMOS[demo].hint}`;
}

function refreshStatus(state = "ready") {
  setStatus(status, describeDemo(), state);
  publishState();
}

function selectDemo(index) {
  const api = instance?.exports;
  if (!api?.toy_set_demo) {
    return;
  }
  const next = Math.max(0, Math.min(DEMOS.length - 1, Number(index) | 0));
  api.toy_set_demo(next);
  demo = next;
  refreshStatus();
}

function resetDemo() {
  const api = instance?.exports;
  if (!api?.toy_reset) {
    return;
  }
  api.toy_reset();
  refreshStatus();
}

function showFailure(message) {
  failureMessage = message;
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent = message;
  }
  for (const button of [...demoButtons, resetButton, motionToggle]) {
    if (button) {
      button.disabled = true;
    }
  }
  setStatus(status, message, "error");
  publishState();
}

function keyCodePoint(event) {
  if (event.key && [...event.key].length === 1) {
    return event.key.codePointAt(0) ?? 0;
  }
  if (event.code === "Space") {
    return 32;
  }
  if (event.code.startsWith("Digit")) {
    return Number(event.code.slice(5));
  }
  if (event.code.startsWith("Key")) {
    return event.code.charCodeAt(3);
  }
  return event.key?.codePointAt(0) ?? 0;
}

function bindControls() {
  for (const button of demoButtons) {
    button.addEventListener("click", () => selectDemo(button.dataset.demo));
  }
  resetButton?.addEventListener("click", resetDemo);
  motionToggle?.addEventListener("click", () => publishState());

  canvas?.addEventListener("keydown", event => {
    if (!instance) {
      return;
    }
    const digit = event.code.startsWith("Digit")
      ? Number(event.code.slice(5)) - 1
      : -1;
    if (digit >= 0 && digit < DEMOS.length) {
      event.preventDefault();
      selectDemo(digit);
      return;
    }
    if (event.code === "KeyR") {
      event.preventDefault();
      resetDemo();
      return;
    }
    if (event.code === "KeyN" || event.code === "Space") {
      event.preventDefault();
      instance.exports.toy_key_down?.(keyCodePoint(event));
    }
  });
  canvas?.addEventListener("keyup", event => {
    if (!instance) {
      return;
    }
    if (!event.key || [...event.key].length !== 1) {
      return;
    }
    const digit = event.code.startsWith("Digit")
      ? Number(event.code.slice(5)) - 1
      : -1;
    if (event.code === "KeyR" || (digit >= 0 && digit < DEMOS.length)) {
      return;
    }
    instance.exports.toy_key_up?.(keyCodePoint(event));
  });
  canvas?.addEventListener(
    "wheel",
    event => {
      if (!instance) {
        return;
      }
      event.preventDefault();
      instance.exports.toy_pointer_wheel?.(event.deltaY);
    },
    { passive: false },
  );
}

bindControls();
publishState();

window.__moCreativeRegisterReadyHook?.(async ({ instance: wasmInstance }) => {
  instance = wasmInstance;
  try {
    demo = instance.exports.toy_demo?.() ?? 0;
    refreshStatus();
    loading?.classList.add("is-hidden");
  } catch (error) {
    showFailure(`P5 Playground 启动失败：${error.message}`);
  }
});
