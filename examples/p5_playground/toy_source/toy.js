import "./runtime.js";

const DEMOS = [
  {
    name: "Shapes",
    hint: "拖动绘制轨迹，R 清空，N 触发一次粒子爆发。",
    protectedPhrases: ["触发一次粒子爆发"],
  },
  {
    name: "Flow",
    hint: "点击重新播种 300 个粒子，滚轮调整速度，R 重置。",
    protectedPhrases: ["滚轮调整速度", "R 重置"],
  },
  {
    name: "Bouncing Balls",
    hint: "点击或空格加球，按住指针推开小球，R 重置。",
    protectedPhrases: ["点击或空格加球", "指针"],
  },
  {
    name: "Introduction",
    hint: "20 秒自动循环的绘制层、宿主边界与 Surface 目标介绍。",
    protectedPhrases: ["宿主边界"],
  },
];

const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const status = document.querySelector("#demo-status");
const resetButton = document.querySelector("#reset-demo");
const motionToggle = document.querySelector("[data-motion-toggle]");
const demoButtons = [...document.querySelectorAll("[data-demo]")];
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");

let api = null;
let failureMessage = "";
let demo = 0;

function appendProtectedMessage(element, message, protectedPhrases = []) {
  let cursor = 0;
  while (cursor < message.length) {
    let nextIndex = -1;
    let nextPhrase = "";
    for (const phrase of protectedPhrases) {
      if (!phrase) {
        continue;
      }
      const candidate = message.indexOf(phrase, cursor);
      if (candidate >= 0 && (nextIndex < 0 || candidate < nextIndex)) {
        nextIndex = candidate;
        nextPhrase = phrase;
      }
    }
    if (nextIndex < 0) {
      element.append(document.createTextNode(message.slice(cursor)));
      return;
    }
    if (nextIndex > cursor) {
      element.append(document.createTextNode(message.slice(cursor, nextIndex)));
    }
    const span = document.createElement("span");
    span.className = "no-break";
    span.textContent = nextPhrase;
    element.append(span);
    cursor = nextIndex + nextPhrase.length;
  }
}

function setStatus(element, message, state = "idle", protectedPhrases = []) {
  if (!element) {
    return;
  }
  element.replaceChildren();
  appendProtectedMessage(element, message, protectedPhrases);
  element.dataset.state = state;
}

function syncButtons() {
  for (const button of demoButtons) {
    const selected = Number(button.dataset.demo) === demo;
    button.setAttribute("aria-pressed", String(selected));
  }
}

function publishState() {
  const state = {
    ready: Boolean(api?.runtime_demo && failureMessage.length === 0),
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
  if (!api) {
    return "正在启动 MoonBit p5 绘制层…";
  }
  demo = api.runtime_demo?.() ?? demo;
  syncButtons();
  return `当前：${DEMOS[demo].name} · ${DEMOS[demo].hint}`;
}

function refreshStatus(state = "ready") {
  const message = describeDemo();
  setStatus(status, message, state, DEMOS[demo]?.protectedPhrases ?? []);
  publishState();
}

function selectDemo(index) {
  if (!api?.runtime_set_demo) {
    return;
  }
  const next = Math.max(0, Math.min(DEMOS.length - 1, Number(index) | 0));
  api.runtime_set_demo(next);
  demo = next;
  refreshStatus();
}

function resetDemo() {
  if (!api?.runtime_reset) {
    return;
  }
  api.runtime_reset();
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

function bindControls() {
  for (const button of demoButtons) {
    button.addEventListener("click", () => selectDemo(button.dataset.demo));
  }
  resetButton?.addEventListener("click", resetDemo);
  motionToggle?.addEventListener("click", () => publishState());
  window.addEventListener("mo-creative-input", () => {
    demo = api?.runtime_demo?.() ?? demo;
    refreshStatus();
  });
}

bindControls();
publishState();
reduceMotionMedia?.addEventListener?.("change", () => publishState());

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
  try {
    demo = api.runtime_demo?.() ?? 0;
    refreshStatus();
    loading?.classList.add("is-hidden");
  } catch (error) {
    showFailure(`P5 Playground 启动失败：${error.message}`);
  }
});
