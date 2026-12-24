#!/usr/bin/env node

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = join(repoRoot, "_site");
const reportPath = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? join(resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR), "browser-smoke.json")
  : join(repoRoot, "artifacts", "browser-smoke.json");
const screenshotsDir = join(repoRoot, "docs", "images");
const withScreenshots = process.argv.includes("--screenshots");
const expectedEntries = [
  ["moon-runner", "./games/moon-runner/index.html"],
  ["star-merge", "./games/star-merge/index.html"],
  ["meteor-break", "./games/meteor-break/index.html"],
  ["moon-snake", "./games/moon-snake/index.html"],
  ["generative-orbit", "./sketches/generative-orbit/index.html"],
  ["particle-type", "./sketches/particle-type/index.html"],
  ["p5-playground", "./sketches/p5-playground/index.html"],
  ["frame-player", "./demos/frame-player/index.html"],
  ["video-player", "./demos/video-player/index.html"],
  ["image-playground", "./demos/image-playground/index.html"],
  ["typography-playground", "./demos/typography-playground/index.html"],
  ["audio-reactive-visualizer", "./demos/audio-reactive-visualizer/index.html"],
  ["platformer-lab", "./games/platformer-lab/index.html"],
];

function configuredLogicalDimension(value, fallback, minimum, maximum) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(minimum, Math.min(maximum, parsed));
}

function readManifestEntries() {
  const manifestPath = join(siteDir, "games.json");
  if (!existsSync(manifestPath)) {
    fail("_site/games.json is missing; run node scripts/build-showcase.mjs first");
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const categories = [
    ["games", false],
    ["sketches", true],
    ["demos", true],
  ];
  const entries = [];
  for (const [category, creative] of categories) {
    for (const item of manifest[category] ?? []) {
      const htmlPath = String(item.entry).replace(/^\.\//, "");
      const html = readFileSync(join(siteDir, htmlPath), "utf8");
      const stateKey = html.match(/data-state-key="([^"]+)"/)?.[1];
      if (!stateKey) {
        fail(`${item.title ?? item.id}: data-state-key is missing from ${htmlPath}`);
      }
      const logicalWidth = configuredLogicalDimension(
        html.match(/data-logical-width="([^"]+)"/)?.[1],
        960,
        320,
        1920,
      );
      const logicalHeight = configuredLogicalDimension(
        html.match(/data-logical-height="([^"]+)"/)?.[1],
        540,
        240,
        1920,
      );
      entries.push({
        id: item.id,
        title: item.title,
        path: htmlPath,
        stateKey,
        category,
        creative,
        logicalWidth,
        logicalHeight,
      });
    }
  }
  const ids = new Set();
  for (const entry of entries) {
    if (ids.has(entry.id)) {
      fail(`manifest exposes duplicate entry id: ${entry.id}`);
    }
    ids.add(entry.id);
  }
  if (entries.length !== expectedEntries.length) {
    fail(
      `manifest exposes ${entries.length} entries; expected ${expectedEntries.length}`,
    );
  }
  for (const [id, entryPath] of expectedEntries) {
    const entry = entries.find(item => item.id === id);
    if (!entry) {
      fail(`manifest is missing required entry: ${id}`);
    }
    if (entry.path !== entryPath.replace(/^\.\//, "")) {
      fail(`entry ${id} moved from ${entryPath} to ${entry.path}`);
    }
  }
  return { manifest, entries };
}

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".webm": "video/webm",
};

function fail(message) {
  throw new Error(message);
}

function entryRoutePattern(entry) {
  const escaped = entry.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`/${escaped}(?:\\?.*)?$`);
}

function mutateScoreEntryHtml(html) {
  const scriptPattern = /<script\b[^>]*\btype=["']module["'][^>]*>/i;
  const mutated = html.replace(scriptPattern, tag => {
    if (tag.includes("data-ambient-score")) {
      return tag;
    }
    return tag.replace(/>$/, ' data-ambient-score="pentatonic">');
  });
  if (mutated === html || !mutated.includes('data-ambient-score="pentatonic"')) {
    fail("shared score smoke: module script attribute mutation failed");
  }
  return mutated;
}

function mutatePageToolsHtml(html) {
  const markup = `
    <div data-command-deck hidden style="display: none" aria-hidden="true">
      <button type="button" data-command="7" data-screens="title">开始试炼</button>
      <button type="button" data-command="8" data-screens="planning combat">迎战</button>
      <button type="button" data-command="9">始终</button>
      <button type="button" data-command="10" disabled>禁用</button>
    </div>
    <button
      type="button"
      data-fullscreen-toggle
      style="position: absolute; left: -10000px; top: 0; width: 1px; height: 1px"
    >全屏</button>`;
  if (!html.includes("</body>")) {
    fail("shared page tools smoke: entry HTML is missing </body>");
  }
  const scriptPattern = /<script\b[^>]*\btype=["']module["'][^>]*>/i;
  const withGameStateKey = html.replace(scriptPattern, tag => {
    if (tag.includes("data-game-state-key")) {
      return tag;
    }
    return tag.replace(/>$/, ' data-game-state-key="__moCreativeGameState">');
  });
  if (withGameStateKey === html) {
    fail("shared page tools smoke: module script attribute mutation failed");
  }
  return withGameStateKey.replace("</body>", `${markup}\n  </body>`);
}

function bytesEqual(actual, expected) {
  return (
    actual.length === expected.length &&
    expected.every((value, index) => actual[index] === value)
  );
}

function repeatPixel(pixel, count) {
  return Array.from({ length: count }, () => pixel).flat();
}

const backgroundPixel = [255, 0, 255, 255];

const gameHintEntryIds = new Set([
  "moon-runner",
  "star-merge",
  "meteor-break",
  "moon-snake",
  "platformer-lab",
]);

const entryPanelIds = new Set([
  "p5-playground",
  "frame-player",
  "video-player",
  "image-playground",
  "typography-playground",
  "audio-reactive-visualizer",
]);

const entryHintIds = new Set([
  ...gameHintEntryIds,
  "generative-orbit",
  "particle-type",
]);

const entryChromeViewports = [
  { key: "desktop", width: 1280, height: 720 },
  { key: "desktopShort", width: 1280, height: 560 },
  { key: "mobile", width: 390, height: 844 },
  { key: "compact", width: 320, height: 667 },
  { key: "landscape", width: 568, height: 320 },
  { key: "landscapeWide", width: 844, height: 390 },
];

const compactLandscapeExtraViewports = [
  { key: "compactLandscape600", width: 600, height: 360 },
  { key: "compactLandscape667", width: 667, height: 375 },
  { key: "compactLandscape768", width: 768, height: 360 },
  { key: "compactLandscape900", width: 900, height: 420 },
  { key: "compactLandscape960", width: 960, height: 430 },
];

function isCompactLandscapeViewport(viewport) {
  return (
    viewport.height <= 480 &&
    viewport.width > viewport.height &&
    viewport.width >= 600 &&
    viewport.width <= 960
  );
}

const copyIntegrityViewports = [
  { key: "1280x800", width: 1280, height: 800 },
  { key: "390x844", width: 390, height: 844 },
  { key: "320x667", width: 320, height: 667 },
  { key: "844x390", width: 844, height: 390 },
];

const homeCopyIntegritySpec = {
  elements: [
    {
      selector: "#hero-title",
      expectedText: "用 MoonBit， 画一个可交互的宇宙。",
      protectedPhrases: ["宇宙。"],
    },
    {
      selector: "#runner-card-title",
      expectedText: "一次点击，跑进月面尘埃。",
      protectedPhrases: ["月面尘埃。"],
    },
    {
      selector: "#sketches-title",
      expectedText: "不是游戏，也能逐帧生成。",
      protectedPhrases: ["也能逐帧生成。"],
    },
  ],
  heroGradient: true,
};

const hintCopyIntegritySpecs = {
  "moon-runner": {
    selector: "#game-hint",
    expectedText:
      "单指跑酷 · 点击/空格跳跃 · 长按或再次点击冲刺 · P 暂停 · R 重开",
    protectedPhrases: ["P 暂停", "R 重开"],
  },
  "platformer-lab": {
    selector: "#game-hint",
    expectedText:
      "A / D 移动 · Space / W 跳跃 · 触屏左右移动、中间跳跃 · R 重开",
    protectedPhrases: ["触屏左右移动", "中间跳跃", "R 重开"],
  },
  "star-merge": {
    selector: "#game-hint",
    expectedText:
      "方向键 / WASD · 手机滑动 · R 重开 · 合并相同星核",
    protectedPhrases: ["星核"],
  },
  "moon-snake": {
    selector: "#game-hint",
    expectedText:
      "方向键 / WASD · 手机滑动转向 · R 重开 · 收集月壤补给",
    protectedPhrases: ["月壤补给"],
  },
  "generative-orbit": {
    selector: "#sketch-hint",
    expectedText:
      "种子驱动的粒子轨道 · p5 noise / random / transform",
    protectedPhrases: ["random / transform"],
  },
  "particle-type": {
    selector: "#sketch-hint",
    expectedText:
      "移动指针穿过粒子文字 · p5 input / particles / lifecycle",
    protectedPhrases: ["particles / lifecycle"],
  },
};

const p5CopyIntegritySpec = {
  staticKeyboard: {
    selector: ".status-line:not(#demo-status)",
    expectedText:
      "键盘：1–4 切换示例，R 重置；Flow 点击重置粒子、滚轮调整速度；Balls 点击或空格加球；Introduction 自动循环播放。",
    protectedPhrases: [
      "点击重置粒子",
      "滚轮调整速度",
      "点击或空格加球",
      "自动循环播放",
    ],
  },
  initialStatus: {
    selector: "#demo-status",
    expectedText:
      "当前：Shapes · 拖动绘制轨迹，R 清空，N 触发一次粒子爆发。",
    protectedPhrases: ["触发一次粒子爆发"],
  },
  demos: [
    {
      index: 0,
      name: "Shapes",
      selector: "#demo-status",
      expectedText:
        "当前：Shapes · 拖动绘制轨迹，R 清空，N 触发一次粒子爆发。",
      protectedPhrases: ["触发一次粒子爆发"],
    },
    {
      index: 1,
      name: "Flow",
      selector: "#demo-status",
      expectedText:
        "当前：Flow · 点击重新播种 300 个粒子，滚轮调整速度，R 重置。",
      protectedPhrases: ["滚轮调整速度", "R 重置"],
    },
    {
      index: 2,
      name: "Bouncing Balls",
      selector: "#demo-status",
      expectedText:
        "当前：Bouncing Balls · 点击或空格加球，按住指针推开小球，R 重置。",
      protectedPhrases: ["点击或空格加球", "指针"],
    },
    {
      index: 3,
      name: "Introduction",
      selector: "#demo-status",
      expectedText:
        "当前：Introduction · 20 秒自动循环的绘制层、宿主边界与 Surface 目标介绍。",
      protectedPhrases: ["宿主边界"],
    },
  ],
};

const typographyTextareaSpec = {
  selector: "#text-input",
  expectedRows: "4",
  expectedNormalizedText:
    "Host font metrics make honest line breaks. 浏览器提供 measureText，MoonBit 负责换行、对齐与行高。",
  expectedDefaultText:
    "Host font metrics\nmake honest line breaks.\n浏览器提供 measureText，MoonBit 负责换行、对齐与行高。",
  alternateText: "Restore probe\nline two",
};

async function touchSwipe(cdp, { x, y, distance = 280, steps = 12 }) {
  const pointAt = offset => ({
    x: Math.round(x),
    y: Math.round(y - offset),
    id: 1,
    radiusX: 2,
    radiusY: 2,
    force: 1,
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [pointAt(0)],
  });
  for (let step = 1; step <= steps; step += 1) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [pointAt((distance * step) / steps)],
    });
    await new Promise(resolve => setTimeout(resolve, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await new Promise(resolve => setTimeout(resolve, 450));
}

function startServer() {
  const server = createServer((request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const pathname = decodeURIComponent(url.pathname);
      const relative = pathname === "/" ? "index.html" : pathname.slice(1);
      const file = resolve(siteDir, relative);
      if (file !== siteDir && !file.startsWith(`${siteDir}${sep}`)) {
        response.writeHead(403);
        response.end("forbidden");
        return;
      }
      if (!existsSync(file) || !file.startsWith(siteDir)) {
        response.writeHead(404);
        response.end("not found");
        return;
      }
      const body = readFileSync(file);
      const contentType =
        mimeTypes[extname(file).toLowerCase()] ?? "application/octet-stream";
      const size = statSync(file).size;
      const range = request.headers.range;
      if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match) {
          response.writeHead(416, { "content-range": `bytes */${size}` });
          response.end();
          return;
        }
        const suffixLength = !match[1] && match[2] ? Number(match[2]) : 0;
        const start = match[1]
          ? Number(match[1])
          : suffixLength > 0
            ? Math.max(0, size - suffixLength)
            : 0;
        const requestedEnd = match[2] ? Number(match[2]) : size - 1;
        const end = Math.min(requestedEnd, size - 1);
        if (
          !Number.isFinite(start) ||
          !Number.isFinite(end) ||
          start > end ||
          start >= size
        ) {
          response.writeHead(416, { "content-range": `bytes */${size}` });
          response.end();
          return;
        }
        response.writeHead(206, {
          "content-type": contentType,
          "content-range": `bytes ${start}-${end}/${size}`,
          "content-length": end - start + 1,
          "accept-ranges": "bytes",
          "cache-control": "no-store",
        });
        response.end(body.subarray(start, end + 1));
        return;
      }
      response.writeHead(200, {
        "content-type": contentType,
        "content-length": size,
        "accept-ranges": "bytes",
        "cache-control": "no-store",
      });
      response.end(body);
    } catch (error) {
      response.writeHead(500);
      response.end(String(error));
    }
  });
  return new Promise((resolvePromise, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolvePromise({
        server,
        origin: `http://127.0.0.1:${server.address().port}`,
      });
    });
  });
}

async function measureCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("#game");
    if (!(canvas instanceof HTMLCanvasElement)) {
      return { error: "canvas is missing" };
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return { error: "2d context is unavailable" };
    }
    const box = canvas.getBoundingClientRect();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set();
    let count = 0;
    let sum = 0;
    let sumSquares = 0;
    const step = Math.max(1, Math.floor(canvas.width / 240));
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const offset = (y * canvas.width + x) * 4;
        const r = pixels[offset] >> 3;
        const g = pixels[offset + 1] >> 3;
        const b = pixels[offset + 2] >> 3;
        colors.add((r << 10) | (g << 5) | b);
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        sum += luma;
        sumSquares += luma * luma;
        count += 1;
      }
    }
    const mean = count > 0 ? sum / count : 0;
    const variance = count > 0 ? sumSquares / count - mean * mean : 0;
    return {
      width: canvas.width,
      height: canvas.height,
      cssWidth: box.width,
      cssHeight: box.height,
      imageSmoothingQuality:
        "imageSmoothingQuality" in context
          ? context.imageSmoothingQuality
          : null,
      distinctColors: colors.size,
      lumaMean: mean,
      lumaVariance: variance,
    };
  });
}

const VIEWPORT_TOLERANCE = 1;

function closeEnough(actual, expected, tolerance = VIEWPORT_TOLERANCE) {
  return (
    Number.isFinite(actual) &&
    Number.isFinite(expected) &&
    Math.abs(actual - expected) <= tolerance
  );
}

function expectedLogicalCssValues(logicalWidth, logicalHeight) {
  return {
    width: `${logicalWidth}px`,
    height: `${logicalHeight}px`,
    aspect: `${logicalWidth} / ${logicalHeight}`,
  };
}

function assertAbiViewportSnapshot(label, stage, diagnostic, abi) {
  if (
    !abi ||
    typeof abi !== "object" ||
    typeof abi.coarsePointer !== "boolean" ||
    typeof abi.portrait !== "boolean"
  ) {
    fail(
      `${label}: ${stage} ABI viewport snapshot is unavailable: ${JSON.stringify(abi)}`,
    );
  }
  for (const key of ["cssWidth", "cssHeight", "canvasWidth", "canvasHeight"]) {
    if (
      !Number.isFinite(abi[key]) ||
      !closeEnough(abi[key], diagnostic[key])
    ) {
      fail(
        `${label}: ${stage} ABI ${key} disagrees with __moCreativeViewport: ${JSON.stringify({ abi, diagnostic })}`,
      );
    }
  }
  if (
    abi.coarsePointer !== diagnostic.coarsePointer ||
    abi.portrait !== diagnostic.portrait ||
    abi.portrait !== (abi.cssWidth < abi.cssHeight)
  ) {
    fail(
      `${label}: ${stage} ABI coarsePointer/portrait disagrees with __moCreativeViewport: ${JSON.stringify({ abi, diagnostic })}`,
    );
  }
}

async function inspectBrowserViewport(page, label, expected) {
  try {
    await page.waitForFunction(
      () =>
        Boolean(window.__moCreativeViewport) &&
        typeof window.__moCreativeRuntime?.setLogicalSize === "function" &&
        typeof window.__moCreativeRuntime?.viewport === "function",
      null,
      { timeout: 10_000 },
    );
  } catch {
    fail(
      `${label}: window.__moCreativeViewport, runtime.setLogicalSize, or runtime.viewport is unavailable`,
    );
  }
  const snapshot = await page.evaluate(() => {
    const state = window.__moCreativeViewport;
    const canvas = document.querySelector("#game");
    const rect = canvas?.getBoundingClientRect();
    const style = document.documentElement.style;
    const cssWidth = Number(state?.cssWidth);
    const cssHeight = Number(state?.cssHeight);
    return {
      cssWidth,
      cssHeight,
      canvasWidth: Number(state?.canvasWidth),
      canvasHeight: Number(state?.canvasHeight),
      coarsePointer: state?.coarsePointer,
      portrait: state?.portrait,
      logicalWidth: Number(state?.logicalWidth),
      logicalHeight: Number(state?.logicalHeight),
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      rectWidth: rect?.width ?? 0,
      rectHeight: rect?.height ?? 0,
      coarseMedia: Boolean(window.matchMedia?.("(pointer: coarse)")?.matches),
      portraitDerived: cssWidth < cssHeight,
      cssVarWidth: style.getPropertyValue("--mo-logical-width").trim(),
      cssVarHeight: style.getPropertyValue("--mo-logical-height").trim(),
      cssVarAspect: style.getPropertyValue("--mo-logical-aspect").trim(),
      backingWidth: canvas instanceof HTMLCanvasElement ? canvas.width : 0,
      backingHeight: canvas instanceof HTMLCanvasElement ? canvas.height : 0,
      hasSetLogicalSize:
        typeof window.__moCreativeRuntime?.setLogicalSize === "function",
      abiViewport:
        typeof window.__moCreativeRuntime?.viewport === "function"
          ? window.__moCreativeRuntime.viewport()
          : null,
    };
  });
  for (const key of [
    "cssWidth",
    "cssHeight",
    "canvasWidth",
    "canvasHeight",
    "logicalWidth",
    "logicalHeight",
  ]) {
    if (!Number.isFinite(snapshot[key])) {
      fail(
        `${label}: __moCreativeViewport.${key} must be finite: ${JSON.stringify(snapshot)}`,
      );
    }
  }
  if (
    !closeEnough(snapshot.cssWidth, snapshot.innerWidth) ||
    !closeEnough(snapshot.cssHeight, snapshot.innerHeight)
  ) {
    fail(
      `${label}: viewport diagnostic CSS size does not match window.innerWidth/innerHeight: ${JSON.stringify(snapshot)}`,
    );
  }
  if (
    !closeEnough(snapshot.canvasWidth, snapshot.rectWidth) ||
    !closeEnough(snapshot.canvasHeight, snapshot.rectHeight)
  ) {
    fail(
      `${label}: viewport diagnostic canvas size does not match getBoundingClientRect: ${JSON.stringify(snapshot)}`,
    );
  }
  if (
    typeof snapshot.coarsePointer !== "boolean" ||
    snapshot.coarsePointer !== snapshot.coarseMedia
  ) {
    fail(
      `${label}: coarsePointer does not match matchMedia("(pointer: coarse)"): ${JSON.stringify(snapshot)}`,
    );
  }
  if (
    typeof snapshot.portrait !== "boolean" ||
    snapshot.portrait !== snapshot.portraitDerived
  ) {
    fail(
      `${label}: portrait must equal cssWidth < cssHeight: ${JSON.stringify(snapshot)}`,
    );
  }
  if (
    snapshot.logicalWidth !== expected.logicalWidth ||
    snapshot.logicalHeight !== expected.logicalHeight
  ) {
    fail(
      `${label}: logical size mismatch, expected ${expected.logicalWidth}x${expected.logicalHeight}: ${JSON.stringify(snapshot)}`,
    );
  }
  const expectedVars = expectedLogicalCssValues(
    expected.logicalWidth,
    expected.logicalHeight,
  );
  if (
    snapshot.cssVarWidth !== expectedVars.width ||
    snapshot.cssVarHeight !== expectedVars.height ||
    snapshot.cssVarAspect !== expectedVars.aspect
  ) {
    fail(
      `${label}: logical CSS custom properties mismatch, expected ${JSON.stringify(expectedVars)}: ${JSON.stringify(snapshot)}`,
    );
  }
  if (
    snapshot.backingWidth <= 0 ||
    snapshot.backingHeight <= 0 ||
    !snapshot.hasSetLogicalSize
  ) {
    fail(
      `${label}: canvas backing store or runtime.setLogicalSize is unavailable: ${JSON.stringify(snapshot)}`,
    );
  }
  assertAbiViewportSnapshot(
    label,
    "boot/resized diagnostic",
    snapshot,
    snapshot.abiViewport,
  );
  return snapshot;
}

async function waitForDiagnosticSync(page, timeout = 5_000) {
  await page
    .waitForFunction(
      tolerance => {
        const state = window.__moCreativeViewport;
        const canvas = document.querySelector("#game");
        const rect = canvas?.getBoundingClientRect();
        if (!state || !rect) {
          return false;
        }
        return (
          Math.abs(Number(state.cssWidth) - window.innerWidth) <= tolerance &&
          Math.abs(Number(state.cssHeight) - window.innerHeight) <= tolerance &&
          Math.abs(Number(state.canvasWidth) - rect.width) <= tolerance &&
          Math.abs(Number(state.canvasHeight) - rect.height) <= tolerance
        );
      },
      VIEWPORT_TOLERANCE,
      { timeout },
    )
    .catch(() => {});
}

async function inspectControlTargets(
  page,
  label,
  { minWidth = 24, minHeight = 24 } = {},
) {
  const targets = await page.evaluate(() =>
    [...document.querySelectorAll("input, select, button")]
      .map(element => {
        if (element.disabled) {
          return null;
        }
        const controlRect = element.getBoundingClientRect();
        const controlStyle = getComputedStyle(element);
        if (
          controlRect.width <= 0 ||
          controlRect.height <= 0 ||
          controlStyle.display === "none" ||
          controlStyle.visibility === "hidden"
        ) {
          return null;
        }
        const target =
          element.matches('input[type="checkbox"]')
            ? (element.closest("label") ?? element)
            : element;
        const rect = target.getBoundingClientRect();
        const style = getComputedStyle(target);
        if (
          rect.width <= 0 ||
          rect.height <= 0 ||
          style.display === "none" ||
          style.visibility === "hidden"
        ) {
          return null;
        }
        return {
          control:
            element.id ||
            element.getAttribute("aria-label") ||
            element.tagName.toLowerCase(),
          type: element.getAttribute("type") ?? "",
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        };
      })
      .filter(Boolean),
  );
  const undersized = targets.filter(
    target => target.width < minWidth || target.height < minHeight,
  );
  if (undersized.length > 0) {
    fail(
      `${label}: interactive controls must be at least ${minWidth}x${minHeight}: ${JSON.stringify(undersized)}`,
    );
  }
  return targets.length;
}

async function inspectHomeReadability(page, label) {
  const audit = await page.evaluate(() => {
    const isVisible = element => {
      if (
        !element ||
        element.closest(".sr-only") ||
        element.closest('[aria-hidden="true"]')
      ) {
        return false;
      }
      const style = getComputedStyle(element);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number.parseFloat(style.opacity) <= 0
      ) {
        return false;
      }
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const directText = element => {
      let text = "";
      for (const node of element.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          text += node.textContent;
        }
      }
      return text.replace(/\s+/g, " ").trim();
    };
    const interactiveSelector =
      "a[href], button, input:not([type='hidden']), select, textarea, " +
      "[tabindex]:not([tabindex='-1'])";
    const targets = [...document.querySelectorAll(interactiveSelector)];
    const visibleTargets = targets.filter(
      element => element.disabled !== true && isVisible(element),
    );
    const undersizedTargets = [];
    for (const element of visibleTargets) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 24 || rect.height < 24) {
        undersizedTargets.push({
          tag: element.tagName.toLowerCase(),
          id: element.id || "",
          className: element.className || "",
          name:
            (element.getAttribute("aria-label") || element.textContent || "")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 40),
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
        });
      }
    }
    const smallText = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.namespaceURI !== "http://www.w3.org/1999/xhtml") {
        continue;
      }
      const text = directText(element);
      if (!text || !isVisible(element)) {
        continue;
      }
      const fontSize = Number.parseFloat(getComputedStyle(element).fontSize);
      if (!Number.isFinite(fontSize) || fontSize < 12) {
        smallText.push({
          tag: element.tagName.toLowerCase(),
          id: element.id || "",
          className: element.className || "",
          text: text.slice(0, 40),
          fontSize,
        });
      }
    }
    return {
      visibleTargetCount: visibleTargets.length,
      undersizedTargets,
      smallText,
    };
  });
  if (audit.undersizedTargets.length > 0) {
    fail(
      `${label}: home interactive targets must be at least 24x24: ${JSON.stringify(audit.undersizedTargets)}`,
    );
  }
  if (audit.smallText.length > 0) {
    fail(
      `${label}: home visible text must be at least 12px: ${JSON.stringify(audit.smallText)}`,
    );
  }
  return audit;
}

async function inspectCompactLandscapePanel(page, label, viewport, pageErrors) {
  const at = `${label} at ${viewport.key} ${viewport.width}x${viewport.height}`;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(60);
  const compact = await page.evaluate(() => {
    const round = value => Math.round(value * 10) / 10;
    const round2 = value => Math.round(value * 100) / 100;
    const isVisible = element => {
      if (!element || element.closest(".sr-only")) {
        return false;
      }
      const style = getComputedStyle(element);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number.parseFloat(style.opacity) <= 0
      ) {
        return false;
      }
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const measureRect = rect => ({
      left: round(rect.left),
      right: round(rect.right),
      top: round(rect.top),
      bottom: round(rect.bottom),
      width: round(rect.width),
      height: round(rect.height),
    });
    const measure = element => {
      if (!element) {
        return null;
      }
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return {
        visible: isVisible(element),
        ...measureRect(rect),
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        position: style.position,
        computedTop: style.top,
      };
    };
    const headerElement = document.querySelector(".page-header");
    const stageElement = document.querySelector(".stage");
    const footerElement = document.querySelector(".page-footer");
    const shellElement = document.querySelector(".sketch-shell");
    const panelElement = document.querySelector(".entry-panel");
    const header = measure(headerElement);
    const stage = measure(stageElement);
    const footer = measure(footerElement);
    const shell = measure(shellElement);
    const panel = measure(panelElement);
    const headerRect = headerElement?.getBoundingClientRect();
    const stageRect = stageElement?.getBoundingClientRect();
    const footerRect = footerElement?.getBoundingClientRect();
    const shellRect = shellElement?.getBoundingClientRect();
    const panelRect = panelElement?.getBoundingClientRect();
    const stickyStyle = shellElement ? getComputedStyle(shellElement) : null;
    const sticky = stickyStyle
      ? {
          position: stickyStyle.position,
          top: Number.parseFloat(stickyStyle.top),
          computedTop: stickyStyle.top,
        }
      : null;
    const isInside = (rect, containerRect) =>
      Boolean(
        rect &&
          containerRect &&
          rect.left >= containerRect.left - 1 &&
          rect.right <= containerRect.right + 1 &&
          rect.top >= containerRect.top - 1 &&
          rect.bottom <= containerRect.bottom + 1,
      );
    const gap =
      shellRect && panelRect ? round2(panelRect.left - shellRect.right) : null;
    const stageColumnWidth =
      shellRect && panelRect
        ? round2(shellRect.width + panelRect.width + gap)
        : null;
    const overlapX =
      shellRect && panelRect
        ? Math.max(
            0,
            Math.min(shellRect.right, panelRect.right) -
              Math.max(shellRect.left, panelRect.left),
          )
        : 0;
    const overlapY =
      shellRect && panelRect
        ? Math.max(
            0,
            Math.min(shellRect.bottom, panelRect.bottom) -
              Math.max(shellRect.top, panelRect.top),
          )
        : 0;
    const overlapArea =
      overlapX > 0 && overlapY > 0 ? overlapX * overlapY : 0;
    const describeElement = element => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        type: element.getAttribute("type"),
        className:
          typeof element.className === "string" ? element.className : "",
        visible: isVisible(element),
        disabled: element.disabled === true,
        rect: measureRect(rect),
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        insidePanel: isInside(rect, panelRect),
        horizontalOverflow:
          element.clientWidth > 0 &&
          element.scrollWidth > element.clientWidth + 1,
      };
    };
    const interactiveElements = [
      ...document.querySelectorAll("input, select, button, textarea"),
    ].filter(isVisible);
    const interactive = interactiveElements.map(describeElement);
    const styledElements = [
      ...document.querySelectorAll(".control, .demo-button, .button"),
    ].filter(isVisible);
    const styled = styledElements.map(describeElement);
    const styledOverlaps = [];
    let maxStyledOverlapArea = 0;
    for (let firstIndex = 0; firstIndex < styledElements.length; firstIndex += 1) {
      const firstRect = styledElements[firstIndex].getBoundingClientRect();
      for (
        let secondIndex = firstIndex + 1;
        secondIndex < styledElements.length;
        secondIndex += 1
      ) {
        const secondRect = styledElements[secondIndex].getBoundingClientRect();
        const pairOverlapX = Math.max(
          0,
          Math.min(firstRect.right, secondRect.right) -
            Math.max(firstRect.left, secondRect.left),
        );
        const pairOverlapY = Math.max(
          0,
          Math.min(firstRect.bottom, secondRect.bottom) -
            Math.max(firstRect.top, secondRect.top),
        );
        const area = pairOverlapX * pairOverlapY;
        if (area > maxStyledOverlapArea) {
          maxStyledOverlapArea = area;
        }
        if (area > 0.5) {
          styledOverlaps.push({
            first: styled[firstIndex],
            second: styled[secondIndex],
            overlapArea: round2(area),
          });
        }
      }
    }
    const textareaElement = document.querySelector("#text-input");
    const textarea = textareaElement
      ? {
          ...describeElement(textareaElement),
          rows: textareaElement.getAttribute("rows"),
        }
      : null;
    return {
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
      scrollY: round2(window.scrollY),
      documentScrollWidth: document.documentElement.scrollWidth,
      documentScrollHeight: document.documentElement.scrollHeight,
      header,
      stage,
      footer,
      shell,
      panel,
      sticky,
      gap,
      stageColumnWidth,
      headerStageWidthDelta:
        headerRect && stageRect ? round2(stageRect.width - headerRect.width) : null,
      footerHeaderWidthDelta:
        footerRect && headerRect && isVisible(footerElement)
          ? round2(footerRect.width - headerRect.width)
          : null,
      overlapArea: round2(overlapArea),
      shellInsideStage: isInside(shellRect, stageRect),
      panelInsideStage: isInside(panelRect, stageRect),
      controls: {
        interactiveVisibleCount: interactive.length,
        interactiveOutOfBoundsCount: interactive.filter(
          item => !item.insidePanel,
        ).length,
        interactiveOverflowCount: interactive.filter(
          item => item.horizontalOverflow,
        ).length,
        styledVisibleCount: styled.length,
        styledOutOfBoundsCount: styled.filter(item => !item.insidePanel).length,
        styledOverflowCount: styled.filter(item => item.horizontalOverflow)
          .length,
        styledOverlapPairCount: styledOverlaps.length,
        maxStyledOverlapArea: round2(maxStyledOverlapArea),
        interactive,
        styled,
        styledOverlaps,
      },
      textarea,
    };
  });

  if (Math.abs(compact.scrollY) > 0.5) {
    fail(
      `${at}: compact landscape probe must start at scroll top 0: ${JSON.stringify({ viewport: `${viewport.width}x${viewport.height}`, scrollY: compact.scrollY, shell: compact.shell })}`,
    );
  }
  if (!compact.shell?.visible || !compact.panel?.visible) {
    fail(
      `${at}: compact landscape shell and panel must both be visible: ${JSON.stringify({ shell: compact.shell, panel: compact.panel })}`,
    );
  }
  if (compact.panel.width < 280 || compact.panel.width > 321) {
    fail(
      `${at}: compact landscape panel width must be 280..321px: ${JSON.stringify({ viewport: `${viewport.width}x${viewport.height}`, shell: compact.shell, panel: compact.panel, stage: compact.stage })}`,
    );
  }
  if (compact.shell.width < 280) {
    fail(
      `${at}: compact landscape shell width must be at least 280px: ${JSON.stringify({ viewport: `${viewport.width}x${viewport.height}`, shell: compact.shell, panel: compact.panel, stage: compact.stage })}`,
    );
  }
  if (compact.overlapArea > 0) {
    fail(
      `${at}: compact landscape panel must not overlap the shell: ${JSON.stringify({ overlapArea: compact.overlapArea, shell: compact.shell, panel: compact.panel, gap: compact.gap })}`,
    );
  }
  if (compact.shell.top < -1 || compact.shell.bottom > compact.viewportHeight + 1) {
    fail(
      `${at}: compact landscape shell must be fully visible on initial load: ${JSON.stringify({ shell: compact.shell, viewportHeight: compact.viewportHeight, scrollY: compact.scrollY })}`,
    );
  }
  if (
    compact.gap === null ||
    compact.panel.left < compact.shell.right + 4 ||
    Math.abs(compact.panel.top - compact.shell.top) > 1.5
  ) {
    fail(
      `${at}: compact landscape shell and panel must be side-by-side and top-aligned: ${JSON.stringify({ shell: compact.shell, panel: compact.panel, gap: compact.gap })}`,
    );
  }
  if (
    Math.abs(compact.stage.width - compact.stageColumnWidth) > 1
  ) {
    fail(
      `${at}: compact landscape stage must fill both columns and the gap: ${JSON.stringify({ stage: compact.stage, shell: compact.shell, panel: compact.panel, gap: compact.gap, stageColumnWidth: compact.stageColumnWidth })}`,
    );
  }
  if (!compact.shellInsideStage || !compact.panelInsideStage) {
    fail(
      `${at}: compact landscape shell and panel must stay inside .stage bounds: ${JSON.stringify({ stage: compact.stage, shell: compact.shell, panel: compact.panel, shellInsideStage: compact.shellInsideStage, panelInsideStage: compact.panelInsideStage })}`,
    );
  }
  if (!compact.sticky || compact.sticky.position !== "sticky") {
    fail(
      `${at}: compact landscape .sketch-shell position must be sticky: ${JSON.stringify({ sticky: compact.sticky, shell: compact.shell, panel: compact.panel })}`,
    );
  }
  if (!Number.isFinite(compact.sticky.top) || Math.abs(compact.sticky.top - 8) > 1) {
    fail(
      `${at}: compact landscape .sketch-shell sticky top must be 8px +/- 1px: ${JSON.stringify({ sticky: compact.sticky, shell: compact.shell, panel: compact.panel })}`,
    );
  }

  const interactiveOutOfBounds = compact.controls.interactive.filter(
    item => !item.insidePanel,
  );
  if (interactiveOutOfBounds.length > 0) {
    fail(
      `${at}: visible interactive controls must stay inside the compact landscape panel: ${JSON.stringify({ panel: compact.panel, controls: interactiveOutOfBounds })}`,
    );
  }
  const interactiveOverflow = compact.controls.interactive.filter(
    item => item.horizontalOverflow,
  );
  if (interactiveOverflow.length > 0) {
    fail(
      `${at}: visible interactive controls must not overflow horizontally in compact landscape: ${JSON.stringify({ panel: compact.panel, controls: interactiveOverflow })}`,
    );
  }
  const styledOutOfBounds = compact.controls.styled.filter(
    item => !item.insidePanel,
  );
  if (styledOutOfBounds.length > 0) {
    fail(
      `${at}: visible .control/.demo-button/.button elements must stay inside the compact landscape panel: ${JSON.stringify({ panel: compact.panel, elements: styledOutOfBounds })}`,
    );
  }
  const styledOverflow = compact.controls.styled.filter(
    item => item.horizontalOverflow,
  );
  if (styledOverflow.length > 0) {
    fail(
      `${at}: visible .control/.demo-button/.button elements must not overflow horizontally in compact landscape: ${JSON.stringify({ panel: compact.panel, elements: styledOverflow })}`,
    );
  }
  if (
    compact.controls.styledOverlapPairCount > 0 ||
    compact.controls.maxStyledOverlapArea > 0.5
  ) {
    fail(
      `${at}: visible .control/.demo-button/.button elements must not overlap in compact landscape: ${JSON.stringify({ panel: compact.panel, maxStyledOverlapArea: compact.controls.maxStyledOverlapArea, overlaps: compact.controls.styledOverlaps })}`,
    );
  }

  if (compact.textarea) {
    if (compact.textarea.rows !== "4") {
      fail(
        `${at}: compact landscape Typography textarea must keep rows="4": ${JSON.stringify({ textarea: compact.textarea, panel: compact.panel })}`,
      );
    }
    if (!compact.textarea.visible || compact.textarea.clientHeight <= 0) {
      fail(
        `${at}: compact landscape Typography textarea must be visible with clientHeight > 0: ${JSON.stringify({ textarea: compact.textarea, panel: compact.panel })}`,
      );
    }
    if (
      compact.textarea.scrollHeight >
      compact.textarea.clientHeight + 1
    ) {
      fail(
        `${at}: compact landscape Typography textarea must not scroll vertically: ${JSON.stringify({ textarea: compact.textarea, panel: compact.panel })}`,
      );
    }
    if (compact.textarea.scrollWidth > compact.textarea.clientWidth + 1) {
      fail(
        `${at}: compact landscape Typography textarea must not scroll horizontally: ${JSON.stringify({ textarea: compact.textarea, panel: compact.panel })}`,
      );
    }
    if (!compact.textarea.insidePanel) {
      fail(
        `${at}: compact landscape Typography textarea must stay inside the panel: ${JSON.stringify({ textarea: compact.textarea, panel: compact.panel })}`,
      );
    }
  }

  const initialShellTop = compact.shell.top;
  const threshold = Math.round((initialShellTop - 7) * 100) / 100;
  let stickyScroll = null;
  try {
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await page.waitForTimeout(120);
    const postScroll = await page.evaluate(() => {
      const round = value => Math.round(value * 10) / 10;
      const shell = document.querySelector(".sketch-shell");
      if (!shell) {
        return null;
      }
      const rect = shell.getBoundingClientRect();
      const style = getComputedStyle(shell);
      return {
        scrollY: round(window.scrollY),
        maxScrollY: round(
          Math.max(0, document.documentElement.scrollHeight - innerHeight),
        ),
        viewportHeight: innerHeight,
        shellTop: round(rect.top),
        shellBottom: round(rect.bottom),
        stickyPosition: style.position,
        stickyTop: Number.parseFloat(style.top),
      };
    });
    if (!postScroll) {
      fail(
        `${at}: compact landscape sticky scroll probe lost .sketch-shell: ${JSON.stringify({ initialShellTop, scrollY: null, shell: null })}`,
      );
    }
    const fullyVisible =
      postScroll.shellTop >= -1 &&
      postScroll.shellBottom <= postScroll.viewportHeight + 1;
    const thresholdCrossed = postScroll.scrollY >= threshold;
    const pinned = Math.abs(postScroll.shellTop - 8) <= 1;
    stickyScroll = {
      initialShellTop,
      threshold,
      scrollY: postScroll.scrollY,
      maxScrollY: postScroll.maxScrollY,
      viewportHeight: postScroll.viewportHeight,
      shellTop: postScroll.shellTop,
      shellBottom: postScroll.shellBottom,
      stickyPosition: postScroll.stickyPosition,
      stickyTop: postScroll.stickyTop,
      thresholdCrossed,
      fullyVisible,
      pinned,
    };
    if (!fullyVisible) {
      fail(
        `${at}: compact landscape shell must remain fully visible after scrolling to the bottom: ${JSON.stringify({ ...stickyScroll, shell: compact.shell, panel: compact.panel })}`,
      );
    }
    if (thresholdCrossed && !pinned) {
      fail(
        `${at}: compact landscape shell must pin at 8px +/- 1px after crossing the sticky threshold: ${JSON.stringify({ ...stickyScroll, shell: compact.shell, panel: compact.panel })}`,
      );
    }
  } finally {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(60);
    const restored = await page.evaluate(() => ({
      scrollY: Math.round(window.scrollY * 10) / 10,
      shellTop: document.querySelector(".sketch-shell")
        ? Math.round(
            document.querySelector(".sketch-shell").getBoundingClientRect().top *
              10,
          ) / 10
        : null,
    }));
    if (Math.abs(restored.scrollY) > 0.5) {
      fail(
        `${at}: compact landscape sticky scroll probe failed to restore scroll to top 0: ${JSON.stringify({ restored, initialShellTop, stickyScroll })}`,
      );
    }
  }

  if (pageErrors.length > 0) {
    fail(
      `${at}: compact landscape panel probe observed page errors: ${JSON.stringify({ viewport: `${viewport.width}x${viewport.height}`, pageErrors, compact, stickyScroll })}`,
    );
  }
  compact.stickyScroll = stickyScroll;
  return compact;
}

async function inspectEntryChrome(page, label, options) {
  const {
    expectPanel,
    expectHint,
    isGame,
    expectedTitle,
    expectedFooterToken,
  } = options;
  const measurements = {};
  const compactPageErrors = [];
  const onCompactPageError = error => compactPageErrors.push(error.message);
  if (expectPanel) {
    page.on("pageerror", onCompactPageError);
  }
  const viewports = expectPanel
    ? [...entryChromeViewports, ...compactLandscapeExtraViewports]
    : entryChromeViewports;
  for (const viewport of viewports) {
    const compactLandscape =
      expectPanel && isCompactLandscapeViewport(viewport);
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.waitForTimeout(150);
    if (compactLandscape) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(60);
    }
    const chrome = await page.evaluate(() => {
      const isVisible = element => {
        if (!element || element.closest(".sr-only")) {
          return false;
        }
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          Number.parseFloat(style.opacity) > 0 &&
          rect.width > 0 &&
          rect.height > 0
        );
      };
      const measure = element => {
        if (!element) {
          return null;
        }
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          visible: isVisible(element),
          display: style.display,
          visibility: style.visibility,
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          top: Math.round(rect.top * 10) / 10,
          bottom: Math.round(rect.bottom * 10) / 10,
          fontSize: Number.parseFloat(style.fontSize),
          lineHeight: Number.parseFloat(style.lineHeight),
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          text: element.textContent?.replace(/\s+/g, " ").trim() ?? "",
        };
      };
      const readableSelectors = [
        ".control",
        ".control > span:first-child",
        ".status-line",
        ".export-status",
        ".host-label",
        ".host-label span",
        ".text-hint",
        ".demo-button",
        ".demo-index",
        ".button",
        ".motion-toggle",
        "#game-hint",
        "#sketch-hint",
        ".hint",
        "select",
        "input",
        "textarea",
        ".attribution",
        ".page-footer",
      ];
      const labelFonts = [];
      for (const selector of readableSelectors) {
        for (const element of document.querySelectorAll(selector)) {
          if (!isVisible(element)) {
            continue;
          }
          labelFonts.push({
            selector,
            fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
          });
        }
      }
      const shell = document.querySelector(".sketch-shell, .game-shell");
      const panel = document.querySelector(".entry-panel");
      let overlap = null;
      if (shell && panel) {
        const shellRect = shell.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const overlapX = Math.max(
          0,
          Math.min(shellRect.right, panelRect.right) -
            Math.max(shellRect.left, panelRect.left),
        );
        const overlapY = Math.max(
          0,
          Math.min(shellRect.bottom, panelRect.bottom) -
            Math.max(shellRect.top, panelRect.top),
        );
        overlap = Math.round(overlapX * overlapY);
      }
      const title = document.querySelector("h1");
      const footer = document.querySelector(".page-footer");
      return {
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        h1Count: document.querySelectorAll("h1").length,
        header: measure(document.querySelector(".page-header")),
        brand: measure(document.querySelector(".entry-brand")),
        mark: measure(document.querySelector(".entry-mark")),
        brandStrong: measure(
          document.querySelector(".entry-brand-copy strong"),
        ),
        brandSmall: measure(document.querySelector(".entry-brand-copy small")),
        title: title
          ? {
              ...measure(title),
              tag: title.tagName.toLowerCase(),
            }
          : null,
        footer: footer
          ? {
              ...measure(footer),
              text: footer.textContent?.replace(/\s+/g, " ").trim() ?? "",
            }
          : null,
        stage: measure(document.querySelector(".stage")),
        shell: measure(shell),
        panel: measure(panel),
        overlap,
        hint: measure(document.querySelector("#game-hint, #sketch-hint")),
        minLabelFont: labelFonts.length
          ? Math.min(...labelFonts.map(item => item.fontSize))
          : null,
        undersizedLabels: labelFonts
          .filter(item => !(item.fontSize >= 12))
          .map(item => ({
            selector: item.selector,
            fontSize: item.fontSize,
          })),
      };
    });
    const at = `${label} at ${viewport.key} ${viewport.width}x${viewport.height}`;
    const shortLandscape =
      viewport.height <= 480 &&
      viewport.width <= 960 &&
      viewport.width > viewport.height;
    if (chrome.scrollWidth > chrome.viewportWidth + 1) {
      fail(
        `${at}: entry page introduced horizontal overflow: ${chrome.scrollWidth} > ${chrome.viewportWidth}`,
      );
    }
    if (!chrome.header?.visible || chrome.header.height < 36) {
      fail(
        `${at}: visible page header must be at least 36px high: ${JSON.stringify(chrome.header)}`,
      );
    }
    if (
      !chrome.brand?.visible ||
      !chrome.mark?.visible ||
      chrome.mark.width < 24 ||
      chrome.mark.height < 24
    ) {
      fail(
        `${at}: entry brand or favicon mark is missing: ${JSON.stringify({ brand: chrome.brand, mark: chrome.mark })}`,
      );
    }
    if (
      chrome.brandStrong?.text !== "Mo Creative" ||
      chrome.brandStrong.fontSize < 13
    ) {
      fail(
        `${at}: brand label must read "Mo Creative" at 13px or larger: ${JSON.stringify(chrome.brandStrong)}`,
      );
    }
    const categoryLabel = isGame ? "可玩示例" : "创意示例";
    if (
      chrome.brandSmall?.text !== categoryLabel ||
      chrome.brandSmall.fontSize < 12
    ) {
      fail(
        `${at}: brand category label must read "${categoryLabel}" at 12px or larger: ${JSON.stringify(chrome.brandSmall)}`,
      );
    }
    if (
      chrome.h1Count !== 1 ||
      chrome.title?.tag !== "h1" ||
      !chrome.title.visible ||
      !chrome.title.text ||
      chrome.title.text !== expectedTitle ||
      chrome.title.fontSize < 16 ||
      !Number.isFinite(chrome.title.lineHeight) ||
      chrome.title.lineHeight / chrome.title.fontSize < 1.1 ||
      chrome.title.scrollWidth > chrome.title.clientWidth + 1
    ) {
      fail(
        `${at}: visible h1 title is missing, clipped, mislabeled, or too small: ${JSON.stringify({ h1Count: chrome.h1Count, title: chrome.title, expectedTitle })}`,
      );
    }
    if (chrome.footer?.visible) {
      if (
        !chrome.footer.text.includes("Mo Creative showcase") ||
        !chrome.footer.text.includes(expectedFooterToken) ||
        chrome.footer.fontSize < 12
      ) {
        fail(
          `${at}: visible footer must name the entry at 12px or larger: ${JSON.stringify(chrome.footer)}`,
        );
      }
    } else if (!shortLandscape) {
      fail(
        `${at}: visible page footer is required outside short landscape: ${JSON.stringify(chrome.footer)}`,
      );
    }
    if (!chrome.stage?.visible) {
      fail(
        `${at}: .stage is missing or invisible: ${JSON.stringify(chrome.stage)}`,
      );
    }
    if (Math.abs(chrome.stage.width - chrome.header.width) > 1) {
      fail(
        `${at}: header and stage widths must align: header=${chrome.header.width}, stage=${chrome.stage.width}`,
      );
    }
    if (
      chrome.footer?.visible &&
      Math.abs(chrome.footer.width - chrome.header.width) > 1
    ) {
      fail(
        `${at}: footer and header widths must align: footer=${chrome.footer.width}, header=${chrome.header.width}`,
      );
    }
    if (!chrome.shell?.visible) {
      fail(
        `${at}: canvas shell is missing or invisible: ${JSON.stringify(chrome.shell)}`,
      );
    }
    if (expectPanel) {
      const desktop = viewport.width >= 861;
      if (!chrome.panel?.visible) {
        fail(
          `${at}: .entry-panel is missing or invisible: ${JSON.stringify(chrome.panel)}`,
        );
      }
      if (chrome.panel.width < 280) {
        fail(`${at}: .entry-panel is too narrow: ${chrome.panel.width}px`);
      }
      if ((chrome.overlap ?? 0) > 0) {
        fail(
          `${at}: .entry-panel overlaps the canvas shell by ${chrome.overlap} px²: ${JSON.stringify({ shell: chrome.shell, panel: chrome.panel })}`,
        );
      }
      if (!compactLandscape) {
        if (desktop && chrome.panel.left < chrome.shell.right - 1) {
          fail(
            `${at}: desktop .entry-panel must sit to the right of the canvas shell: ${JSON.stringify({ shell: chrome.shell, panel: chrome.panel })}`,
          );
        }
        if (!desktop && chrome.panel.top < chrome.shell.bottom - 1) {
          fail(
            `${at}: ${viewport.key} .entry-panel must sit below the canvas shell: ${JSON.stringify({ shell: chrome.shell, panel: chrome.panel })}`,
          );
        }
        if (!desktop && Math.abs(chrome.panel.width - chrome.stage.width) > 1) {
          fail(
            `${at}: stacked .entry-panel must span the stage width: panel=${chrome.panel.width}, stage=${chrome.stage.width}`,
          );
        }
        if (
          chrome.panel.left < chrome.stage.left - 1 ||
          chrome.panel.right > chrome.stage.right + 1 ||
          chrome.panel.top < chrome.stage.top - 1 ||
          chrome.panel.bottom > chrome.stage.bottom + 1
        ) {
          fail(
            `${at}: .entry-panel must stay inside .stage bounds: ${JSON.stringify({ stage: chrome.stage, panel: chrome.panel })}`,
          );
        }
      }
    } else if (chrome.panel) {
      fail(`${at}: game and sketch entries must not add an .entry-panel`);
    }
    if (expectHint) {
      if (
        !chrome.hint?.visible ||
        !chrome.hint.text ||
        chrome.hint.fontSize < 12 ||
        !Number.isFinite(chrome.hint.lineHeight) ||
        chrome.hint.lineHeight / chrome.hint.fontSize < 1.4 ||
        chrome.hint.scrollWidth > chrome.hint.clientWidth + 1
      ) {
        fail(
          `${at}: entry hint must stay visible, at least 12px with 1.4 line height, and unclipped: ${JSON.stringify(chrome.hint)}`,
        );
      }
    }
    if (
      chrome.minLabelFont === null ||
      chrome.minLabelFont < 12 ||
      chrome.undersizedLabels.length > 0
    ) {
      fail(
        `${at}: visible labels and controls must use at least 12px text: ${JSON.stringify({ minLabelFont: chrome.minLabelFont, undersizedLabels: chrome.undersizedLabels.slice(0, 12) })}`,
      );
    }
    const touchViewport = viewport.width <= 760 || shortLandscape;
    const targetCount = await inspectControlTargets(
      page,
      at,
      touchViewport
        ? { minWidth: 44, minHeight: 44 }
        : { minWidth: 24, minHeight: 24 },
    );
    const summary = {
      viewport: `${viewport.width}x${viewport.height}`,
      scrollWidth: chrome.scrollWidth,
      scrollHeight: chrome.scrollHeight,
      headerHeight: chrome.header.height,
      headerWidth: chrome.header.width,
      stageWidth: chrome.stage.width,
      footerVisible: chrome.footer?.visible ?? false,
      footerWidth: chrome.footer?.width ?? 0,
      titleFontSize: chrome.title.fontSize,
      brandFontSizes: [
        chrome.brandStrong.fontSize,
        chrome.brandSmall.fontSize,
      ],
      minLabelFont: chrome.minLabelFont,
      undersizedLabels: chrome.undersizedLabels,
      hintFontSize: chrome.hint?.fontSize ?? null,
      panelWidth: chrome.panel?.width ?? null,
      overlap: chrome.overlap,
      controlTargets: targetCount,
    };
    if (compactLandscape) {
      measurements[viewport.key] = {
        ...summary,
        compactLandscape: await inspectCompactLandscapePanel(
          page,
          label,
          viewport,
          compactPageErrors,
        ),
      };
    } else {
      measurements[viewport.key] = summary;
    }
  }
  if (expectPanel) {
    page.off("pageerror", onCompactPageError);
  }
  return measurements;
}

async function inspectMobileGameHint(page, label) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const hint = await page.evaluate(() => {
    const element = document.querySelector("#game-hint");
    if (!(element instanceof HTMLElement)) {
      return null;
    }
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const fontSize = Number.parseFloat(style.fontSize);
    const lineHeight = Number.parseFloat(style.lineHeight);
    const verticalPadding =
      (Number.parseFloat(style.paddingTop) || 0) +
      (Number.parseFloat(style.paddingBottom) || 0);
    const verticalBorder =
      (Number.parseFloat(style.borderTopWidth) || 0) +
      (Number.parseFloat(style.borderBottomWidth) || 0);
    const contentHeight = rect.height - verticalPadding - verticalBorder;
    return {
      text: element.textContent?.trim() ?? "",
      fontSize,
      lineHeight,
      lines: lineHeight > 0 ? Math.round(contentHeight / lineHeight) : 0,
      width: Math.round(rect.width * 10) / 10,
      height: Math.round(rect.height * 10) / 10,
      contentHeight: Math.round(contentHeight * 10) / 10,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      whiteSpace: style.whiteSpace,
      viewportWidth: innerWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
    };
  });
  if (!hint) {
    fail(`${label}: missing #game-hint`);
  }
  if (!hint.text) {
    fail(`${label}: #game-hint is empty`);
  }
  if (!Number.isFinite(hint.fontSize) || !Number.isFinite(hint.lineHeight)) {
    fail(`${label}: #game-hint needs explicit numeric font and line heights`);
  }
  if (hint.fontSize < 12) {
    fail(
      `${label}: mobile game hint must be at least 12px, got ${hint.fontSize}px`,
    );
  }
  if (hint.lineHeight / hint.fontSize < 1.4) {
    fail(
      `${label}: mobile game hint line height is too tight: ${JSON.stringify(hint)}`,
    );
  }
  if (hint.whiteSpace === "nowrap" || hint.scrollWidth > hint.clientWidth + 1) {
    fail(
      `${label}: mobile game hint must wrap without horizontal overflow: ${JSON.stringify(hint)}`,
    );
  }
  if (hint.documentScrollWidth > hint.viewportWidth + 1) {
    fail(
      `${label}: mobile game hint introduced horizontal page overflow: ${JSON.stringify(hint)}`,
    );
  }
  return hint;
}

async function inspectCompactEntry(page, label, expectHint) {
  await page.setViewportSize({ width: 320, height: 667 });
  await page.waitForTimeout(150);
  const compact = await page.evaluate(() => {
    const canvas = document.querySelector("#game");
    const box = canvas?.getBoundingClientRect();
    const hint = document.querySelector("#game-hint");
    const hintStyle = hint ? getComputedStyle(hint) : null;
    return {
      viewportWidth: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      canvas: box
        ? {
            top: Math.round(box.top),
            bottom: Math.round(box.bottom),
            width: Math.round(box.width),
            height: Math.round(box.height),
            visible: Math.round(
              Math.max(
                0,
                Math.min(innerHeight, box.bottom) - Math.max(0, box.top),
              ),
            ),
          }
        : null,
      hint: hint
        ? {
            text: hint.textContent?.trim() ?? "",
            fontSize: Number.parseFloat(hintStyle.fontSize),
            lineHeight: Number.parseFloat(hintStyle.lineHeight),
            scrollWidth: hint.scrollWidth,
            clientWidth: hint.clientWidth,
          }
        : null,
    };
  });
  if (compact.scrollWidth > compact.viewportWidth + 1) {
    fail(
      `${label}: 320x667 page introduced horizontal overflow: ${JSON.stringify(compact)}`,
    );
  }
  if (!compact.canvas) {
    fail(`${label}: 320x667 page is missing the #game canvas`);
  }
  if (
    compact.canvas.width < 280 ||
    compact.canvas.height < 160 ||
    compact.canvas.visible < 160
  ) {
    fail(
      `${label}: 320x667 canvas must stay at least 280x160 with 160px visible: ${JSON.stringify(compact.canvas)}`,
    );
  }
  if (expectHint) {
    if (!compact.hint?.text) {
      fail(`${label}: 320x667 game hint is missing or empty`);
    }
    if (
      !Number.isFinite(compact.hint.fontSize) ||
      compact.hint.fontSize < 12
    ) {
      fail(
        `${label}: 320x667 game hint must be at least 12px: ${JSON.stringify(compact.hint)}`,
      );
    }
    if (compact.hint.lineHeight / compact.hint.fontSize < 1.4) {
      fail(
        `${label}: 320x667 game hint line height is too tight: ${JSON.stringify(compact.hint)}`,
      );
    }
    if (compact.hint.scrollWidth > compact.hint.clientWidth + 1) {
      fail(
        `${label}: 320x667 game hint must wrap without horizontal overflow: ${JSON.stringify(compact.hint)}`,
      );
    }
  }
  compact.controlTargets = await inspectControlTargets(
    page,
    `${label} at 320x667`,
    { minWidth: 44, minHeight: 44 },
  );
  return compact;
}

function isTransparentColor(value) {
  return value === "transparent" || value === "rgba(0, 0, 0, 0)";
}

async function waitForRunning(page, entry, origin) {
  const response = await page.goto(`${origin}/${entry.path}`, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  if (!response || response.status() !== 200) {
    fail(
      `${entry.title}: expected HTTP 200, got ${response?.status() ?? "none"}`,
    );
  }
  await page.waitForSelector("#game", { state: "attached", timeout: 20_000 });
  await page.waitForFunction(
    key => window[key] === "running",
    entry.stateKey,
    { timeout: 30_000 },
  );
}

async function collectCopyGeometry(page, elements, options = {}) {
  return page.evaluate(
    ({ specs, measureHeroGradient }) => {
      const normalize = value => String(value ?? "").replace(/\s+/g, " ").trim();
      const isVisible = element => {
        if (!element || element.closest(".sr-only")) {
          return false;
        }
        const style = getComputedStyle(element);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number.parseFloat(style.opacity) <= 0
        ) {
          return false;
        }
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const lineGroups = element => {
        const characters = [];
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          for (let index = 0; index < node.textContent.length; index += 1) {
            const range = document.createRange();
            range.setStart(node, index);
            range.setEnd(node, index + 1);
            for (const rect of range.getClientRects()) {
              if (rect.width <= 0 || rect.height <= 0) {
                continue;
              }
              characters.push({
                character: node.textContent[index],
                top: rect.top,
                left: rect.left,
              });
            }
          }
          node = walker.nextNode();
        }
        const groups = [];
        for (const item of characters) {
          let group = groups.find(entry => Math.abs(entry.top - item.top) <= 1.5);
          if (!group) {
            group = { top: item.top, characters: [] };
            groups.push(group);
          }
          group.characters.push(item);
        }
        return groups
          .sort((left, right) => left.top - right.top)
          .map(group =>
            group.characters
              .sort((left, right) => left.left - right.left)
              .map(item => item.character)
              .join("")
              .replace(/\s+/g, " ")
              .trim(),
          )
          .filter(Boolean);
      };
      const containerFor = span =>
        span.closest("h1, h2, h3, p, li, dd, dt") ??
        span.parentElement ??
        document.body;
      const noBreak = [...document.querySelectorAll(".no-break")].map(span => {
        const rect = span.getBoundingClientRect();
        const container = containerFor(span);
        const containerRect = container.getBoundingClientRect();
        return {
          text: normalize(span.textContent),
          visible: isVisible(span),
          rects: span.getClientRects().length,
          width: Math.round(rect.width * 10) / 10,
          height: Math.round(rect.height * 10) / 10,
          containerTag: container.tagName.toLowerCase(),
          containerId: container.id ?? "",
          containerClass: String(container.className ?? ""),
          fitsContainer:
            rect.width > 0 &&
            rect.height > 0 &&
            rect.left >= containerRect.left - 1 &&
            rect.right <= containerRect.right + 1 &&
            container.scrollWidth <= container.clientWidth + 1,
        };
      });
      const measuredElements = specs.map(spec => {
        const element = document.querySelector(spec.selector);
        if (!element) {
          return {
            selector: spec.selector,
            missing: true,
            text: "",
            expectedText: spec.expectedText,
            textMatches: false,
            lineGroups: [],
            height: 0,
            clientWidth: 0,
            scrollWidth: 0,
            noBreakTexts: [],
            protectedSpans: spec.protectedPhrases.map(phrase => ({
              phrase,
              present: false,
              textMatches: false,
              rects: 0,
              width: 0,
            })),
          };
        }
        const rect = element.getBoundingClientRect();
        const spansInElement = [...element.querySelectorAll(".no-break")];
        const protectedSpans = spec.protectedPhrases.map(phrase => {
          const span = spansInElement.find(
            item => normalize(item.textContent) === phrase,
          );
          const spanRect = span?.getBoundingClientRect();
          return {
            phrase,
            present: Boolean(span),
            textMatches: span ? normalize(span.textContent) === phrase : false,
            rects: span ? span.getClientRects().length : 0,
            width: spanRect ? Math.round(spanRect.width * 10) / 10 : 0,
          };
        });
        return {
          selector: spec.selector,
          missing: false,
          text: normalize(element.textContent),
          expectedText: spec.expectedText,
          textMatches: normalize(element.textContent) === spec.expectedText,
          lineGroups: lineGroups(element),
          height: Math.round(rect.height * 10) / 10,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          noBreakTexts: spansInElement.map(span => normalize(span.textContent)),
          protectedSpans,
        };
      });
      const heroGradient = measureHeroGradient
        ? (() => {
            const em = document.querySelector("#hero-title em");
            if (!em) {
              return null;
            }
            const style = getComputedStyle(em);
            const protectedSpan = em.querySelector(".no-break");
            const spanStyle = protectedSpan
              ? getComputedStyle(protectedSpan)
              : null;
            return {
              backgroundImage: style.backgroundImage,
              backgroundClip: style.backgroundClip,
              webkitBackgroundClip: style.webkitBackgroundClip,
              color: style.color,
              protectedSpanColor: spanStyle?.color ?? null,
              protectedSpanRects:
                protectedSpan?.getClientRects().length ?? 0,
            };
          })()
        : null;
      return {
        viewportWidth: innerWidth,
        viewportHeight: innerHeight,
        documentScrollWidth: document.documentElement.scrollWidth,
        documentScrollHeight: document.documentElement.scrollHeight,
        elements: measuredElements,
        noBreak,
        heroGradient,
      };
    },
    { specs: elements, measureHeroGradient: Boolean(options.heroGradient) },
  );
}

function validateCopyGeometry(measurement, label, options = {}) {
  if (measurement.documentScrollWidth > measurement.viewportWidth + 1) {
    fail(
      `${label}: document horizontal overflow: scrollWidth=${measurement.documentScrollWidth}, viewportWidth=${measurement.viewportWidth}`,
    );
  }
  for (const element of measurement.elements) {
    if (element.missing) {
      fail(`${label}: ${element.selector} is missing`);
    }
    if (!element.textMatches) {
      fail(
        `${label}: ${element.selector} normalized text changed: expected ${JSON.stringify(element.expectedText)}, got ${JSON.stringify(element.text)}`,
      );
    }
    if (element.scrollWidth > element.clientWidth + 1) {
      fail(
        `${label}: ${element.selector} horizontal overflow: scrollWidth=${element.scrollWidth}, clientWidth=${element.clientWidth}`,
      );
    }
    for (const span of element.protectedSpans) {
      if (!span.present) {
        fail(
          `${label}: ${element.selector} is missing .no-break protection for ${JSON.stringify(span.phrase)}`,
        );
      }
      if (!span.textMatches) {
        fail(
          `${label}: ${element.selector} .no-break text mismatch for ${JSON.stringify(span.phrase)}`,
        );
      }
      if (span.rects !== 1 || span.width <= 0) {
        fail(
          `${label}: ${element.selector} protected phrase ${JSON.stringify(span.phrase)} must stay single-line: ${JSON.stringify(span)}`,
        );
      }
    }
    if (element.protectedSpans.length > 0 && element.noBreakTexts.length === 0) {
      fail(`${label}: ${element.selector} has no visible .no-break spans`);
    }
  }
  const visibleNoBreak = measurement.noBreak.filter(span => span.visible);
  if (options.requireNoBreak && visibleNoBreak.length === 0) {
    fail(`${label}: expected visible .no-break spans`);
  }
  for (const span of visibleNoBreak) {
    if (span.rects !== 1) {
      fail(
        `${label}: visible .no-break ${JSON.stringify(span.text)} has ${span.rects} client rects`,
      );
    }
    if (span.width <= 0 || span.height <= 0) {
      fail(
        `${label}: visible .no-break ${JSON.stringify(span.text)} has no rendered size: ${JSON.stringify(span)}`,
      );
    }
    if (!span.fitsContainer) {
      fail(
        `${label}: visible .no-break ${JSON.stringify(span.text)} does not fit its container: ${JSON.stringify(span)}`,
      );
    }
  }
  if (measurement.heroGradient) {
    const gradient = measurement.heroGradient;
    const clip = `${gradient.backgroundClip} ${gradient.webkitBackgroundClip}`;
    if (
      !gradient.backgroundImage.includes("linear-gradient") ||
      !clip.includes("text") ||
      !isTransparentColor(gradient.color) ||
      !isTransparentColor(gradient.protectedSpanColor) ||
      gradient.protectedSpanRects !== 1
    ) {
      fail(
        `${label}: hero gradient text must keep its clipped gradient rendering: ${JSON.stringify(gradient)}`,
      );
    }
  }
  return measurement;
}

async function inspectHomeCopyIntegrity(context, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    const response = await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase home copy integrity: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#hero-title");
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
    });
    await page.waitForTimeout(150);
    const viewports = {};
    for (const viewport of copyIntegrityViewports) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.waitForTimeout(150);
      const measurement = await collectCopyGeometry(
        page,
        homeCopyIntegritySpec.elements,
        { heroGradient: true },
      );
      validateCopyGeometry(
        measurement,
        `showcase home copy integrity at ${viewport.key}`,
        { requireNoBreak: true },
      );
      viewports[viewport.key] = measurement;
    }
    if (pageErrors.length > 0) {
      fail(`showcase home copy integrity: page error: ${pageErrors.join("; ")}`);
    }
    return {
      expectations: homeCopyIntegritySpec.elements.map(element => ({
        selector: element.selector,
        expectedText: element.expectedText,
        protectedPhrases: element.protectedPhrases,
      })),
      pageErrors,
      viewports,
    };
  } finally {
    await page.close();
  }
}

async function inspectHintCopyIntegrity(context, origin, entry) {
  const spec = hintCopyIntegritySpecs[entry.id];
  if (!spec) {
    fail(`${entry.title}: missing hint copy integrity expectation`);
  }
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await waitForRunning(page, entry, origin);
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
    });
    await page.waitForTimeout(150);
    const viewports = {};
    for (const viewport of copyIntegrityViewports) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.waitForTimeout(150);
      const measurement = await collectCopyGeometry(page, [spec]);
      validateCopyGeometry(
        measurement,
        `${entry.title} hint copy integrity at ${viewport.key}`,
        { requireNoBreak: true },
      );
      viewports[viewport.key] = measurement;
    }
    if (pageErrors.length > 0) {
      fail(`${entry.title} hint copy integrity: page error: ${pageErrors.join("; ")}`);
    }
    return {
      selector: spec.selector,
      expectedText: spec.expectedText,
      protectedPhrases: spec.protectedPhrases,
      pageErrors,
      viewports,
    };
  } finally {
    await page.close();
  }
}

async function inspectP5CopyIntegrity(context, origin, entry) {
  const viewports = {};
  const pageErrors = [];
  for (const viewport of copyIntegrityViewports) {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await waitForRunning(page, entry, origin);
      await page.waitForFunction(
        () => window.__p5PlaygroundState?.ready === true,
        null,
        { timeout: 15_000 },
      );
      await page.evaluate(async () => {
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
      });
      await page.waitForTimeout(150);
      const label = `p5-playground copy integrity at ${viewport.key}`;
      const staticMeasurement = await collectCopyGeometry(page, [
        p5CopyIntegritySpec.staticKeyboard,
        p5CopyIntegritySpec.initialStatus,
      ]);
      const demoIndexFontSizes = await page.evaluate(() =>
        [...document.querySelectorAll(".demo-index")].map(element => ({
          text: element.textContent?.trim() ?? "",
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        })),
      );
      validateCopyGeometry(staticMeasurement, label, { requireNoBreak: true });
      if (
        demoIndexFontSizes.length === 0 ||
        demoIndexFontSizes.some(
          item => !Number.isFinite(item.fontSize) || item.fontSize < 12,
        )
      ) {
        fail(
          `${label}: .demo-index must render at least 12px: ${JSON.stringify(demoIndexFontSizes)}`,
        );
      }
      const dynamic = [];
      for (const demo of p5CopyIntegritySpec.demos) {
        await page.locator(`[data-demo="${demo.index}"]`).click();
        await page.waitForFunction(
          index => window.__p5PlaygroundState?.demo === index,
          demo.index,
          { timeout: 5_000 },
        );
        await page.waitForTimeout(60);
        const measurement = await collectCopyGeometry(page, [demo]);
        validateCopyGeometry(measurement, `${label} ${demo.name}`, {
          requireNoBreak: true,
        });
        const statusElement = measurement.elements[0];
        dynamic.push({
          demo: demo.name,
          demoIndex: demo.index,
          expectedText: demo.expectedText,
          protectedPhrases: demo.protectedPhrases,
          noBreakCount: statusElement.noBreakTexts.length,
          status: statusElement,
          documentScrollWidth: measurement.documentScrollWidth,
          viewportWidth: measurement.viewportWidth,
          noBreak: measurement.noBreak,
        });
      }
      if (errors.length > 0) {
        fail(`${label}: page error: ${errors.join("; ")}`);
      }
      viewports[viewport.key] = {
        viewport: `${viewport.width}x${viewport.height}`,
        demoIndexFontSizes,
        static: {
          viewportWidth: staticMeasurement.viewportWidth,
          documentScrollWidth: staticMeasurement.documentScrollWidth,
          elements: staticMeasurement.elements,
          noBreak: staticMeasurement.noBreak,
        },
        dynamic,
      };
    } finally {
      await page.close();
    }
  }
  return {
    staticKeyboardExpected: p5CopyIntegritySpec.staticKeyboard.expectedText,
    demoExpectations: p5CopyIntegritySpec.demos.map(demo => ({
      demoIndex: demo.index,
      demo: demo.name,
      expectedText: demo.expectedText,
      protectedPhrases: demo.protectedPhrases,
    })),
    pageErrors,
    viewports,
  };
}

function validateTextareaMeasurement(measurement, label, spec) {
  if (!measurement) {
    fail(`${label}: #text-input is missing`);
  }
  if (measurement.rows !== spec.expectedRows) {
    fail(
      `${label}: #text-input rows=${JSON.stringify(measurement.rows)}; expected ${JSON.stringify(spec.expectedRows)}`,
    );
  }
  if (measurement.clientHeight <= 0) {
    fail(`${label}: #text-input clientHeight must be > 0`);
  }
  if (measurement.scrollHeight > measurement.clientHeight + 1) {
    fail(
      `${label}: #text-input is clipped: scrollHeight=${measurement.scrollHeight}, clientHeight=${measurement.clientHeight}`,
    );
  }
  if (measurement.value !== spec.expectedDefaultText) {
    fail(
      `${label}: #text-input value changed: ${JSON.stringify(measurement.value)}`,
    );
  }
  if (measurement.normalizedText !== spec.expectedNormalizedText) {
    fail(
      `${label}: #text-input normalized text changed: ${JSON.stringify(measurement.normalizedText)}`,
    );
  }
  if (measurement.scrollWidth > measurement.clientWidth + 1) {
    fail(
      `${label}: #text-input horizontal overflow: scrollWidth=${measurement.scrollWidth}, clientWidth=${measurement.clientWidth}`,
    );
  }
  if (measurement.documentScrollWidth > measurement.viewportWidth + 1) {
    fail(
      `${label}: document horizontal overflow: scrollWidth=${measurement.documentScrollWidth}, viewportWidth=${measurement.viewportWidth}`,
    );
  }
  return measurement;
}

async function inspectTypographyTextarea(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    const response = await page.goto(`${origin}/${entry.path}?toy-host=1`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `typography textarea: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForFunction(
      key => window[key] === "running",
      entry.stateKey,
      { timeout: 30_000 },
    );
    await page.waitForFunction(
      () => window.__typographyPlaygroundState?.ready === true,
      null,
      { timeout: 15_000 },
    );
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
    });
    await page.waitForTimeout(150);
    const measure = () =>
      page.evaluate(selector => {
        const element = document.querySelector(selector);
        if (!element) {
          return null;
        }
        const rect = element.getBoundingClientRect();
        return {
          rows: element.getAttribute("rows"),
          value: element.value,
          normalizedText: element.value.replace(/\s+/g, " ").trim(),
          clientHeight: element.clientHeight,
          scrollHeight: element.scrollHeight,
          rectHeight: Math.round(rect.height * 100) / 100,
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          viewportWidth: innerWidth,
          documentScrollWidth: document.documentElement.scrollWidth,
          state: {
            ready: window.__typographyPlaygroundState?.ready ?? false,
            inputSafety: window.__typographyPlaygroundState?.inputSafety ?? "",
            text: window.__typographyPlaygroundState?.text ?? "",
            error: window.__typographyPlaygroundState?.error ?? "",
          },
        };
      }, typographyTextareaSpec.selector);
    const viewports = {};
    for (const viewport of copyIntegrityViewports) {
      const label = `typography textarea at ${viewport.key}`;
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.waitForTimeout(150);
      const initial = validateTextareaMeasurement(
        await measure(),
        label,
        typographyTextareaSpec,
      );
      await page
        .locator(typographyTextareaSpec.selector)
        .fill(typographyTextareaSpec.alternateText);
      await page.locator("#apply-text").click();
      await page.waitForFunction(
        () => window.__typographyPlaygroundState?.inputSafety === "ok",
        null,
        { timeout: 5_000 },
      );
      const alternateApplied = await measure();
      await page
        .locator(typographyTextareaSpec.selector)
        .fill(typographyTextareaSpec.expectedDefaultText);
      await page.waitForTimeout(60);
      const restoredPending = validateTextareaMeasurement(
        await measure(),
        `${label} restored pending`,
        typographyTextareaSpec,
      );
      await page.locator("#apply-text").click();
      await page.waitForFunction(
        expected =>
          window.__typographyPlaygroundState?.inputSafety === "ok" &&
          window.__typographyPlaygroundState?.text === expected,
        typographyTextareaSpec.expectedDefaultText,
        { timeout: 5_000 },
      );
      await page.waitForTimeout(80);
      const restoredApplied = validateTextareaMeasurement(
        await measure(),
        `${label} restored applied`,
        typographyTextareaSpec,
      );
      viewports[viewport.key] = {
        viewport: `${viewport.width}x${viewport.height}`,
        initial,
        fillApplyRestore: {
          alternateApplied,
          restoredPending,
          restoredApplied,
        },
      };
    }
    if (pageErrors.length > 0) {
      fail(`typography textarea: page error: ${pageErrors.join("; ")}`);
    }
    return { pageErrors, viewports };
  } finally {
    await page.close();
  }
}

async function inspectEntryCoarseTouch(context, origin, entry) {
  const page = await context.newPage();
  try {
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: coarse tablet expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", { state: "attached", timeout: 20_000 });
    await page.waitForFunction(
      key => window[key] === "running",
      entry.stateKey,
      { timeout: 30_000 },
    );
    await page.waitForTimeout(150);
    const audit = await page.evaluate(() => ({
      viewportWidth: innerWidth,
      viewportHeight: innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      pointerCoarse: matchMedia("(pointer: coarse)").matches,
    }));
    if (!audit.pointerCoarse) {
      fail(
        `${entry.title}: coarse tablet context did not report pointer: coarse: ${JSON.stringify(audit)}`,
      );
    }
    if (audit.scrollWidth > audit.viewportWidth + 1) {
      fail(
        `${entry.title}: coarse tablet page introduced horizontal overflow: ${JSON.stringify(audit)}`,
      );
    }
    const controlTargets = await inspectControlTargets(
      page,
      `${entry.title} coarse tablet ${audit.viewportWidth}x${audit.viewportHeight}`,
      { minWidth: 44, minHeight: 44 },
    );
    return {
      viewport: `${audit.viewportWidth}x${audit.viewportHeight}`,
      pointerCoarse: audit.pointerCoarse,
      scrollWidth: audit.scrollWidth,
      controlTargets,
    };
  } finally {
    await page.close();
  }
}

async function inspectLandscapeHome(browser, origin) {
  const context = await browser.newContext({
    viewport: { width: 568, height: 320 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const results = {};
  try {
    for (const viewport of [
      { width: 568, height: 320 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      await page.waitForSelector("h1");
      await page.waitForTimeout(150);
      const landscape = await page.evaluate(() => {
        const navLinks = [...document.querySelectorAll(".site-nav a")];
        const copy = document
          .querySelector(".hero-copy")
          .getBoundingClientRect();
        const header = document.querySelector(".site-header");
        const frameEl = document.querySelector(".hero-demo-frame");
        const iframe = frameEl?.querySelector("iframe");
        const frame = iframe?.getBoundingClientRect();
        return {
          viewport: { width: innerWidth, height: innerHeight },
          scrollWidth: document.documentElement.scrollWidth,
          headerHeight: header
            ? Math.round(header.getBoundingClientRect().height)
            : 0,
          navLinkCount: navLinks.length,
          navRows: new Set(
            navLinks.map(link =>
              Math.round(link.getBoundingClientRect().top),
            ),
          ).size,
          navTargetMinHeight: Math.min(
            ...navLinks.map(link => link.getBoundingClientRect().height),
          ),
          allNavLinksVisible: navLinks.every(link => {
            const box = link.getBoundingClientRect();
            return (
              box.width > 0 &&
              box.left >= -0.5 &&
              box.right <= innerWidth + 0.5
            );
          }),
          sideBySide: copy.right <= (frame?.left ?? Number.POSITIVE_INFINITY),
          frameTop: frame ? Math.round(frame.top) : null,
          frameHeightPx: frame ? Math.round(frame.height) : 0,
          frameVisiblePx: frame
            ? Math.round(
                Math.max(
                  0,
                  Math.min(innerHeight, frame.bottom) - Math.max(0, frame.top),
                ),
              )
            : 0,
          guarded: frameEl?.classList.contains("is-touch-guarded") ?? false,
          iframeInert: iframe?.inert ?? null,
        };
      });
      landscape.readability = await inspectHomeReadability(
        page,
        `showcase landscape ${viewport.width}x${viewport.height}`,
      );
      if (
        landscape.navLinkCount !== 5 ||
        landscape.navRows > 1 ||
        landscape.navTargetMinHeight < 44 ||
        !landscape.allNavLinksVisible ||
        landscape.scrollWidth > landscape.viewport.width + 1 ||
        landscape.headerHeight > 120 ||
        !landscape.sideBySide ||
        landscape.frameVisiblePx < 120 ||
        !landscape.guarded ||
        landscape.iframeInert !== true
      ) {
        fail(
          `showcase index: short landscape home must keep one nav row, 44px targets, and the guarded demo side by side above the fold: ${JSON.stringify(landscape)}`,
        );
      }
      results[`${viewport.width}x${viewport.height}`] = landscape;
    }
  } finally {
    await page.close();
    await context.close();
  }
  if (pageErrors.length > 0) {
    fail(`showcase index: landscape page error: ${pageErrors.join("; ")}`);
  }
  return results;
}

async function inspectPage(page, url, label, stateKey, expectedLogical) {
  const pageErrors = [];
  const failedRequests = [];
  const consoleErrors = [];
  page.on("pageerror", error => {
    pageErrors.push(error.message);
  });
  page.on("console", message => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("requestfailed", request => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  if (!response) {
    fail(`${label}: navigation produced no response`);
  }
  if (response.status() !== 200) {
    fail(`${label}: expected HTTP 200, got ${response.status()}`);
  }
  try {
    await page.waitForSelector("#game", { state: "attached", timeout: 20_000 });
    await page.waitForFunction(
      key => window[key] === "running",
      stateKey,
      { timeout: 30_000 },
    );
  } catch (error) {
    const state = await page.evaluate(key => window[key], stateKey).catch(() => "unavailable");
    fail(
      `${label}: never reached running state (stateKey=${stateKey}, value=${state}); ` +
        `pageErrors=${pageErrors.join("; ") || "none"}; ` +
        `consoleErrors=${consoleErrors.join("; ") || "none"}`,
    );
  }
  const controlTargets = await inspectControlTargets(page, label);
  let metrics;
  const metricsDeadline = Date.now() + 5_000;
  do {
    await page.waitForTimeout(150);
    metrics = await measureCanvas(page);
    if (metrics.error || metrics.distinctColors >= 6) {
      break;
    }
  } while (Date.now() < metricsDeadline);
  if (metrics.error) {
    fail(`${label}: ${metrics.error}`);
  }
  if (metrics.width < 640 || metrics.height < 360) {
    fail(
      `${label}: canvas backing store is too small (${metrics.width}x${metrics.height})`,
    );
  }
  if (metrics.cssWidth < 300 || metrics.cssHeight < 160) {
    fail(
      `${label}: canvas CSS size is too small (${metrics.cssWidth}x${metrics.cssHeight})`,
    );
  }
  if (
    metrics.imageSmoothingQuality !== null &&
    metrics.imageSmoothingQuality !== "medium"
  ) {
    fail(
      `${label}: image smoothing quality is ${metrics.imageSmoothingQuality}, expected medium`,
    );
  }
  const aspect = metrics.width / metrics.height;
  if (Math.abs(aspect - 16 / 9) > 0.03) {
    fail(`${label}: canvas aspect ratio is ${aspect.toFixed(3)}, expected 16:9`);
  }
  if (metrics.distinctColors < 6 || metrics.lumaVariance < 0.5) {
    fail(
      `${label}: canvas looks blank (${metrics.distinctColors} colors, variance ${metrics.lumaVariance.toFixed(3)})`,
    );
  }
  if (pageErrors.length > 0) {
    fail(`${label}: uncaught page error: ${pageErrors.join("; ")}`);
  }
  if (failedRequests.length > 0) {
    fail(`${label}: failed request: ${failedRequests.join("; ")}`);
  }
  const viewport = await inspectBrowserViewport(page, label, expectedLogical);
  const pointerFiltering = await inspectPointerFiltering(page, label);
  return { ...metrics, controlTargets, viewport, pointerFiltering };
}

async function inspectPointerFiltering(page, label) {
  const result = await page.evaluate(() => {
    const canvas = document.querySelector("#game");
    if (!(canvas instanceof HTMLCanvasElement)) {
      return { error: "game canvas is missing" };
    }
    const rect = canvas.getBoundingClientRect();
    const dispatch = eventInit => {
      const event = new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        ...eventInit,
      });
      canvas.dispatchEvent(event);
      return event.defaultPrevented;
    };
    return {
      rightClickConsumed: dispatch({
        pointerId: 7919,
        pointerType: "mouse",
        isPrimary: true,
        button: 2,
        buttons: 2,
      }),
      secondaryTouchConsumed: dispatch({
        pointerId: 7920,
        pointerType: "touch",
        isPrimary: false,
        button: 0,
        buttons: 1,
      }),
    };
  });
  if (result.error) {
    fail(`${label}: ${result.error}`);
  }
  if (result.rightClickConsumed || result.secondaryTouchConsumed) {
    fail(
      `${label}: non-primary pointer was consumed: ${JSON.stringify(result)}`,
    );
  }
  return result;
}

async function inspectRuntimeLifecycle(page, label) {
  const before = await page.evaluate(() => {
    const count = window.__moCreativeRuntimeTickCount;
    if (!Number.isFinite(count)) {
      return null;
    }
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
    return count;
  });
  if (before === null) {
    fail(`${label}: shared runtime tick counter is unavailable`);
  }
  if (before < 1) {
    fail(`${label}: shared runtime did not tick before pagehide`);
  }
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => window.__moCreativeRuntimeTickCount);
  if (after !== before) {
    fail(`${label}: runtime_tick continued after pagehide (${before} -> ${after})`);
  }
  return { ticksBeforePagehide: before, ticksAfterPagehide: after };
}

async function measureFramePattern(page, option, label) {
  await page.selectOption("#pattern", option);
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => ({
    samples: window.__framePlayerPerfStats?.samples ?? 0,
    frameCount: window.__framePlayerFrameCount ?? 0,
    ticks: window.__moCreativeRuntimeTickCount ?? 0,
  }));
  const samples = [];
  let previousSamples = before.samples;
  for (let sampleIndex = 0; sampleIndex < 12; sampleIndex += 1) {
    try {
      await page.waitForFunction(
        previous => (window.__framePlayerPerfStats?.samples ?? 0) > previous,
        previousSamples,
        { timeout: 5_000 },
      );
    } catch {
      fail(`${label}: pattern ${option} did not produce fresh frame timing samples`);
    }
    const sample = await page.evaluate(() => ({
      samples: window.__framePlayerPerfStats.samples,
      generateMs: window.__framePlayerPerfStats.generateMs,
      uploadMs: window.__framePlayerPerfStats.uploadMs,
      commitMs: window.__framePlayerPerfStats.commitMs,
      totalMs: window.__framePlayerPerfStats.totalMs,
      frameCount: window.__framePlayerFrameCount ?? 0,
      ticks: window.__moCreativeRuntimeTickCount ?? 0,
      selectedPattern: document.querySelector("#pattern")?.value ?? "",
      frameSize: document.querySelector("#frame-size")?.value ?? "",
    }));
    previousSamples = sample.samples;
    samples.push(sample);
  }
  const last = samples[samples.length - 1];
  if (last.selectedPattern !== option) {
    fail(`${label}: pattern control did not select ${option}`);
  }
  if (last.frameSize !== "320x180") {
    fail(`${label}: pattern probe expected frame size 320x180, got ${last.frameSize}`);
  }
  if (last.frameCount <= before.frameCount) {
    fail(`${label}: pattern ${option} stopped host frames reaching MoonBit`);
  }
  if (last.ticks <= before.ticks) {
    fail(`${label}: pattern ${option} stopped runtime ticks`);
  }
  const average = key =>
    samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length;
  const maximum = key => Math.max(...samples.map(sample => sample[key]));
  const averageGenerateMs = average("generateMs");
  const averageTotalMs = average("totalMs");
  if (averageGenerateMs >= 12) {
    fail(
      `${label}: pattern ${option} host frame generation averaged ` +
        `${averageGenerateMs.toFixed(2)}ms, above the 12ms budget`,
    );
  }
  if (averageTotalMs >= 25) {
    fail(
      `${label}: pattern ${option} host frame generation/upload averaged ` +
        `${averageTotalMs.toFixed(2)}ms, above the 25ms budget`,
    );
  }
  return {
    pattern: option,
    samples: samples.length,
    frameCountDelta: last.frameCount - before.frameCount,
    ticksDelta: last.ticks - before.ticks,
    averageGenerateMs: Number(averageGenerateMs.toFixed(2)),
    maxGenerateMs: Number(maximum("generateMs").toFixed(2)),
    averageUploadMs: Number(average("uploadMs").toFixed(2)),
    averageCommitMs: Number(average("commitMs").toFixed(2)),
    averageTotalMs: Number(averageTotalMs.toFixed(2)),
    maxTotalMs: Number(maximum("totalMs").toFixed(2)),
  };
}

async function inspectToyChunkUpload(page, label) {
  const upload = await page.evaluate(() => {
    const runtime = window.__moCreativeRuntime;
    const api = runtime?.exports;
    if (
      !runtime ||
      !api?.runtime_frame_begin ||
      !api?.runtime_frame_chunk ||
      !api?.runtime_frame_end
    ) {
      return { available: false };
    }
    if (typeof api.runtime_set_filter === "function") {
      api.runtime_set_filter(0, 0);
    }
    const pack = (r, g, b, a) => r | (g << 8) | (b << 16) | (a << 24);
    const garbage = pack(1, 2, 3, 4);
    const frameCount = () => api.runtime_frame_count?.() ?? 0;
    const frameError = () =>
      typeof api.runtime_last_frame_error === "function"
        ? api.runtime_last_frame_error()
        : null;
    const fullFrameMatches = (width, height, expected) => {
      const image = runtime.ctx.getImageData(
        0,
        0,
        runtime.canvas.width,
        runtime.canvas.height,
      ).data;
      let mismatchCount = 0;
      let firstMismatch = null;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const canvasX = Math.min(
            runtime.canvas.width - 1,
            Math.floor(((x + 0.5) * runtime.canvas.width) / width),
          );
          const canvasY = Math.min(
            runtime.canvas.height - 1,
            Math.floor(((y + 0.5) * runtime.canvas.height) / height),
          );
          const offset = (canvasY * runtime.canvas.width + canvasX) * 4;
          const pixel = [
            image[offset],
            image[offset + 1],
            image[offset + 2],
            image[offset + 3],
          ];
          if (pixel.some((value, index) => value !== expected[index])) {
            mismatchCount += 1;
            if (!firstMismatch) {
              firstMismatch = { x, y, expected, pixel };
            }
          }
        }
      }
      return { mismatchCount, firstMismatch };
    };

    const partialWidth = 31;
    const partialHeight = 2;
    const partialColor = [17, 34, 51, 255];
    const partialWords = new Uint32Array(partialWidth * partialHeight);
    partialWords.fill(pack(...partialColor));
    const partialFullWords = partialWords.length - (partialWords.length % 8);
    const partialBefore = frameCount();
    api.runtime_frame_begin(partialWidth, partialHeight);
    for (let word = 0; word < partialFullWords; word += 8) {
      api.runtime_frame_chunk(
        word * 4,
        partialWords[word],
        partialWords[word + 1],
        partialWords[word + 2],
        partialWords[word + 3],
        partialWords[word + 4],
        partialWords[word + 5],
        partialWords[word + 6],
        partialWords[word + 7],
      );
    }
    api.runtime_frame_chunk(
      partialFullWords * 4,
      partialWords[partialFullWords] ?? garbage,
      partialWords[partialFullWords + 1] ?? garbage,
      partialWords[partialFullWords + 2] ?? garbage,
      partialWords[partialFullWords + 3] ?? garbage,
      partialWords[partialFullWords + 4] ?? garbage,
      partialWords[partialFullWords + 5] ?? garbage,
      garbage,
      garbage,
    );
    api.runtime_frame_end();
    const partialOk = api.runtime_last_frame_ok?.() === 1;
    const partialError = frameError();
    const partialDelta = frameCount() - partialBefore;
    api.runtime_tick?.(performance.now());
    const partialPixels = fullFrameMatches(
      partialWidth,
      partialHeight,
      partialColor,
    );

    const boundaryWidth = 24;
    const boundaryHeight = 2;
    const boundaryColor = [33, 77, 121, 255];
    const boundaryWords = new Uint32Array(boundaryWidth * boundaryHeight);
    boundaryWords.fill(pack(...boundaryColor));
    const boundaryByteLength = boundaryWords.length * 4;
    const invalidOffsets = [
      -32,
      -64,
      -1000,
      boundaryByteLength,
      boundaryByteLength + 32,
      999999999,
    ];
    const boundaryBefore = frameCount();
    api.runtime_frame_begin(boundaryWidth, boundaryHeight);
    for (let word = 0; word < boundaryWords.length; word += 8) {
      api.runtime_frame_chunk(
        word * 4,
        boundaryWords[word],
        boundaryWords[word + 1],
        boundaryWords[word + 2],
        boundaryWords[word + 3],
        boundaryWords[word + 4],
        boundaryWords[word + 5],
        boundaryWords[word + 6],
        boundaryWords[word + 7],
      );
    }
    for (const offset of invalidOffsets) {
      api.runtime_frame_chunk(
        offset,
        garbage,
        garbage,
        garbage,
        garbage,
        garbage,
        garbage,
        garbage,
        garbage,
      );
    }
    api.runtime_frame_end();
    const boundaryOk = api.runtime_last_frame_ok?.() === 1;
    const boundaryError = frameError();
    const boundaryDelta = frameCount() - boundaryBefore;
    api.runtime_tick?.(performance.now());
    const boundaryPixels = fullFrameMatches(
      boundaryWidth,
      boundaryHeight,
      boundaryColor,
    );

    return {
      available: true,
      partial: {
        ok: partialOk,
        error: partialError,
        frameDelta: partialDelta,
        byteLength: partialWords.length * 4,
        chunkCount: partialFullWords / 8,
        tailOffset: partialFullWords * 4,
        tailBytes: partialWords.length * 4 - partialFullWords * 4,
        expected: partialColor,
        mismatchCount: partialPixels.mismatchCount,
        firstMismatch: partialPixels.firstMismatch,
      },
      boundary: {
        ok: boundaryOk,
        error: boundaryError,
        frameDelta: boundaryDelta,
        byteLength: boundaryByteLength,
        chunkCount: boundaryWords.length / 8,
        lastChunkOffset: boundaryByteLength - 32,
        invalidOffsets,
        expected: boundaryColor,
        mismatchCount: boundaryPixels.mismatchCount,
        firstMismatch: boundaryPixels.firstMismatch,
      },
    };
  });
  if (!upload || !upload.available) {
    fail(`${label}: toy frame chunk exports are unavailable`);
  }
  for (const [name, frame] of [
    ["partial tail", upload.partial],
    ["boundary full chunk", upload.boundary],
  ]) {
    if (!frame.ok) {
      fail(
        `${label}: ${name} frame_end did not succeed: ` + JSON.stringify(frame),
      );
    }
    if (frame.error !== null && frame.error !== 0) {
      fail(
        `${label}: ${name} frame_end reported error ${frame.error}: ` +
          JSON.stringify(frame),
      );
    }
    if (frame.frameDelta !== 1) {
      fail(
        `${label}: ${name} frame did not advance frame_count by one: ` +
          JSON.stringify(frame),
      );
    }
    if (frame.mismatchCount !== 0) {
      fail(
        `${label}: ${name} RGBA pixels did not match the uploaded words: ` +
          JSON.stringify(frame),
      );
    }
  }
  if (
    upload.partial.tailOffset + 32 <= upload.partial.byteLength ||
    upload.partial.tailBytes <= 0 ||
    upload.boundary.lastChunkOffset !== upload.boundary.byteLength - 32
  ) {
    fail(
      `${label}: toy chunk upload probe did not cover partial and boundary tails: ` +
        JSON.stringify({ partial: upload.partial, boundary: upload.boundary }),
    );
  }
  return upload;
}

async function inspectToyChunkUploadOnFreshPage(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: toy chunk upload probe expected HTTP 200, got ` +
          `${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      key => window[key] === "running",
      entry.stateKey,
      { timeout: 30_000 },
    );
    const upload = await inspectToyChunkUpload(page, entry.title);
    if (pageErrors.length > 0) {
      fail(
        `${entry.title}: toy chunk upload probe page error: ` +
          pageErrors.join("; "),
      );
    }
    return upload;
  } finally {
    await page.close();
  }
}

async function inspectImageWordViewUpload(context, origin, entry) {
  const label = `${entry.title} typed-word upload`;
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  let spyRestored = false;
  try {
    await page.addInitScript(() => {
      const nativeSetInt32 = DataView.prototype.setInt32;
      const nativeDescriptor = Object.getOwnPropertyDescriptor(
        DataView.prototype,
        "setInt32",
      );
      let calls = 0;
      window.__imageWordViewSpy = {
        count() {
          return calls;
        },
        restore() {
          if (nativeDescriptor) {
            Object.defineProperty(
              DataView.prototype,
              "setInt32",
              nativeDescriptor,
            );
          } else {
            DataView.prototype.setInt32 = nativeSetInt32;
          }
        },
        isRestored() {
          if (DataView.prototype.setInt32 !== nativeSetInt32) {
            return false;
          }
          if (!nativeDescriptor) {
            return true;
          }
          const current = Object.getOwnPropertyDescriptor(
            DataView.prototype,
            "setInt32",
          );
          return (
            Boolean(current) &&
            current.value === nativeDescriptor.value &&
            current.writable === nativeDescriptor.writable &&
            current.enumerable === nativeDescriptor.enumerable &&
            current.configurable === nativeDescriptor.configurable
          );
        },
      };
      const countingSetInt32 = function (...args) {
        calls += 1;
        return nativeSetInt32.apply(this, args);
      };
      if (nativeDescriptor) {
        Object.defineProperty(DataView.prototype, "setInt32", {
          ...nativeDescriptor,
          value: countingSetInt32,
        });
      } else {
        DataView.prototype.setInt32 = countingSetInt32;
      }
    });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () =>
        window.__imagePlaygroundState?.ready === true &&
        (window.__moCreativeImageCacheStats?.uploads ?? 0) >= 1,
      null,
      { timeout: 30_000 },
    );
    const initial = await page.evaluate(() => {
      const hostLittleEndianWordView =
        new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04;
      const stats = window.__moCreativeImageCacheStats
        ? { ...window.__moCreativeImageCacheStats }
        : null;
      const upload = window.__imagePlaygroundUpload
        ? { ...window.__imagePlaygroundUpload }
        : null;
      const spy = window.__imageWordViewSpy;
      return {
        hostLittleEndianWordView,
        stats,
        upload,
        dataViewCalls: spy ? spy.count() : -1,
      };
    });
    if (!initial.stats || !initial.upload) {
      fail(`${label}: image playground diagnostics were not published`);
    }
    if (initial.stats.littleEndianWordView !== initial.hostLittleEndianWordView) {
      fail(
        `${label}: runtime word-view diagnostic disagrees with host endianness`,
      );
    }
    if (
      initial.upload.littleEndianWordView !==
      initial.hostLittleEndianWordView
    ) {
      fail(`${label}: Toy word-view diagnostic disagrees with host endianness`);
    }
    if (initial.upload.wordCount !== 230400) {
      fail(
        `${label}: expected 230,400 RGBA words, got ${initial.upload.wordCount}`,
      );
    }
    if (initial.upload.chunkCount !== 28800) {
      fail(
        `${label}: expected 28,800 chunks, got ${initial.upload.chunkCount}`,
      );
    }
    if (initial.hostLittleEndianWordView) {
      if (initial.upload.mode !== "typed-word-view") {
        fail(`${label}: little-endian upload mode was ${initial.upload.mode}`);
      }
      if (initial.dataViewCalls !== 0) {
        fail(
          `${label}: initial upload and host draw made ` +
            `${initial.dataViewCalls} DataView.setInt32 calls`,
        );
      }
    } else {
      if (initial.upload.mode !== "pack-word") {
        fail(`${label}: big-endian upload mode was ${initial.upload.mode}`);
      }
      if (initial.dataViewCalls <= 0) {
        fail(
          `${label}: big-endian fallback expected positive DataView ` +
            `setInt32 calls, got ${initial.dataViewCalls}`,
        );
      }
    }
    await page.locator("#filter").selectOption("2");
    await page.waitForFunction(
      previousUploads =>
        (window.__moCreativeImageCacheStats?.uploads ?? 0) > previousUploads,
      initial.stats.uploads,
      { timeout: 10_000 },
    );
    const afterFilter = await page.evaluate(() => {
      const stats = window.__moCreativeImageCacheStats
        ? { ...window.__moCreativeImageCacheStats }
        : null;
      const upload = window.__imagePlaygroundUpload
        ? { ...window.__imagePlaygroundUpload }
        : null;
      const spy = window.__imageWordViewSpy;
      return {
        stats,
        upload,
        dataViewCalls: spy ? spy.count() : -1,
      };
    });
    if (!afterFilter.stats || !afterFilter.upload) {
      fail(`${label}: post-filter diagnostics were not published`);
    }
    if (afterFilter.stats.uploads <= initial.stats.uploads) {
      fail(
        `${label}: filter change did not commit a new host image upload: ` +
          `${initial.stats.uploads} -> ${afterFilter.stats.uploads}`,
      );
    }
    if (afterFilter.upload.chunkCount !== 28800) {
      fail(
        `${label}: chunk count after filter change was ${afterFilter.upload.chunkCount}`,
      );
    }
    if (afterFilter.upload.mode !== initial.upload.mode) {
      fail(
        `${label}: upload mode changed after filter: ` +
          `${initial.upload.mode} -> ${afterFilter.upload.mode}`,
      );
    }
    if (initial.hostLittleEndianWordView) {
      if (afterFilter.dataViewCalls !== initial.dataViewCalls) {
        fail(
          `${label}: DataView.setInt32 calls grew on a little-endian host: ` +
            `${initial.dataViewCalls} -> ${afterFilter.dataViewCalls}`,
        );
      }
    }
    spyRestored = await page.evaluate(() => {
      const spy = window.__imageWordViewSpy;
      if (!spy) {
        return false;
      }
      spy.restore();
      return spy.isRestored();
    });
    if (!spyRestored) {
      fail(`${label}: DataView.prototype.setInt32 spy was not restored`);
    }
    if (pageErrors.length > 0) {
      fail(`${label}: page error: ${pageErrors.join("; ")}`);
    }
    return {
      hostLittleEndianWordView: initial.hostLittleEndianWordView,
      runtimeLittleEndianWordView: initial.stats.littleEndianWordView,
      toyLittleEndianWordView: initial.upload.littleEndianWordView,
      initial: {
        mode: initial.upload.mode,
        wordCount: initial.upload.wordCount,
        chunkCount: initial.upload.chunkCount,
        dataViewSetInt32Calls: initial.dataViewCalls,
        uploads: initial.stats.uploads,
        hits: initial.stats.hits,
      },
      afterFilter: {
        mode: afterFilter.upload.mode,
        wordCount: afterFilter.upload.wordCount,
        chunkCount: afterFilter.upload.chunkCount,
        dataViewSetInt32Calls: afterFilter.dataViewCalls,
        dataViewSetInt32CallGrowth:
          afterFilter.dataViewCalls - initial.dataViewCalls,
        uploads: afterFilter.stats.uploads,
        uploadsDelta: afterFilter.stats.uploads - initial.stats.uploads,
      },
      dataViewSpyRestored: spyRestored,
    };
  } finally {
    if (!spyRestored) {
      await page
        .evaluate(() => {
          window.__imageWordViewSpy?.restore?.();
          return window.__imageWordViewSpy?.isRestored?.() ?? false;
        })
        .catch(() => {});
    }
    await page.close();
  }
}

async function inspectLocalDateKey(context, origin, entry) {
  const label = `${entry.title} local date key`;
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  try {
    await page.addInitScript(() => {
      const nativeDate = window.Date;
      let mode = "fixed";
      let fixedTime = new nativeDate(2024, 1, 29, 12, 0, 0).getTime();
      function SmokeDate(...args) {
        if (!new.target) {
          if (mode === "invalid") {
            return new nativeDate(Number.NaN).toString();
          }
          if (mode === "fixed") {
            return new nativeDate(fixedTime).toString();
          }
          return nativeDate();
        }
        if (mode === "invalid" && args.length === 0) {
          return new nativeDate(Number.NaN);
        }
        if (mode === "fixed" && args.length === 0) {
          return new nativeDate(fixedTime);
        }
        return new nativeDate(...args);
      }
      Object.setPrototypeOf(SmokeDate, nativeDate);
      SmokeDate.prototype = nativeDate.prototype;
      SmokeDate.now = () =>
        mode === "invalid"
          ? Number.NaN
          : mode === "fixed"
            ? fixedTime
            : nativeDate.now();
      window.Date = SmokeDate;
      window.__localDateSmoke = {
        set(year, month, day) {
          mode = "fixed";
          fixedTime = new nativeDate(year, month - 1, day, 12, 0, 0).getTime();
        },
        setInvalid() {
          mode = "invalid";
          fixedTime = Number.NaN;
        },
        restore() {
          mode = "native";
          window.Date = nativeDate;
        },
        isRestored() {
          return window.Date === nativeDate;
        },
      };
    });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    try {
      await page.waitForFunction(
        key =>
          window[key] === "running" &&
          typeof window.__moCreativeRuntime?.localDateKey === "function",
        entry.stateKey,
        { timeout: 30_000 },
      );
    } catch {
      fail(
        `${label}: runtime did not reach running state with a localDateKey; ` +
          `pageErrors=${pageErrors.join("; ") || "none"}; ` +
          `consoleErrors=${consoleErrors.join("; ") || "none"}`,
      );
    }
    const fixedLeapDay = await page.evaluate(() => {
      const date = new Date();
      return {
        day: date.getDate(),
        key: window.__moCreativeRuntime.localDateKey(),
        month: date.getMonth() + 1,
        year: date.getFullYear(),
      };
    });
    const fixedLeapDayKey = fixedLeapDay.key;
    if (
      fixedLeapDay.year !== 2024 ||
      fixedLeapDay.month !== 2 ||
      fixedLeapDay.day !== 29 ||
      fixedLeapDay.key !== 20240229
    ) {
      fail(
        `${label}: fixed local leap date failed: ${JSON.stringify(fixedLeapDay)}, expected 20240229`,
      );
    }
    if (fixedLeapDayKey !== 20240229) {
      fail(
        `${label}: fixed local leap date returned ${fixedLeapDayKey}, expected 20240229`,
      );
    }
    const rotatedDateKey = await page.evaluate(() => {
      window.__localDateSmoke.set(2023, 1, 1);
      return window.__moCreativeRuntime.localDateKey();
    });
    if (rotatedDateKey !== 20230101) {
      fail(
        `${label}: rotated local date returned ${rotatedDateKey}, expected 20230101`,
      );
    }
    const invalid = await page.evaluate(() => {
      window.__localDateSmoke.setInvalid();
      const date = new Date();
      return {
        invalidDate: Number.isNaN(date.getTime()),
        key: window.__moCreativeRuntime.localDateKey(),
      };
    });
    if (!invalid.invalidDate || invalid.key !== 19700101) {
      fail(
        `${label}: invalid Date fallback failed: ${JSON.stringify(invalid)}`,
      );
    }
    const restored = await page.evaluate(stateKey => {
      window.__localDateSmoke.restore();
      const now = new Date();
      const expected =
        now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
      return {
        expected,
        key: window.__moCreativeRuntime.localDateKey(),
        restoredDate: window.__localDateSmoke.isRestored(),
        state: window[stateKey],
      };
    }, entry.stateKey);
    if (
      restored.state !== "running" ||
      !restored.restoredDate ||
      restored.key !== restored.expected
    ) {
      fail(
        `${label}: restoring the normal Date failed: ${JSON.stringify(restored)}`,
      );
    }
    await page.waitForFunction(
      () => (window.__moCreativeRuntimeTickCount ?? 0) >= 1,
      null,
      { timeout: 5_000 },
    );
    const tickBefore = await page.evaluate(
      () => window.__moCreativeRuntimeTickCount ?? 0,
    );
    if (!Number.isFinite(tickBefore) || tickBefore < 1) {
      fail(`${label}: runtime was not ticking after Date restoration`);
    }
    await page.waitForFunction(
      before => (window.__moCreativeRuntimeTickCount ?? 0) > before,
      tickBefore,
      { timeout: 5_000 },
    );
    const tickAfterRestore = await page.evaluate(
      () => window.__moCreativeRuntimeTickCount ?? 0,
    );
    if (pageErrors.length > 0) {
      fail(`${label}: uncaught page error: ${pageErrors.join("; ")}`);
    }
    if (consoleErrors.length > 0) {
      fail(`${label}: console error: ${consoleErrors.join("; ")}`);
    }
    return {
      entry: entry.id,
      fixedLocalDate: fixedLeapDay,
      fixedLeapDayKey,
      rotatedDateKey,
      invalidDateKey: invalid.key,
      invalidDateObserved: invalid.invalidDate,
      restoredDateKey: restored.key,
      restoredDateExpected: restored.expected,
      restoredDateIsNative: restored.restoredDate,
      restoredState: restored.state,
      tickAfterRestore,
      pageErrors: pageErrors.length,
      consoleErrors: consoleErrors.length,
    };
  } finally {
    await page.close();
  }
}

function installFakeSharedAudioContext() {
  const audioDescriptors = {
    AudioContext: Object.getOwnPropertyDescriptor(window, "AudioContext"),
    webkitAudioContext: Object.getOwnPropertyDescriptor(window, "webkitAudioContext"),
  };
  const probe = {
    contextCount: 0,
    resumeCalls: 0,
    suspendCalls: 0,
    closeCalls: 0,
    oscillatorNodes: 0,
    oscillatorStarts: 0,
    droneStarts: 0,
    toneStarts: 0,
    lastToneStart: null,
    gainNodes: 0,
    filterNodes: 0,
    bufferNodes: 0,
    bufferSources: 0,
    bufferSourceStarts: 0,
    lastBufferStart: null,
    audioMasters: 0,
    targetCalls: 0,
    lastTargetValue: null,
    lastTargetTime: null,
    initialStates: [],
    contexts: [],
    restored: false,
  };

  class FakeAudioParam {
    constructor(value = 0) {
      this.value = value;
      this.events = [];
    }
    setValueAtTime(value, time) {
      this.value = value;
      this.events.push({ type: "setValueAtTime", value, time });
      return this;
    }
    exponentialRampToValueAtTime(value, time) {
      this.value = value;
      this.events.push({ type: "exponentialRampToValueAtTime", value, time });
      return this;
    }
    linearRampToValueAtTime(value, time) {
      this.value = value;
      this.events.push({ type: "linearRampToValueAtTime", value, time });
      return this;
    }
    setTargetAtTime(value, time, constant) {
      this.value = value;
      this.events.push({ type: "setTargetAtTime", value, time, constant });
      probe.targetCalls += 1;
      probe.lastTargetValue = value;
      probe.lastTargetTime = time;
      return this;
    }
    cancelScheduledValues(time) {
      this.events.push({ type: "cancelScheduledValues", time });
      return this;
    }
    setValueCurveAtTime(values, time, duration) {
      this.events.push({ type: "setValueCurveAtTime", time, duration });
      return this;
    }
  }

  class FakeAudioNode {
    constructor(context, kind) {
      this.context = context;
      this.kind = kind;
      this.connections = [];
    }
    connect(destination) {
      this.connections.push(destination);
      if (this.kind === "gain" && destination === this.context.destination) {
        probe.audioMasters += 1;
      }
      return destination;
    }
    disconnect() {
      this.connections = [];
    }
  }

  class FakeGainNode extends FakeAudioNode {
    constructor(context) {
      super(context, "gain");
      this.gain = new FakeAudioParam(1);
      probe.gainNodes += 1;
    }
  }

  class FakeOscillatorNode extends FakeAudioNode {
    constructor(context) {
      super(context, "oscillator");
      this.type = "sine";
      this.frequency = new FakeAudioParam(440);
      this.detune = new FakeAudioParam(0);
      this.startCalls = [];
      this.stopCalls = [];
      probe.oscillatorNodes += 1;
    }
    start(...args) {
      const when = args.length > 0 ? Number(args[0]) : null;
      this.startCalls.push(when);
      probe.oscillatorStarts += 1;
      if (args.length === 0) {
        probe.droneStarts += 1;
      } else {
        probe.toneStarts += 1;
        if (Number.isFinite(when)) {
          probe.lastToneStart =
            probe.lastToneStart === null
              ? when
              : Math.max(probe.lastToneStart, when);
        }
      }
    }
    stop(when) {
      this.stopCalls.push(Number(when));
    }
  }

  class FakeBiquadFilterNode extends FakeAudioNode {
    constructor(context) {
      super(context, "biquad-filter");
      this.type = "lowpass";
      this.frequency = new FakeAudioParam(350);
      this.Q = new FakeAudioParam(1);
      this.gain = new FakeAudioParam(0);
      probe.filterNodes += 1;
    }
  }

  class FakeBufferSourceNode extends FakeAudioNode {
    constructor(context) {
      super(context, "buffer-source");
      this.buffer = null;
      this.loop = false;
      probe.bufferSources += 1;
    }
    start(...args) {
      probe.bufferSourceStarts += 1;
      if (args.length > 0 && Number.isFinite(Number(args[0]))) {
        probe.lastBufferStart = Number(args[0]);
      }
    }
    stop() {}
  }

  class FakeAudioContext {
    constructor() {
      probe.contextCount += 1;
      probe.contexts.push(this);
      probe.initialStates.push("suspended");
      this.id = probe.contextCount;
      this.state = "suspended";
      this.sampleRate = 44100;
      this.destination = { kind: "destination", contextId: this.id };
      this._baseTime = 0;
      this._runningStart = null;
    }
    get currentTime() {
      if (this._runningStart === null) {
        return this._baseTime;
      }
      return this._baseTime + (performance.now() - this._runningStart) / 1000;
    }
    resume() {
      probe.resumeCalls += 1;
      if (this.state === "closed") {
        return Promise.reject(new Error("AudioContext is closed"));
      }
      if (this.state === "suspended") {
        this._runningStart = performance.now();
        this.state = "running";
      }
      return Promise.resolve();
    }
    suspend() {
      probe.suspendCalls += 1;
      if (this.state === "closed") {
        return Promise.reject(new Error("AudioContext is closed"));
      }
      if (this.state === "running") {
        this._baseTime = this.currentTime;
        this._runningStart = null;
        this.state = "suspended";
      }
      return Promise.resolve();
    }
    close() {
      probe.closeCalls += 1;
      if (this.state === "closed") {
        return Promise.resolve();
      }
      this._baseTime = this.currentTime;
      this._runningStart = null;
      this.state = "closed";
      return Promise.resolve();
    }
    createGain() {
      return new FakeGainNode(this);
    }
    createOscillator() {
      return new FakeOscillatorNode(this);
    }
    createBiquadFilter() {
      return new FakeBiquadFilterNode(this);
    }
    createBuffer(numberOfChannels, length, sampleRate) {
      probe.bufferNodes += 1;
      return {
        numberOfChannels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData() {
          return new Float32Array(length);
        },
      };
    }
    createBufferSource() {
      return new FakeBufferSourceNode(this);
    }
  }

  probe.snapshot = () => {
    const context = probe.contexts.at(-1) ?? null;
    return {
      contexts: probe.contextCount,
      initialStates: [...probe.initialStates],
      state: context?.state ?? "none",
      contextStates: probe.contexts.map(item => item.state),
      currentTime: context?.currentTime ?? 0,
      resumeCalls: probe.resumeCalls,
      suspendCalls: probe.suspendCalls,
      closeCalls: probe.closeCalls,
      oscillatorNodes: probe.oscillatorNodes,
      oscillatorStarts: probe.oscillatorStarts,
      droneStarts: probe.droneStarts,
      toneStarts: probe.toneStarts,
      lastToneStart: probe.lastToneStart,
      gainNodes: probe.gainNodes,
      filterNodes: probe.filterNodes,
      bufferNodes: probe.bufferNodes,
      bufferSources: probe.bufferSources,
      bufferSourceStarts: probe.bufferSourceStarts,
      lastBufferStart: probe.lastBufferStart,
      audioMasters: probe.audioMasters,
      targetCalls: probe.targetCalls,
      lastTargetValue: probe.lastTargetValue,
      lastTargetTime: probe.lastTargetTime,
      restored: probe.restored,
    };
  };
  probe.suspendActiveContext = () => {
    const context = probe.contexts.at(-1);
    if (!context) {
      return "none";
    }
    context.suspend();
    return context.state;
  };
  probe.closeContexts = () => {
    for (const context of probe.contexts) {
      if (context.state !== "closed") {
        context.close();
      }
    }
    return probe.contexts.map(context => context.state);
  };
  probe.restore = () => {
    probe.closeContexts();
    for (const name of ["AudioContext", "webkitAudioContext"]) {
      const descriptor = audioDescriptors[name];
      if (descriptor) {
        Object.defineProperty(window, name, descriptor);
      } else {
        delete window[name];
      }
    }
    probe.restored = true;
    return probe.snapshot();
  };

  for (const name of ["AudioContext", "webkitAudioContext"]) {
    const descriptor = audioDescriptors[name];
    if (descriptor && "value" in descriptor) {
      Object.defineProperty(window, name, { ...descriptor, value: FakeAudioContext });
    } else {
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: false,
        writable: true,
        value: FakeAudioContext,
      });
    }
  }
  window.__sharedAudioProbe = probe;
}

function installSharedScoreLifecycleProbe() {
  const timerDescriptors = {
    setInterval: Object.getOwnPropertyDescriptor(window, "setInterval"),
    clearInterval: Object.getOwnPropertyDescriptor(window, "clearInterval"),
  };
  const nativeSetInterval = window.setInterval;
  const nativeClearInterval = window.clearInterval;
  let timerCreateCalls = 0;
  let timerClearCalls = 0;
  let timersRestored = false;
  const activeIntervals = new Map();
  const patchWindowProperty = (name, descriptor, value) => {
    if (descriptor && "value" in descriptor) {
      Object.defineProperty(window, name, { ...descriptor, value });
    } else {
      Object.defineProperty(window, name, {
        configurable: true,
        enumerable: false,
        writable: true,
        value,
      });
    }
  };
  patchWindowProperty(
    "setInterval",
    timerDescriptors.setInterval,
    function(callback, delay, ...args) {
      const id = nativeSetInterval.call(window, callback, delay, ...args);
      timerCreateCalls += 1;
      activeIntervals.set(id, {
        delay: Number(delay),
        callbackName: typeof callback === "function" ? callback.name : "",
      });
      return id;
    },
  );
  patchWindowProperty(
    "clearInterval",
    timerDescriptors.clearInterval,
    function(id) {
      timerClearCalls += 1;
      activeIntervals.delete(id);
      return nativeClearInterval.call(window, id);
    },
  );
  const timerSnapshot = () => ({
    createCalls: timerCreateCalls,
    clearCalls: timerClearCalls,
    activeCount: activeIntervals.size,
    activeDelays: [...activeIntervals.values()].map(item => item.delay),
    activeCallbackNames: [...activeIntervals.values()].map(
      item => item.callbackName,
    ),
    restored: timersRestored,
  });
  window.__sharedTimerProbe = {
    snapshot: timerSnapshot,
    restore() {
      for (const id of [...activeIntervals.keys()]) {
        nativeClearInterval.call(window, id);
      }
      activeIntervals.clear();
      if (timerDescriptors.setInterval) {
        Object.defineProperty(window, "setInterval", timerDescriptors.setInterval);
      } else {
        delete window.setInterval;
      }
      if (timerDescriptors.clearInterval) {
        Object.defineProperty(window, "clearInterval", timerDescriptors.clearInterval);
      } else {
        delete window.clearInterval;
      }
      timersRestored = true;
      return timerSnapshot();
    },
  };

  const visibilityDescriptors = {
    hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
    visibilityState: Object.getOwnPropertyDescriptor(
      document,
      "visibilityState",
    ),
  };
  const visibilityState = { hidden: false, visibilityState: "visible" };
  let visibilityRestored = false;
  const applyVisibility = () => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      enumerable: true,
      get: () => visibilityState.hidden,
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      enumerable: true,
      get: () => visibilityState.visibilityState,
    });
  };
  applyVisibility();
  window.__sharedVisibilityProbe = {
    setVisibility(hidden, dispatch = true) {
      visibilityState.hidden = Boolean(hidden);
      visibilityState.visibilityState = visibilityState.hidden
        ? "hidden"
        : "visible";
      applyVisibility();
      if (dispatch) {
        document.dispatchEvent(new Event("visibilitychange"));
      }
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
        restored: visibilityRestored,
      };
    },
    snapshot() {
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
        restored: visibilityRestored,
      };
    },
    restore() {
      for (const key of ["hidden", "visibilityState"]) {
        const descriptor = visibilityDescriptors[key];
        if (descriptor) {
          Object.defineProperty(document, key, descriptor);
        } else {
          delete document[key];
        }
      }
      visibilityRestored = true;
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
        restored: visibilityRestored,
      };
    },
  };
}

function installPageToolsProbe(options = {}) {
  const fullscreenSupported = Boolean(options.fullscreenSupported);
  const gameStateKey = options.gameStateKey || "__moCreativeGameState";
  const gameStateDescriptor = Object.getOwnPropertyDescriptor(
    window,
    gameStateKey,
  );
  window[gameStateKey] = { screen: options.initialScreen || "title" };
  const nativeInstantiate = WebAssembly.instantiate;
  const instantiateDescriptor = Object.getOwnPropertyDescriptor(
    WebAssembly,
    "instantiate",
  );
  const nativeExports = [];
  const nativeExportCalls = [];
  const acceptedCommands = [];
  let enterScreenTransitions = 0;
  let proxiedExports = false;
  let webAssemblyRestored = false;
  let fullscreenRestored = false;
  let gameStateRestored = false;

  const fullscreenState = {
    active: false,
    requestCalls: 0,
    exitCalls: 0,
    fullscreenChanges: 0,
  };
  const fullscreenDescriptors = {
    fullscreenEnabled: Object.getOwnPropertyDescriptor(
      Document.prototype,
      "fullscreenEnabled",
    ),
    fullscreenElement: Object.getOwnPropertyDescriptor(
      Document.prototype,
      "fullscreenElement",
    ),
    documentExitFullscreen: Object.getOwnPropertyDescriptor(
      Document.prototype,
      "exitFullscreen",
    ),
    elementRequestFullscreen: Object.getOwnPropertyDescriptor(
      Element.prototype,
      "requestFullscreen",
    ),
  };

  const publishGameState = state => {
    const imports = window.__moCreativeRuntime?.imports;
    if (!imports) {
      return false;
    }
    const json = JSON.stringify(state);
    const handle = imports.begin_text();
    for (const character of json) {
      imports.text_append(handle, character.codePointAt(0));
    }
    imports.publish_text(handle);
    return true;
  };

  const wrapInstance = realInstance => {
    const exports = {};
    const nativeExportFunctions = new Map();
    for (const name of Object.keys(realInstance.exports)) {
      const value = realInstance.exports[name];
      nativeExports.push(name);
      if (typeof value === "function") {
        nativeExportFunctions.set(name, value);
        if (name !== "runtime_key") {
          exports[name] = (...args) => {
            nativeExportCalls.push(name);
            return value.apply(realInstance, args);
          };
        }
      } else {
        exports[name] = value;
      }
    }
    const nativeRuntimeKey = nativeExportFunctions.get("runtime_key");
    if (nativeRuntimeKey) {
      exports.runtime_key = (code, modifiers, down) => {
        nativeExportCalls.push("runtime_key");
        const result = nativeRuntimeKey.apply(realInstance, [
          code,
          modifiers,
          down,
        ]);
        if (Number(code) === 13 && Number(down) !== 0) {
          publishGameState({ screen: options.enterScreen || "planning" });
          enterScreenTransitions += 1;
        }
        return result;
      };
    }
    exports.runtime_command = command => {
      acceptedCommands.push(Number(command));
      return 1;
    };
    proxiedExports = true;
    return new Proxy(realInstance, {
      get(target, property) {
        if (property === "exports") {
          return exports;
        }
        return Reflect.get(target, property);
      },
    });
  };

  const wrappedInstantiate = async function (...args) {
    const result = await nativeInstantiate.apply(WebAssembly, args);
    if (args.length >= 2) {
      return {
        instance: wrapInstance(result.instance),
        module: result.module,
      };
    }
    return wrapInstance(result);
  };
  if (instantiateDescriptor && "value" in instantiateDescriptor) {
    Object.defineProperty(WebAssembly, "instantiate", {
      ...instantiateDescriptor,
      value: wrappedInstantiate,
    });
  } else {
    Object.defineProperty(WebAssembly, "instantiate", {
      configurable: true,
      enumerable: false,
      writable: true,
      value: wrappedInstantiate,
    });
  }

  const defineFromOriginal = (target, name, original, patch) => {
    const descriptor = original
      ? { ...original, ...patch }
      : { configurable: true, enumerable: true, ...patch };
    Object.defineProperty(target, name, {
      ...descriptor,
    });
  };
  defineFromOriginal(Document.prototype, "fullscreenEnabled", fullscreenDescriptors.fullscreenEnabled, {
    enumerable: true,
    get: () => fullscreenSupported,
  });
  defineFromOriginal(Document.prototype, "fullscreenElement", fullscreenDescriptors.fullscreenElement, {
    enumerable: true,
    get: () => (fullscreenState.active ? document.documentElement : null),
  });
  const requestFullscreen = fullscreenSupported
    ? () => {
        fullscreenState.requestCalls += 1;
        fullscreenState.active = true;
        fullscreenState.fullscreenChanges += 1;
        document.dispatchEvent(new Event("fullscreenchange"));
        return Promise.resolve();
      }
    : undefined;
  const exitFullscreen = fullscreenSupported
    ? () => {
        fullscreenState.exitCalls += 1;
        fullscreenState.active = false;
        fullscreenState.fullscreenChanges += 1;
        document.dispatchEvent(new Event("fullscreenchange"));
        return Promise.resolve();
      }
    : undefined;
  defineFromOriginal(Element.prototype, "requestFullscreen", fullscreenDescriptors.elementRequestFullscreen, {
    enumerable: false,
    writable: true,
    value: requestFullscreen,
  });
  defineFromOriginal(Document.prototype, "exitFullscreen", fullscreenDescriptors.documentExitFullscreen, {
    enumerable: false,
    writable: true,
    value: exitFullscreen,
  });

  const descriptorsMatch = (target, name, original) => {
    const restored = Object.getOwnPropertyDescriptor(target, name);
    if (!original) {
      return restored === undefined;
    }
    if (!restored) {
      return false;
    }
    return (
      restored.configurable === original.configurable &&
      restored.enumerable === original.enumerable &&
      restored.writable === original.writable &&
      restored.get === original.get &&
      restored.set === original.set &&
      restored.value === original.value
    );
  };

  window.__sharedPageToolsProbe = {
    snapshot() {
      return {
        fullscreenSupported,
        fullscreen: { ...fullscreenState },
        acceptedCommands: [...acceptedCommands],
        enterScreenTransitions,
        gameState: window[gameStateKey] ?? null,
        nativeExportCalls: [...nativeExportCalls],
        proxiedExports,
        nativeExports: [...nativeExports],
        nativeExportCount: nativeExports.length,
        webAssemblyRestored,
        fullscreenRestored,
        gameStateRestored,
      };
    },
    restore() {
      if (instantiateDescriptor) {
        Object.defineProperty(WebAssembly, "instantiate", instantiateDescriptor);
      } else {
        delete WebAssembly.instantiate;
      }
      webAssemblyRestored =
        descriptorsMatch(WebAssembly, "instantiate", instantiateDescriptor) &&
        WebAssembly.instantiate === nativeInstantiate;
      for (const [target, name, original] of [
        [
          Document.prototype,
          "fullscreenEnabled",
          fullscreenDescriptors.fullscreenEnabled,
        ],
        [
          Document.prototype,
          "fullscreenElement",
          fullscreenDescriptors.fullscreenElement,
        ],
        [
          Document.prototype,
          "exitFullscreen",
          fullscreenDescriptors.documentExitFullscreen,
        ],
        [
          Element.prototype,
          "requestFullscreen",
          fullscreenDescriptors.elementRequestFullscreen,
        ],
      ]) {
        if (original) {
          Object.defineProperty(target, name, original);
        } else {
          delete target[name];
        }
      }
      if (gameStateDescriptor) {
        Object.defineProperty(window, gameStateKey, gameStateDescriptor);
        gameStateRestored = descriptorsMatch(
          window,
          gameStateKey,
          gameStateDescriptor,
        );
      } else {
        delete window[gameStateKey];
        gameStateRestored =
          Object.getOwnPropertyDescriptor(window, gameStateKey) === undefined;
      }
      const inheritedRequestFullscreenRestored =
        typeof document.documentElement?.requestFullscreen === "function";
      fullscreenRestored =
        inheritedRequestFullscreenRestored &&
        descriptorsMatch(
          Document.prototype,
          "fullscreenEnabled",
          fullscreenDescriptors.fullscreenEnabled,
        ) &&
        descriptorsMatch(
          Document.prototype,
          "fullscreenElement",
          fullscreenDescriptors.fullscreenElement,
        ) &&
        descriptorsMatch(
          Document.prototype,
          "exitFullscreen",
          fullscreenDescriptors.documentExitFullscreen,
        ) &&
        descriptorsMatch(
          Element.prototype,
          "requestFullscreen",
          fullscreenDescriptors.elementRequestFullscreen,
        );
      return {
        webAssemblyRestored,
        fullscreenRestored,
        inheritedRequestFullscreenRestored,
        gameStateRestored,
        webAssemblyNativeRestored: WebAssembly.instantiate === nativeInstantiate,
      };
    },
  };
}

async function inspectSharedScoreLifecycle(context, origin, entry) {
  const label = `${entry.title} shared ambient score lifecycle`;
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  const urlPattern = entryRoutePattern(entry);
  const originalHtml = readFileSync(join(siteDir, entry.path), "utf8");
  const mutatedHtml = mutateScoreEntryHtml(originalHtml);
  let routeRequests = 0;

  const read = () =>
    page.evaluate(stateKey => {
      const score = window.__moCreativeScore;
      const lifecycle = window.__moCreativeScoreLifecycle;
      const audio = window.__sharedAudioProbe?.snapshot?.() ?? null;
      const timers = window.__sharedTimerProbe?.snapshot?.() ?? null;
      const visibility = window.__sharedVisibilityProbe?.snapshot?.() ?? null;
      return {
        state: window[stateKey],
        ticks: window.__moCreativeRuntimeTickCount ?? 0,
        motion: window.__moCreativeMotion ?? null,
        score: score
          ? {
              keys: Object.keys(score).sort(),
              kind: score.kind,
              started: score.started,
              gain: score.gain,
              level: score.level,
            }
          : null,
        lifecycle: lifecycle
          ? {
              keys: Object.keys(lifecycle).sort(),
              pageHidden: lifecycle.pageHidden,
              pageHideSuspended: lifecycle.pageHideSuspended,
              hidden: lifecycle.hidden,
              timerActive: lifecycle.timerActive,
              contextState: lifecycle.contextState,
              started: lifecycle.started,
            }
          : null,
        visibility,
        audio,
        timers,
        gameState: window.__moCreativeGameState ?? null,
      };
    }, entry.stateKey);

  const waitFor = async (predicate, argument, message, timeout = 8_000) => {
    try {
      await page.waitForFunction(predicate, argument, { timeout });
    } catch (error) {
      const snapshot = await read().catch(() => null);
      fail(
        `${label}: ${message}: snapshot=${JSON.stringify(snapshot)}; ` +
          `baseline=${JSON.stringify(argument)}; ` +
          `waitError=${error.message}; ` +
          `pageErrors=${pageErrors.join("; ") || "none"}; ` +
          `consoleErrors=${consoleErrors.join("; ") || "none"}`,
      );
    }
  };
  const summarize = snapshot => ({
    ticks: snapshot.ticks,
    score: snapshot.score
      ? {
          started: snapshot.score.started,
          level: snapshot.score.level,
          gain: snapshot.score.gain,
        }
      : null,
    lifecycle: snapshot.lifecycle,
    audio: snapshot.audio
      ? {
          contexts: snapshot.audio.contexts,
          state: snapshot.audio.state,
          contextStates: snapshot.audio.contextStates,
          currentTime: snapshot.audio.currentTime,
          resumeCalls: snapshot.audio.resumeCalls,
          suspendCalls: snapshot.audio.suspendCalls,
          oscillatorNodes: snapshot.audio.oscillatorNodes,
          oscillatorStarts: snapshot.audio.oscillatorStarts,
          droneStarts: snapshot.audio.droneStarts,
          toneStarts: snapshot.audio.toneStarts,
          lastToneStart: snapshot.audio.lastToneStart,
          gainNodes: snapshot.audio.gainNodes,
          filterNodes: snapshot.audio.filterNodes,
          bufferNodes: snapshot.audio.bufferNodes,
          bufferSources: snapshot.audio.bufferSources,
          bufferSourceStarts: snapshot.audio.bufferSourceStarts,
          audioMasters: snapshot.audio.audioMasters,
          targetCalls: snapshot.audio.targetCalls,
          lastTargetValue: snapshot.audio.lastTargetValue,
        }
      : null,
    timers: snapshot.timers
      ? {
          createCalls: snapshot.timers.createCalls,
          clearCalls: snapshot.timers.clearCalls,
          activeCount: snapshot.timers.activeCount,
          activeDelays: snapshot.timers.activeDelays,
          activeCallbackNames: snapshot.timers.activeCallbackNames,
        }
      : null,
  });
  const assertLifecycle = (snapshot, expected, phase) => {
    const actual = snapshot.lifecycle ?? {};
    for (const key of [
      "pageHidden",
      "pageHideSuspended",
      "hidden",
      "timerActive",
      "contextState",
      "started",
    ]) {
      if (actual[key] !== expected[key]) {
        fail(
          `${label}: ${phase} lifecycle.${key} mismatch: expected ` +
            `${JSON.stringify(expected[key])}, got ${JSON.stringify(actual[key])}; ` +
            `snapshot=${JSON.stringify(summarize(snapshot))}`,
        );
      }
    }
    if (snapshot.score?.started !== expected.started) {
      fail(
        `${label}: ${phase} score.started mismatch: expected ` +
            `${JSON.stringify(expected.started)}, got ${JSON.stringify(snapshot.score?.started)}`,
      );
    }
  };
  const assertLevel = (snapshot, expectedLevel, phase) => {
    if (
      snapshot.score?.level !== expectedLevel ||
      snapshot.score?.gain !== expectedLevel
    ) {
      fail(
        `${label}: ${phase} score level/gain mismatch: expected ` +
          `${expectedLevel}, got level=${snapshot.score?.level}, gain=${snapshot.score?.gain}`,
      );
    }
  };
  const assertActiveInterval = (snapshot, expectedCount, phase) => {
    if (snapshot.timers?.activeCount !== expectedCount) {
      fail(
        `${label}: ${phase} active score intervals mismatch: expected ` +
          `${expectedCount}, got ${snapshot.timers?.activeCount}; timers=${JSON.stringify(snapshot.timers)}`,
      );
    }
    if (
      expectedCount > 0 &&
      (snapshot.timers.activeDelays.length !== expectedCount ||
        snapshot.timers.activeDelays.some(delay => delay !== 250))
    ) {
      fail(
        `${label}: ${phase} unexpected active score interval delays: ` +
          JSON.stringify(snapshot.timers.activeDelays),
      );
    }
  };
  const assertAudioGraph = (snapshot, phase) => {
    const audio = snapshot.audio;
    if (
      audio.contexts !== 1 ||
      audio.audioMasters !== 1 ||
      audio.droneStarts !== 3 ||
      audio.oscillatorNodes !== audio.droneStarts + audio.toneStarts
    ) {
      fail(
        `${label}: ${phase} duplicated audio graph detected: ` +
          JSON.stringify({
            contexts: audio.contexts,
            audioMasters: audio.audioMasters,
            droneStarts: audio.droneStarts,
            oscillatorNodes: audio.oscillatorNodes,
            toneStarts: audio.toneStarts,
          }),
      );
    }
  };
  const assertNoErrors = where => {
    if (pageErrors.length > 0) {
      fail(`${label}: ${where} uncaught page error: ${pageErrors.join("; ")}`);
    }
    if (consoleErrors.length > 0) {
      fail(`${label}: ${where} console error: ${consoleErrors.join("; ")}`);
    }
  };

  let restoration = null;
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(installFakeSharedAudioContext);
    await page.addInitScript(installSharedScoreLifecycleProbe);
    await page.route(urlPattern, route => {
      routeRequests += 1;
      return route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: mutatedHtml,
      });
    });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await waitFor(
      stateKey => {
        return (
          window[stateKey] === "running" &&
          Boolean(window.__moCreativeRuntime) &&
          Boolean(window.__moCreativeScore) &&
          Boolean(window.__moCreativeScoreLifecycle) &&
          (window.__moCreativeRuntimeTickCount ?? 0) > 0
        );
      },
      entry.stateKey,
      "runtime did not reach running state with score diagnostics",
      30_000,
    );

    const initial = await read();
    if (
      JSON.stringify(initial.score?.keys) !==
      JSON.stringify(["gain", "kind", "level", "started"])
    ) {
      fail(
        `${label}: __moCreativeScore fields changed: ${JSON.stringify(initial.score)}`,
      );
    }
    if (initial.score?.kind !== "pentatonic") {
      fail(
        `${label}: ambient score kind mismatch: ${JSON.stringify(initial.score)}`,
      );
    }
    if (initial.score?.started !== false || initial.score?.gain !== 0 || initial.score?.level !== 0) {
      fail(
        `${label}: initial score was not silent/unstarted: ${JSON.stringify(initial.score)}`,
      );
    }
    if (
      JSON.stringify(initial.lifecycle?.keys) !==
      JSON.stringify([
        "contextState",
        "hidden",
        "pageHidden",
        "pageHideSuspended",
        "started",
        "timerActive",
      ])
    ) {
      fail(
        `${label}: lifecycle diagnostic fields mismatch: ${JSON.stringify(initial.lifecycle)}`,
      );
    }
    assertLifecycle(
      initial,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: false,
        contextState: "none",
        started: false,
      },
      "initial",
    );
    if (
      initial.audio.contexts !== 0 ||
      initial.audio.oscillatorStarts !== 0 ||
      initial.audio.resumeCalls !== 0 ||
      initial.audio.suspendCalls !== 0 ||
      initial.timers.createCalls !== 0 ||
      initial.timers.clearCalls !== 0 ||
      initial.timers.activeCount !== 0
    ) {
      fail(
        `${label}: initial audio/timer resources were created: ` +
          JSON.stringify({ audio: initial.audio, timers: initial.timers }),
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(true));
    await waitFor(
      () => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        return (
          lifecycle?.pageHidden === true &&
          lifecycle?.hidden === true &&
          lifecycle?.timerActive === false &&
          lifecycle?.contextState === "none"
        );
      },
      null,
      "hidden transition before first input did not update lifecycle",
    );
    const hiddenBeforeInput = await read();
    assertLifecycle(
      hiddenBeforeInput,
      {
        pageHidden: true,
        pageHideSuspended: false,
        hidden: true,
        timerActive: false,
        contextState: "none",
        started: false,
      },
      "hidden-before-input",
    );
    if (
      hiddenBeforeInput.audio.contexts !== 0 ||
      hiddenBeforeInput.timers.createCalls !== 0 ||
      hiddenBeforeInput.audio.oscillatorStarts !== 0
    ) {
      fail(
        `${label}: hidden-before-input created audio/timer resources: ` +
          JSON.stringify({ audio: hiddenBeforeInput.audio, timers: hiddenBeforeInput.timers }),
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(false));
    await waitFor(
      baseline => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        return (
          lifecycle?.pageHidden === false &&
          lifecycle?.hidden === false &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline
        );
      },
      hiddenBeforeInput.ticks,
      "visible-before-input transition did not restore runtime ticks",
    );
    await page.waitForTimeout(200);
    const visibleBeforeInput = await read();
    assertLifecycle(
      visibleBeforeInput,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: false,
        contextState: "none",
        started: false,
      },
      "visible-before-input",
    );
    if (
      visibleBeforeInput.audio.contexts !== 0 ||
      visibleBeforeInput.timers.createCalls !== 0 ||
      visibleBeforeInput.timers.activeCount !== 0 ||
      visibleBeforeInput.audio.oscillatorStarts !== 0 ||
      visibleBeforeInput.lifecycle.started !== false
    ) {
      fail(
        `${label}: hidden/visible transitions before input created a score: ` +
          JSON.stringify({
            audio: visibleBeforeInput.audio,
            timers: visibleBeforeInput.timers,
            lifecycle: visibleBeforeInput.lifecycle,
          }),
      );
    }

    await page.evaluate(() => {
      window.__moCreativeGameState = { muted: false, music_level: 0.8 };
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          pointerId: 7001,
          pointerType: "mouse",
          isPrimary: true,
          button: 0,
          buttons: 1,
          clientX: 12,
          clientY: 12,
        }),
      );
    });
    await waitFor(
      baseline => {
        const score = window.__moCreativeScore;
        const lifecycle = window.__moCreativeScoreLifecycle;
        const audio = window.__sharedAudioProbe;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          score?.started === true &&
          score?.level === 0.8 &&
          score?.gain === 0.8 &&
          lifecycle?.started === true &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          audio?.contextCount === 1 &&
          audio?.audioMasters === 1 &&
          audio?.droneStarts === 3 &&
          audio?.toneStarts >= 1 &&
          timers.activeCount === 1 &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline
        );
      },
      visibleBeforeInput.ticks,
      "first pointerdown did not start a single ambient score graph",
    );
    const started = await read();
    assertLifecycle(
      started,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "score-started",
    );
    assertLevel(started, 0.8, "score-started");
    assertActiveInterval(started, 1, "score-started");
    assertAudioGraph(started, "score-started");
    if (
      started.audio.contexts !== 1 ||
      started.audio.state !== "running" ||
      started.audio.resumeCalls !== 1 ||
      started.audio.suspendCalls !== 0 ||
      started.timers.createCalls !== 1 ||
      started.timers.clearCalls !== 0 ||
      started.audio.toneStarts < 1 ||
      started.audio.lastToneStart === null ||
      started.ticks <= visibleBeforeInput.ticks
    ) {
      fail(
        `${label}: score start evidence mismatch: ${JSON.stringify(summarize(started))}`,
      );
    }
    if (
      !Number.isFinite(started.audio.currentTime) ||
      started.audio.currentTime <= 0
    ) {
      fail(
        `${label}: fake AudioContext currentTime did not advance after start: ` +
          JSON.stringify(started.audio.currentTime),
      );
    }

    await waitFor(
      baseline => {
        const audio = window.__sharedAudioProbe;
        return (
          audio?.contextCount === 1 &&
          audio?.droneStarts === 3 &&
          audio?.toneStarts > baseline.toneStarts &&
          audio?.lastToneStart > baseline.lastToneStart &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        toneStarts: started.audio.toneStarts,
        lastToneStart: started.audio.lastToneStart,
        ticks: started.ticks,
      },
      "score scheduling and runtime ticks did not advance",
      6_000,
    );
    const schedulingAdvanced = await read();
    assertLifecycle(
      schedulingAdvanced,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "scheduling-advanced",
    );
    assertLevel(schedulingAdvanced, 0.8, "scheduling-advanced");
    assertActiveInterval(schedulingAdvanced, 1, "scheduling-advanced");
    assertAudioGraph(schedulingAdvanced, "scheduling-advanced");
    if (
      schedulingAdvanced.audio.toneStarts <= started.audio.toneStarts ||
      schedulingAdvanced.audio.lastToneStart <= started.audio.lastToneStart ||
      schedulingAdvanced.audio.oscillatorStarts <= started.audio.oscillatorStarts ||
      schedulingAdvanced.ticks <= started.ticks ||
      schedulingAdvanced.audio.currentTime <= started.audio.currentTime ||
      schedulingAdvanced.timers.createCalls !== 1 ||
      schedulingAdvanced.timers.clearCalls !== 0
    ) {
      fail(
        `${label}: oscillator scheduling did not advance deterministically: ` +
          JSON.stringify(summarize(schedulingAdvanced)),
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(true));
    await waitFor(
      () => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHidden === true &&
          lifecycle?.pageHideSuspended === false &&
          lifecycle?.hidden === true &&
          lifecycle?.timerActive === false &&
          lifecycle?.contextState === "suspended" &&
          timers.activeCount === 0
        );
      },
      null,
      "hidden visibilitychange did not suspend ambient score",
    );
    const hiddenImmediate = await read();
    assertLifecycle(
      hiddenImmediate,
      {
        pageHidden: true,
        pageHideSuspended: false,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "hidden-visibility",
    );
    assertLevel(hiddenImmediate, 0.8, "hidden-visibility");
    assertActiveInterval(hiddenImmediate, 0, "hidden-visibility");
    assertAudioGraph(hiddenImmediate, "hidden-visibility");
    if (
      hiddenImmediate.audio.state !== "suspended" ||
      hiddenImmediate.audio.suspendCalls !== 1 ||
      hiddenImmediate.audio.resumeCalls !== started.audio.resumeCalls ||
      hiddenImmediate.timers.createCalls !== 1 ||
      hiddenImmediate.timers.clearCalls !== 1
    ) {
      fail(
        `${label}: hidden suspend counts mismatch: ${JSON.stringify(summarize(hiddenImmediate))}`,
      );
    }
    const hiddenOscillatorBaseline = {
      toneStarts: hiddenImmediate.audio.toneStarts,
      oscillatorStarts: hiddenImmediate.audio.oscillatorStarts,
      oscillatorNodes: hiddenImmediate.audio.oscillatorNodes,
      bufferSourceStarts: hiddenImmediate.audio.bufferSourceStarts,
      ticks: hiddenImmediate.ticks,
      currentTime: hiddenImmediate.audio.currentTime,
      lastToneStart: hiddenImmediate.audio.lastToneStart,
    };
    await page.waitForTimeout(260);
    const hiddenAfterWait = await read();
    assertLifecycle(
      hiddenAfterWait,
      {
        pageHidden: true,
        pageHideSuspended: false,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "hidden-after-wait",
    );
    assertLevel(hiddenAfterWait, 0.8, "hidden-after-wait");
    if (
      hiddenAfterWait.timers.activeCount !== 0 ||
      hiddenAfterWait.audio.toneStarts !== hiddenOscillatorBaseline.toneStarts ||
      hiddenAfterWait.audio.oscillatorStarts !== hiddenOscillatorBaseline.oscillatorStarts ||
      hiddenAfterWait.audio.oscillatorNodes !== hiddenOscillatorBaseline.oscillatorNodes ||
      hiddenAfterWait.audio.bufferSourceStarts !== hiddenOscillatorBaseline.bufferSourceStarts ||
      hiddenAfterWait.audio.lastToneStart !== hiddenOscillatorBaseline.lastToneStart ||
      hiddenAfterWait.audio.currentTime !== hiddenOscillatorBaseline.currentTime ||
      hiddenAfterWait.ticks !== hiddenOscillatorBaseline.ticks
    ) {
      fail(
        `${label}: hidden lifecycle kept scheduling tones or runtime ticks: ` +
          JSON.stringify({
            before: hiddenOscillatorBaseline,
            after: summarize(hiddenAfterWait),
          }),
      );
    }

    const beforeHiddenCue = await read();
    await page.evaluate(() => window.__moCreativeRuntime.imports.play_sound(2));
    await page.waitForTimeout(80);
    const hiddenCue = await read();
    assertLifecycle(
      hiddenCue,
      {
        pageHidden: true,
        pageHideSuspended: false,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "hidden-cue",
    );
    if (
      hiddenCue.audio.resumeCalls !== beforeHiddenCue.audio.resumeCalls ||
      hiddenCue.audio.suspendCalls !== beforeHiddenCue.audio.suspendCalls ||
      hiddenCue.audio.oscillatorStarts !== beforeHiddenCue.audio.oscillatorStarts ||
      hiddenCue.audio.toneStarts !== beforeHiddenCue.audio.toneStarts ||
      hiddenCue.audio.oscillatorNodes !== beforeHiddenCue.audio.oscillatorNodes ||
      hiddenCue.audio.gainNodes !== beforeHiddenCue.audio.gainNodes ||
      hiddenCue.timers.activeCount !== 0 ||
      hiddenCue.ticks !== beforeHiddenCue.ticks
    ) {
      fail(
        `${label}: play_sound while lifecycle-hidden resumed audio or scheduled cues: ` +
          JSON.stringify({ before: summarize(beforeHiddenCue), after: summarize(hiddenCue) }),
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(false));
    await waitFor(
      baseline => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const score = window.__moCreativeScore;
        const audio = window.__sharedAudioProbe;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHidden === false &&
          lifecycle?.pageHideSuspended === false &&
          lifecycle?.hidden === false &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          lifecycle?.started === true &&
          score?.started === true &&
          score?.level === 0.8 &&
          score?.gain === 0.8 &&
          audio?.contextCount === 1 &&
          audio?.audioMasters === 1 &&
          audio?.droneStarts === 3 &&
          audio?.contexts?.at(-1)?.state === "running" &&
          audio?.resumeCalls > baseline.resumeCalls &&
          timers.activeCount === 1 &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        resumeCalls: hiddenCue.audio.resumeCalls,
        ticks: hiddenCue.ticks,
      },
      "visible restore did not resume the ambient score",
      6_000,
    );
    await waitFor(
      baseline => {
        const audio = window.__sharedAudioProbe;
        return (
          audio?.toneStarts > baseline.toneStarts &&
          audio?.lastToneStart > baseline.lastToneStart &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        toneStarts: hiddenCue.audio.toneStarts,
        lastToneStart: hiddenCue.audio.lastToneStart,
        ticks: hiddenCue.ticks,
      },
      "ambient score scheduling did not advance after visible restore",
      6_000,
    );
    const visibleRestore = await read();
    assertLifecycle(
      visibleRestore,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "visible-restore",
    );
    assertLevel(visibleRestore, 0.8, "visible-restore");
    assertActiveInterval(visibleRestore, 1, "visible-restore");
    assertAudioGraph(visibleRestore, "visible-restore");
    if (
      visibleRestore.audio.resumeCalls !== hiddenCue.audio.resumeCalls + 1 ||
      visibleRestore.audio.suspendCalls !== 1 ||
      visibleRestore.audio.contexts !== 1 ||
      visibleRestore.audio.state !== "running" ||
      visibleRestore.audio.toneStarts <= hiddenCue.audio.toneStarts ||
      visibleRestore.audio.lastToneStart <= hiddenCue.audio.lastToneStart ||
      visibleRestore.audio.currentTime <= hiddenCue.audio.currentTime ||
      visibleRestore.ticks <= hiddenCue.ticks ||
      visibleRestore.timers.createCalls !== 2 ||
      visibleRestore.timers.clearCalls !== 1 ||
      visibleRestore.lifecycle.started !== true
    ) {
      fail(
        `${label}: visible restore evidence mismatch: ${JSON.stringify(summarize(visibleRestore))}`,
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    });
    await waitFor(
      () => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHideSuspended === true &&
          lifecycle?.hidden === true &&
          lifecycle?.timerActive === false &&
          lifecycle?.contextState === "suspended" &&
          timers.activeCount === 0
        );
      },
      null,
      "persisted pagehide did not suspend ambient score",
    );
    const persistedHidden = await read();
    assertLifecycle(
      persistedHidden,
      {
        pageHidden: false,
        pageHideSuspended: true,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "persisted-pagehide",
    );
    assertLevel(persistedHidden, 0.8, "persisted-pagehide");
    assertActiveInterval(persistedHidden, 0, "persisted-pagehide");
    assertAudioGraph(persistedHidden, "persisted-pagehide");
    if (
      persistedHidden.audio.state !== "suspended" ||
      persistedHidden.audio.suspendCalls !== 2 ||
      persistedHidden.audio.resumeCalls !== visibleRestore.audio.resumeCalls ||
      persistedHidden.timers.createCalls !== 2 ||
      persistedHidden.timers.clearCalls !== 2
    ) {
      fail(
        `${label}: persisted pagehide evidence mismatch: ${JSON.stringify(summarize(persistedHidden))}`,
      );
    }
    const persistedHiddenBaseline = {
      toneStarts: persistedHidden.audio.toneStarts,
      oscillatorStarts: persistedHidden.audio.oscillatorStarts,
      oscillatorNodes: persistedHidden.audio.oscillatorNodes,
      bufferSourceStarts: persistedHidden.audio.bufferSourceStarts,
      lastToneStart: persistedHidden.audio.lastToneStart,
      ticks: persistedHidden.ticks,
      currentTime: persistedHidden.audio.currentTime,
    };
    await page.waitForTimeout(260);
    const persistedHiddenAfterWait = await read();
    assertLifecycle(
      persistedHiddenAfterWait,
      {
        pageHidden: false,
        pageHideSuspended: true,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "persisted-pagehide-after-wait",
    );
    if (
      persistedHiddenAfterWait.timers.activeCount !== 0 ||
      persistedHiddenAfterWait.audio.toneStarts !== persistedHiddenBaseline.toneStarts ||
      persistedHiddenAfterWait.audio.oscillatorStarts !== persistedHiddenBaseline.oscillatorStarts ||
      persistedHiddenAfterWait.audio.oscillatorNodes !== persistedHiddenBaseline.oscillatorNodes ||
      persistedHiddenAfterWait.audio.bufferSourceStarts !== persistedHiddenBaseline.bufferSourceStarts ||
      persistedHiddenAfterWait.audio.lastToneStart !== persistedHiddenBaseline.lastToneStart ||
      persistedHiddenAfterWait.audio.currentTime !== persistedHiddenBaseline.currentTime ||
      persistedHiddenAfterWait.ticks !== persistedHiddenBaseline.ticks
    ) {
      fail(
        `${label}: persisted pagehide kept scheduling tones or runtime ticks: ` +
          JSON.stringify({
            before: persistedHiddenBaseline,
            after: summarize(persistedHiddenAfterWait),
          }),
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await waitFor(
      baseline => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const score = window.__moCreativeScore;
        const audio = window.__sharedAudioProbe;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHideSuspended === false &&
          lifecycle?.pageHidden === false &&
          lifecycle?.hidden === false &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          lifecycle?.started === true &&
          score?.started === true &&
          score?.level === 0.8 &&
          score?.gain === 0.8 &&
          audio?.contextCount === 1 &&
          audio?.audioMasters === 1 &&
          audio?.droneStarts === 3 &&
          audio?.contexts?.at(-1)?.state === "running" &&
          audio?.toneStarts > baseline.toneStarts &&
          audio?.resumeCalls > baseline.resumeCalls &&
          timers.activeCount === 1 &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks &&
          window[baseline.stateKey] === "running"
        );
      },
      {
        toneStarts: persistedHiddenAfterWait.audio.toneStarts,
        resumeCalls: persistedHiddenAfterWait.audio.resumeCalls,
        ticks: persistedHiddenAfterWait.ticks,
        stateKey: entry.stateKey,
      },
      "persisted pageshow did not restore the ambient score",
      8_000,
    );
    const persistedPageshow = await read();
    assertLifecycle(
      persistedPageshow,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "persisted-pageshow",
    );
    assertLevel(persistedPageshow, 0.8, "persisted-pageshow");
    assertActiveInterval(persistedPageshow, 1, "persisted-pageshow");
    assertAudioGraph(persistedPageshow, "persisted-pageshow");
    if (
      persistedPageshow.state !== "running" ||
      persistedPageshow.audio.resumeCalls !== persistedHiddenAfterWait.audio.resumeCalls + 1 ||
      persistedPageshow.audio.suspendCalls !== 2 ||
      persistedPageshow.audio.toneStarts <= persistedHiddenAfterWait.audio.toneStarts ||
      persistedPageshow.audio.lastToneStart <= persistedHiddenAfterWait.audio.lastToneStart ||
      persistedPageshow.audio.currentTime <= persistedHiddenAfterWait.audio.currentTime ||
      persistedPageshow.ticks <= persistedHiddenAfterWait.ticks ||
      persistedPageshow.timers.createCalls !== 3 ||
      persistedPageshow.timers.clearCalls !== 2
    ) {
      fail(
        `${label}: persisted pageshow evidence mismatch: ${JSON.stringify(summarize(persistedPageshow))}`,
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(true));
    await waitFor(
      () => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        return (
          lifecycle?.pageHidden === true &&
          lifecycle?.hidden === true &&
          lifecycle?.timerActive === false &&
          lifecycle?.contextState === "suspended"
        );
      },
      null,
      "hidden visibilitychange before persisted hide/show did not pause score",
    );
    const hiddenBeforePersistedRoundTrip = await read();
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await page.waitForTimeout(120);
    const pageshowWhileHidden = await read();
    assertLifecycle(
      pageshowWhileHidden,
      {
        pageHidden: true,
        pageHideSuspended: false,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "pageshow-while-document-hidden",
    );
    assertLevel(pageshowWhileHidden, 0.8, "pageshow-while-document-hidden");
    assertActiveInterval(pageshowWhileHidden, 0, "pageshow-while-document-hidden");
    assertAudioGraph(pageshowWhileHidden, "pageshow-while-document-hidden");
    if (
      pageshowWhileHidden.audio.state !== "suspended" ||
      pageshowWhileHidden.audio.resumeCalls !== hiddenBeforePersistedRoundTrip.audio.resumeCalls ||
      pageshowWhileHidden.audio.suspendCalls !== hiddenBeforePersistedRoundTrip.audio.suspendCalls ||
      pageshowWhileHidden.timers.createCalls !== hiddenBeforePersistedRoundTrip.timers.createCalls ||
      pageshowWhileHidden.timers.clearCalls !== hiddenBeforePersistedRoundTrip.timers.clearCalls ||
      pageshowWhileHidden.ticks !== hiddenBeforePersistedRoundTrip.ticks ||
      pageshowWhileHidden.audio.toneStarts !== hiddenBeforePersistedRoundTrip.audio.toneStarts
    ) {
      fail(
        `${label}: persisted pageshow resumed while document.hidden stayed true: ` +
          JSON.stringify({ before: summarize(hiddenBeforePersistedRoundTrip), after: summarize(pageshowWhileHidden) }),
      );
    }

    await page.evaluate(() => window.__sharedVisibilityProbe.setVisibility(false));
    await waitFor(
      baseline => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const audio = window.__sharedAudioProbe;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHidden === false &&
          lifecycle?.pageHideSuspended === false &&
          lifecycle?.hidden === false &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          audio?.contextCount === 1 &&
          audio?.audioMasters === 1 &&
          audio?.droneStarts === 3 &&
          audio?.resumeCalls > baseline.resumeCalls &&
          audio?.toneStarts > baseline.toneStarts &&
          timers.activeCount === 1 &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        resumeCalls: pageshowWhileHidden.audio.resumeCalls,
        toneStarts: pageshowWhileHidden.audio.toneStarts,
        ticks: pageshowWhileHidden.ticks,
      },
      "later visible visibilitychange did not resume after hidden pageshow",
      6_000,
    );
    const visibleAfterHiddenPageshow = await read();
    assertLifecycle(
      visibleAfterHiddenPageshow,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "visible-after-hidden-pageshow",
    );
    assertLevel(visibleAfterHiddenPageshow, 0.8, "visible-after-hidden-pageshow");
    assertActiveInterval(visibleAfterHiddenPageshow, 1, "visible-after-hidden-pageshow");
    assertAudioGraph(visibleAfterHiddenPageshow, "visible-after-hidden-pageshow");
    if (
      visibleAfterHiddenPageshow.audio.resumeCalls !== pageshowWhileHidden.audio.resumeCalls + 1 ||
      visibleAfterHiddenPageshow.audio.suspendCalls !== 3 ||
      visibleAfterHiddenPageshow.audio.toneStarts <= pageshowWhileHidden.audio.toneStarts ||
      visibleAfterHiddenPageshow.audio.lastToneStart <= pageshowWhileHidden.audio.lastToneStart ||
      visibleAfterHiddenPageshow.ticks <= pageshowWhileHidden.ticks ||
      visibleAfterHiddenPageshow.timers.createCalls !== 4 ||
      visibleAfterHiddenPageshow.timers.clearCalls !== 3 ||
      visibleAfterHiddenPageshow.lifecycle.started !== true
    ) {
      fail(
        `${label}: visible restore after hidden pageshow evidence mismatch: ` +
          JSON.stringify(summarize(visibleAfterHiddenPageshow)),
      );
    }

    await page.evaluate(() => {
      window.__moCreativeGameState.muted = false;
      window.__moCreativeGameState.music_level = 0.8;
    });
    await page.waitForTimeout(300);
    const beforeMute = await read();
    assertLevel(beforeMute, 0.8, "before-mute");
    await page.evaluate(() => {
      window.__moCreativeGameState.muted = true;
    });
    await waitFor(
      () => {
        const score = window.__moCreativeScore;
        const lifecycle = window.__moCreativeScoreLifecycle;
        return (
          score?.muted !== true &&
          score?.level === 0 &&
          score?.gain === 0 &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          lifecycle?.hidden === false
        );
      },
      null,
      "muting did not keep the score timer active while silencing level/gain",
      6_000,
    );
    const mutedStart = await read();
    assertLifecycle(
      mutedStart,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "muted-start",
    );
    assertLevel(mutedStart, 0, "muted-start");
    assertActiveInterval(mutedStart, 1, "muted-start");
    assertAudioGraph(mutedStart, "muted-start");
    if (
      mutedStart.audio.lastTargetValue > 0.001 ||
      mutedStart.audio.targetCalls < 2
    ) {
      fail(
        `${label}: muted score bus was not driven silent: ` +
          JSON.stringify({
            targetCalls: mutedStart.audio.targetCalls,
            lastTargetValue: mutedStart.audio.lastTargetValue,
          }),
      );
    }
    const mutedToneBaseline = {
      toneStarts: mutedStart.audio.toneStarts,
      oscillatorStarts: mutedStart.audio.oscillatorStarts,
      oscillatorNodes: mutedStart.audio.oscillatorNodes,
      bufferSourceStarts: mutedStart.audio.bufferSourceStarts,
      ticks: mutedStart.ticks,
      targetCalls: mutedStart.audio.targetCalls,
    };
    await page.waitForTimeout(320);
    const mutedAfterWait = await read();
    assertLifecycle(
      mutedAfterWait,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "muted-after-wait",
    );
    assertLevel(mutedAfterWait, 0, "muted-after-wait");
    assertActiveInterval(mutedAfterWait, 1, "muted-after-wait");
    assertAudioGraph(mutedAfterWait, "muted-after-wait");
    if (
      mutedAfterWait.audio.toneStarts !== mutedToneBaseline.toneStarts ||
      mutedAfterWait.audio.oscillatorStarts !== mutedToneBaseline.oscillatorStarts ||
      mutedAfterWait.audio.oscillatorNodes !== mutedToneBaseline.oscillatorNodes ||
      mutedAfterWait.audio.bufferSourceStarts !== mutedToneBaseline.bufferSourceStarts ||
      mutedAfterWait.audio.lastTargetValue > 0.001 ||
      mutedAfterWait.audio.targetCalls <= mutedToneBaseline.targetCalls ||
      mutedAfterWait.ticks <= mutedToneBaseline.ticks
    ) {
      fail(
        `${label}: muted score kept scheduling tone oscillators or stopped its timer: ` +
          JSON.stringify({
            before: mutedToneBaseline,
            after: summarize(mutedAfterWait),
          }),
      );
    }

    await page.evaluate(() => {
      window.__moCreativeGameState.muted = false;
      window.__moCreativeGameState.music_level = 0.8;
    });
    await waitFor(
      baseline => {
        const score = window.__moCreativeScore;
        const lifecycle = window.__moCreativeScoreLifecycle;
        const audio = window.__sharedAudioProbe;
        return (
          score?.level === 0.8 &&
          score?.gain === 0.8 &&
          lifecycle?.timerActive === true &&
          lifecycle?.contextState === "running" &&
          audio?.toneStarts > baseline.toneStarts &&
          audio?.lastToneStart > baseline.lastToneStart
        );
      },
      {
        toneStarts: mutedAfterWait.audio.toneStarts,
        lastToneStart: mutedAfterWait.audio.lastToneStart,
      },
      "unmuting did not restore level/gain and tone scheduling",
      6_000,
    );
    const unmutedRestore = await read();
    assertLifecycle(
      unmutedRestore,
      {
        pageHidden: false,
        pageHideSuspended: false,
        hidden: false,
        timerActive: true,
        contextState: "running",
        started: true,
      },
      "unmuted-restore",
    );
    assertLevel(unmutedRestore, 0.8, "unmuted-restore");
    assertActiveInterval(unmutedRestore, 1, "unmuted-restore");
    assertAudioGraph(unmutedRestore, "unmuted-restore");
    if (
      unmutedRestore.audio.toneStarts <= mutedAfterWait.audio.toneStarts ||
      unmutedRestore.timers.createCalls !== 4 ||
      unmutedRestore.timers.clearCalls !== 3
    ) {
      fail(
        `${label}: unmute restore evidence mismatch: ${JSON.stringify(summarize(unmutedRestore))}`,
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
    });
    await waitFor(
      () => {
        const lifecycle = window.__moCreativeScoreLifecycle;
        const timers = window.__sharedTimerProbe.snapshot();
        return (
          lifecycle?.pageHideSuspended === true &&
          lifecycle?.hidden === true &&
          lifecycle?.timerActive === false &&
          lifecycle?.contextState === "suspended" &&
          timers.activeCount === 0
        );
      },
      null,
      "non-persisted pagehide did not stop timer and suspend audio",
    );
    const finalPagehide = await read();
    assertLifecycle(
      finalPagehide,
      {
        pageHidden: false,
        pageHideSuspended: true,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "final-nonpersisted-pagehide",
    );
    assertLevel(finalPagehide, 0.8, "final-nonpersisted-pagehide");
    assertActiveInterval(finalPagehide, 0, "final-nonpersisted-pagehide");
    assertAudioGraph(finalPagehide, "final-nonpersisted-pagehide");
    if (
      finalPagehide.state !== "hidden" ||
      finalPagehide.audio.state !== "suspended" ||
      finalPagehide.audio.resumeCalls !== 4 ||
      finalPagehide.audio.suspendCalls !== 4 ||
      finalPagehide.audio.contexts !== 1 ||
      finalPagehide.audio.audioMasters !== 1 ||
      finalPagehide.audio.droneStarts !== 3 ||
      finalPagehide.timers.createCalls !== 4 ||
      finalPagehide.timers.clearCalls !== 4
    ) {
      fail(
        `${label}: final pagehide evidence mismatch: ${JSON.stringify(summarize(finalPagehide))}`,
      );
    }

    await page.evaluate(() => {
      window.__sharedVisibilityProbe.setVisibility(false);
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await page.waitForTimeout(120);
    const postPagehide = await read();
    assertLifecycle(
      postPagehide,
      {
        pageHidden: false,
        pageHideSuspended: true,
        hidden: true,
        timerActive: false,
        contextState: "suspended",
        started: true,
      },
      "post-nonpersisted-pagehide-synthetic",
    );
    if (
      postPagehide.audio.resumeCalls !== finalPagehide.audio.resumeCalls ||
      postPagehide.audio.suspendCalls !== finalPagehide.audio.suspendCalls ||
      postPagehide.audio.oscillatorStarts !== finalPagehide.audio.oscillatorStarts ||
      postPagehide.audio.toneStarts !== finalPagehide.audio.toneStarts ||
      postPagehide.timers.activeCount !== 0 ||
      postPagehide.timers.createCalls !== finalPagehide.timers.createCalls ||
      postPagehide.ticks !== finalPagehide.ticks ||
      postPagehide.state !== "hidden"
    ) {
      fail(
        `${label}: synthetic visibility/pageshow resumed audio after non-persisted pagehide: ` +
          JSON.stringify({ before: summarize(finalPagehide), after: summarize(postPagehide) }),
      );
    }

    assertNoErrors("final");
    restoration = await page.evaluate(() => {
      const visibility = window.__sharedVisibilityProbe.restore();
      const timers = window.__sharedTimerProbe.restore();
      const audio = window.__sharedAudioProbe.restore();
      return {
        visibility: {
          hidden: visibility.hidden,
          visibilityState: visibility.visibilityState,
          restored: visibility.restored,
        },
        timers: {
          activeCount: timers.activeCount,
          restored: timers.restored,
        },
        audio: {
          restored: audio.restored,
          closeCalls: audio.closeCalls,
          state: audio.state,
          contextStates: audio.contextStates,
        },
      };
    });
    if (
      restoration.visibility.hidden !== false ||
      restoration.visibility.visibilityState !== "visible" ||
      !restoration.visibility.restored ||
      restoration.timers.activeCount !== 0 ||
      !restoration.timers.restored ||
      !restoration.audio.restored ||
      restoration.audio.closeCalls !== 1
    ) {
      fail(
        `${label}: visibility/timer/audio mock restoration failed: ` +
          JSON.stringify(restoration),
      );
    }

    return {
      entry: entry.id,
      routeRequests,
      phases: {
        initial: summarize(initial),
        hiddenBeforeInput: summarize(hiddenBeforeInput),
        visibleBeforeInput: summarize(visibleBeforeInput),
        started: summarize(started),
        schedulingAdvanced: summarize(schedulingAdvanced),
        hiddenImmediate: summarize(hiddenImmediate),
        hiddenAfterWait: summarize(hiddenAfterWait),
        hiddenCue: summarize(hiddenCue),
        visibleRestore: summarize(visibleRestore),
        persistedHidden: summarize(persistedHidden),
        persistedHiddenAfterWait: summarize(persistedHiddenAfterWait),
        persistedPageshow: summarize(persistedPageshow),
        pageshowWhileHidden: summarize(pageshowWhileHidden),
        visibleAfterHiddenPageshow: summarize(visibleAfterHiddenPageshow),
        mutedStart: summarize(mutedStart),
        mutedAfterWait: summarize(mutedAfterWait),
        unmutedRestore: summarize(unmutedRestore),
        finalPagehide: summarize(finalPagehide),
        postPagehide: summarize(postPagehide),
      },
      totals: {
        contexts: finalPagehide.audio.contexts,
        audioMasters: finalPagehide.audio.audioMasters,
        droneStarts: finalPagehide.audio.droneStarts,
        resumeCalls: finalPagehide.audio.resumeCalls,
        suspendCalls: finalPagehide.audio.suspendCalls,
        timerCreateCalls: finalPagehide.timers.createCalls,
        timerClearCalls: finalPagehide.timers.clearCalls,
        activeIntervalsAtFinalPagehide: finalPagehide.timers.activeCount,
        oscillatorStarts: finalPagehide.audio.oscillatorStarts,
        toneStarts: finalPagehide.audio.toneStarts,
        oscillatorNodes: finalPagehide.audio.oscillatorNodes,
        gainNodes: finalPagehide.audio.gainNodes,
        filterNodes: finalPagehide.audio.filterNodes,
        bufferNodes: finalPagehide.audio.bufferNodes,
        bufferSourceStarts: finalPagehide.audio.bufferSourceStarts,
        runtimeTicks: finalPagehide.ticks,
        scoreLevel: finalPagehide.score.level,
        scoreGain: finalPagehide.score.gain,
      },
      hiddenCueSuppression: {
        resumeDelta: hiddenCue.audio.resumeCalls - beforeHiddenCue.audio.resumeCalls,
        suspendDelta: hiddenCue.audio.suspendCalls - beforeHiddenCue.audio.suspendCalls,
        oscillatorStartDelta:
          hiddenCue.audio.oscillatorStarts - beforeHiddenCue.audio.oscillatorStarts,
        toneStartDelta: hiddenCue.audio.toneStarts - beforeHiddenCue.audio.toneStarts,
      },
      muteEvidence: {
        toneStartDelta: mutedAfterWait.audio.toneStarts - mutedStart.audio.toneStarts,
        oscillatorStartDelta:
          mutedAfterWait.audio.oscillatorStarts - mutedStart.audio.oscillatorStarts,
        busTarget: mutedAfterWait.audio.lastTargetValue,
        timerActive: mutedAfterWait.lifecycle.timerActive,
        activeIntervals: mutedAfterWait.timers.activeCount,
      },
      restoration,
      pageErrors: pageErrors.length,
      consoleErrors: consoleErrors.length,
    };
  } finally {
    await page
      .evaluate(() => {
        window.__sharedVisibilityProbe?.restore?.();
        window.__sharedTimerProbe?.restore?.();
        window.__sharedAudioProbe?.restore?.();
      })
      .catch(() => {});
    await page.unroute(urlPattern).catch(() => {});
    await page.close();
  }
}

async function inspectSharedHostAbi(context, origin, entry) {
  const label = `${entry.title} shared host ABI`;
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(installFakeSharedAudioContext);
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForFunction(
      stateKey =>
        window[stateKey] === "running" &&
        typeof window.__moCreativeRuntime?.imports?.play_sound === "function" &&
        typeof window.__moCreativeRuntime?.imports?.storage_get === "function" &&
        typeof window.__moCreativeRuntime?.imports?.storage_set === "function",
      entry.stateKey,
      { timeout: 30_000 },
    );
    const initialState = await page.evaluate(() => ({
      audio: window.__sharedAudioProbe.snapshot(),
      hasRuntime: Boolean(window.__moCreativeRuntime),
    }));
    if (
      initialState.audio.contexts !== 0 ||
      initialState.audio.state !== "none" ||
      !initialState.hasRuntime
    ) {
      fail(
        `${label}: fresh page unexpectedly created audio or missed runtime: ` +
          JSON.stringify(initialState),
      );
    }

    const firstCue = await page.evaluate(() => {
      window.__moCreativeRuntime.imports.play_sound(2);
      return window.__sharedAudioProbe.snapshot();
    });
    if (
      firstCue.contexts !== 1 ||
      firstCue.audioMasters !== 1 ||
      firstCue.state !== "running" ||
      firstCue.resumeCalls !== 1 ||
      firstCue.suspendCalls !== 0 ||
      firstCue.toneStarts !== 3 ||
      firstCue.oscillatorStarts !== 3 ||
      firstCue.oscillatorNodes !== 3 ||
      firstCue.gainNodes !== 4 ||
      firstCue.bufferSourceStarts !== 0 ||
      firstCue.bufferNodes !== 0 ||
      firstCue.filterNodes !== 0
    ) {
      fail(
        `${label}: kind-2 cue did not schedule three tones on one audio graph: ` +
          JSON.stringify(firstCue),
      );
    }
    if (firstCue.lastToneStart === null || !Number.isFinite(firstCue.lastToneStart)) {
      fail(`${label}: kind-2 cue did not record tone start times`);
    }

    const suspendedCue = await page.evaluate(() => {
      const probe = window.__sharedAudioProbe;
      const beforeResumeCalls = probe.resumeCalls;
      const stateAfterSuspend = probe.suspendActiveContext();
      window.__moCreativeRuntime.imports.play_sound(2);
      return {
        beforeResumeCalls,
        stateAfterSuspend,
        audio: probe.snapshot(),
      };
    });
    if (
      suspendedCue.stateAfterSuspend !== "suspended" ||
      suspendedCue.audio.state !== "running" ||
      suspendedCue.audio.resumeCalls !== suspendedCue.beforeResumeCalls + 1 ||
      suspendedCue.audio.suspendCalls !== 1 ||
      suspendedCue.audio.contexts !== 1 ||
      suspendedCue.audio.audioMasters !== 1 ||
      suspendedCue.audio.toneStarts !== 6 ||
      suspendedCue.audio.oscillatorStarts !== 6
    ) {
      fail(
        `${label}: visible cue did not resume a suspended AudioContext: ` +
          JSON.stringify(suspendedCue),
      );
    }

    const skillCue = await page.evaluate(() => {
      const before = window.__sharedAudioProbe.snapshot();
      window.__moCreativeRuntime.imports.play_sound(11);
      const after = window.__sharedAudioProbe.snapshot();
      return { before, after };
    });
    if (
      skillCue.after.toneStarts !== skillCue.before.toneStarts + 3 ||
      skillCue.after.oscillatorStarts !==
        skillCue.before.oscillatorStarts + 3 ||
      skillCue.after.oscillatorNodes !==
        skillCue.before.oscillatorNodes + 3
    ) {
      fail(
        `${label}: kind-11 cue did not schedule three tones: ` +
          JSON.stringify(skillCue),
      );
    }

    const storageKey = 918273645;
    const missingKey = storageKey + 1;
    const storageFallback = 271828;
    const namespacedKey = `moCreative:${entry.stateKey}:${storageKey}`;
    const missingNamespacedKey = `moCreative:${entry.stateKey}:${missingKey}`;
    const storage = await page.evaluate(
      args => {
        const imports = window.__moCreativeRuntime.imports;
        const storagePrototype = Storage.prototype;
        const originalDescriptors = {
          getItem: Object.getOwnPropertyDescriptor(storagePrototype, "getItem"),
          setItem: Object.getOwnPropertyDescriptor(storagePrototype, "setItem"),
        };
        window.__sharedHostAbiStorageDescriptors = originalDescriptors;
        const setReturnValue = imports.storage_set(args.storageKey, 42);
        const storedRaw = window.localStorage.getItem(args.namespacedKey);
        const readBack = imports.storage_get(args.storageKey, args.fallback);
        const missing = imports.storage_get(args.missingKey, args.fallback);
        const missingRaw = window.localStorage.getItem(args.missingNamespacedKey);
        window.localStorage.setItem(args.namespacedKey, "NaN");
        const nanFallback = imports.storage_get(args.storageKey, args.fallback);
        window.localStorage.setItem(args.namespacedKey, "Infinity");
        const infinityFallback = imports.storage_get(args.storageKey, args.fallback);
        window.localStorage.setItem(args.namespacedKey, "42");
        const rawBeforeBlock = window.localStorage.getItem(args.namespacedKey);
        const patchDescriptor = (name, descriptor) => {
          if (!descriptor || !("value" in descriptor)) {
            throw new Error(`missing Storage.prototype.${name} data descriptor`);
          }
          Object.defineProperty(storagePrototype, name, {
            ...descriptor,
            value: function() {
              throw new Error(`blocked Storage.prototype.${name}`);
            },
          });
        };
        const restoreDescriptors = () => {
          for (const name of ["getItem", "setItem"]) {
            const descriptor = originalDescriptors[name];
            if (descriptor) {
              Object.defineProperty(storagePrototype, name, descriptor);
            } else {
              delete storagePrototype[name];
            }
          }
        };
        let blockedReadFallback = null;
        let blockedMissingFallback = null;
        let blockedWriteThrew = false;
        let blockedSetThrew = false;
        try {
          patchDescriptor("getItem", originalDescriptors.getItem);
          patchDescriptor("setItem", originalDescriptors.setItem);
          try {
            imports.storage_set(args.storageKey, 99);
          } catch {
            blockedWriteThrew = true;
          }
          try {
            imports.storage_set(args.missingKey, 99);
          } catch {
            blockedSetThrew = true;
          }
          blockedReadFallback = imports.storage_get(args.storageKey, args.fallback);
          blockedMissingFallback = imports.storage_get(args.missingKey, args.fallback);
        } finally {
          restoreDescriptors();
        }
        const restoredGetItem = Object.getOwnPropertyDescriptor(
          storagePrototype,
          "getItem",
        );
        const restoredSetItem = Object.getOwnPropertyDescriptor(
          storagePrototype,
          "setItem",
        );
        const restoredDescriptorsMatch =
          restoredGetItem?.value === originalDescriptors.getItem?.value &&
          restoredSetItem?.value === originalDescriptors.setItem?.value;
        const restoredRaw = window.localStorage.getItem(args.namespacedKey);
        const restoredRead = imports.storage_get(args.storageKey, 0);
        const restoredGetWorks = typeof window.localStorage.getItem === "function";
        return {
          setReturnValue: setReturnValue === undefined ? "undefined" : typeof setReturnValue,
          storedRaw,
          readBack,
          missing,
          missingRaw,
          nanFallback,
          infinityFallback,
          rawBeforeBlock,
          blockedReadFallback,
          blockedMissingFallback,
          blockedWriteThrew,
          blockedSetThrew,
          restoredDescriptorsMatch,
          restoredRaw,
          restoredRead,
          restoredGetWorks,
        };
      },
      {
        storageKey,
        missingKey,
        fallback: storageFallback,
        namespacedKey,
        missingNamespacedKey,
      },
    );
    if (
      storage.setReturnValue !== "undefined" ||
      storage.storedRaw !== "42" ||
      storage.readBack !== 42 ||
      storage.missing !== storageFallback ||
      storage.missingRaw !== null ||
      storage.nanFallback !== storageFallback ||
      storage.infinityFallback !== storageFallback ||
      storage.rawBeforeBlock !== "42" ||
      storage.blockedReadFallback !== storageFallback ||
      storage.blockedMissingFallback !== storageFallback ||
      storage.blockedWriteThrew ||
      storage.blockedSetThrew ||
      !storage.restoredDescriptorsMatch ||
      storage.restoredRaw !== "42" ||
      storage.restoredRead !== 42 ||
      !storage.restoredGetWorks
    ) {
      fail(`${label}: storage ABI evidence mismatch: ${JSON.stringify(storage)}`);
    }
    await page.evaluate(
      args => {
        window.localStorage.removeItem(args.namespacedKey);
        window.localStorage.removeItem(args.missingNamespacedKey);
      },
      { namespacedKey, missingNamespacedKey },
    );

    if (pageErrors.length > 0) {
      fail(`${label}: uncaught page error: ${pageErrors.join("; ")}`);
    }
    if (consoleErrors.length > 0) {
      fail(`${label}: console error: ${consoleErrors.join("; ")}`);
    }
    return {
      entry: entry.id,
      cue: {
        kind: 2,
        tonesPerCue: 3,
        totalTonesAfterSuspendedResume: suspendedCue.audio.toneStarts,
        contexts: suspendedCue.audio.contexts,
        audioMasters: suspendedCue.audio.audioMasters,
        resumeCalls: suspendedCue.audio.resumeCalls,
        suspendCalls: suspendedCue.audio.suspendCalls,
        oscillatorNodes: suspendedCue.audio.oscillatorNodes,
        gainNodes: suspendedCue.audio.gainNodes,
        contextState: suspendedCue.audio.state,
        initialContextState: initialState.audio.state,
        firstCueToneStarts: firstCue.toneStarts,
        firstCueState: firstCue.state,
        suspendedResumeVerified: true,
      },
      storage: {
        key: storageKey,
        value: 42,
        namespacedKey,
        fallback: storageFallback,
        storedRaw: storage.storedRaw,
        readBack: storage.readBack,
        missingFallback: storage.missing,
        missingRaw: storage.missingRaw,
        nanFallback: storage.nanFallback,
        infinityFallback: storage.infinityFallback,
        blockedReadFallback: storage.blockedReadFallback,
        blockedMissingFallback: storage.blockedMissingFallback,
        blockedWriteThrew: storage.blockedWriteThrew,
        blockedSetThrew: storage.blockedSetThrew,
        restoredDescriptorsMatch: storage.restoredDescriptorsMatch,
        restoredRaw: storage.restoredRaw,
        restoredRead: storage.restoredRead,
      },
      pageErrors: pageErrors.length,
      consoleErrors: consoleErrors.length,
    };
  } finally {
    await page
      .evaluate(() => {
        const descriptors = window.__sharedHostAbiStorageDescriptors;
        const storagePrototype = Storage.prototype;
        if (descriptors) {
          for (const name of ["getItem", "setItem"]) {
            const descriptor = descriptors[name];
            if (descriptor) {
              Object.defineProperty(storagePrototype, name, descriptor);
            } else {
              delete storagePrototype[name];
            }
          }
        }
        window.__sharedAudioProbe?.restore?.();
      })
      .catch(() => {});
    await page.close();
  }
}

async function inspectSharedPageTools(context, origin, entry) {
  const label = `${entry.title} shared page tools`;
  const gameStateKey = "__moCreativeGameState";
  const urlPattern = entryRoutePattern(entry);
  const originalHtml = readFileSync(join(siteDir, entry.path), "utf8");
  const mutatedHtml = mutatePageToolsHtml(originalHtml);
  let routeRequests = 0;
  const pageErrors = [];
  const consoleErrors = [];
  const pages = new Map();

  const waitFor = async (page, predicate, argument, message, timeout = 8_000) => {
    try {
      await page.waitForFunction(predicate, argument, { timeout });
    } catch (error) {
      fail(
        `${label}: ${message}; waitError=${error.message}; ` +
          `pageErrors=${pageErrors.join("; ") || "none"}; ` +
          `consoleErrors=${consoleErrors.join("; ") || "none"}`,
      );
    }
  };

  const readPageTools = page =>
    page.evaluate(
      ({ stateKey, gameStateKey }) => {
      const probe = window.__sharedPageToolsProbe.snapshot();
      const deck = window.__moCreativeCommandDeck;
      const toggle = document.querySelector("[data-fullscreen-toggle]");
      const buttons = [
        ...document.querySelectorAll(
          "[data-command-deck] button[data-command]",
        ),
      ].map(button => ({
        command: Number(button.dataset.command),
        screens: button.dataset.screens ?? "",
        text: button.textContent.trim(),
        hidden: button.hidden,
        disabled: button.disabled,
      }));
      return {
        runtimeState: window[stateKey],
        gameStateScreen: window[gameStateKey]?.screen ?? null,
        deck: deck
          ? {
              commands: deck.commands,
              last: deck.last,
              visible: [...deck.visible],
            }
          : null,
        buttons,
        acceptedCommands: probe.acceptedCommands,
        enterScreenTransitions: probe.enterScreenTransitions,
        nativeExportCalls: probe.nativeExportCalls,
        nativeExports: probe.nativeExports,
        nativeExportCount: probe.nativeExportCount,
        proxiedExports: probe.proxiedExports,
        fullscreen: probe.fullscreen,
        fullscreenEnabled: document.fullscreenEnabled,
        hasRequestFullscreen:
          typeof document.documentElement.requestFullscreen === "function",
        fullscreenElementIsDocumentElement:
          document.fullscreenElement === document.documentElement,
        toggle: toggle
          ? {
              hidden: toggle.hidden,
              text: toggle.textContent.trim(),
              ariaPressed: toggle.getAttribute("aria-pressed"),
            }
          : null,
        activeElement: document.activeElement?.id ?? "",
      };
      },
      { stateKey: entry.stateKey, gameStateKey },
    );

  const openFreshPage = async mode => {
    const page = await context.newPage();
    pages.set(mode, page);
    page.on("pageerror", error =>
      pageErrors.push(`[${mode}] ${error.message}`),
    );
    page.on("console", message => {
      if (message.type() === "error") {
        consoleErrors.push(`[${mode}] ${message.text()}`);
      }
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(installPageToolsProbe, {
      fullscreenSupported: mode === "supported",
      gameStateKey,
      initialScreen: "title",
      enterScreen: "planning",
    });
    await page.route(urlPattern, route => {
      routeRequests += 1;
      return route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: mutatedHtml,
      });
    });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: ${mode} page expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await waitFor(
      page,
      ({ stateKey, gameStateKey }) =>
        window[stateKey] === "running" &&
        Boolean(window.__moCreativeRuntime?.exports) &&
        window.__sharedPageToolsProbe?.snapshot?.().proxiedExports === true &&
        window[gameStateKey]?.screen === "title" &&
        Boolean(window.__moCreativeCommandDeck) &&
        (window.__moCreativeRuntimeTickCount ?? 0) > 0,
      { stateKey: entry.stateKey, gameStateKey },
      `${mode} page did not reach running title state with command deck`,
      30_000,
    );
    return page;
  };

  const assertNoErrors = where => {
    if (pageErrors.length > 0) {
      fail(`${label}: ${where} uncaught page error: ${pageErrors.join("; ")}`);
    }
    if (consoleErrors.length > 0) {
      fail(`${label}: ${where} console error: ${consoleErrors.join("; ")}`);
    }
  };

  const buttonByCommand = (buttons, command) =>
    buttons.find(button => button.command === command) ?? null;
  const requireButton = (buttons, command) => {
    const button = buttonByCommand(buttons, command);
    if (!button) {
      fail(`${label}: command button ${command} is missing`);
    }
    return button;
  };

  let restoration = {};
  try {
    const supportedPage = await openFreshPage("supported");
    const initial = await readPageTools(supportedPage);
    if (
      initial.runtimeState !== "running" ||
      initial.gameStateScreen !== "title" ||
      !initial.deck ||
      initial.deck.commands !== 0 ||
      initial.deck.last !== -1 ||
      JSON.stringify(initial.deck.visible) !==
        JSON.stringify(["开始试炼", "始终", "禁用"])
    ) {
      fail(
        `${label}: initial title deck state mismatch: ${JSON.stringify(initial)}`,
      );
    }
    const titleButton = requireButton(initial.buttons, 7);
    const planningButton = requireButton(initial.buttons, 8);
    const alwaysButton = requireButton(initial.buttons, 9);
    const disabledButton = requireButton(initial.buttons, 10);
    if (
      initial.buttons.length !== 4 ||
      titleButton.hidden ||
      !planningButton.hidden ||
      alwaysButton.hidden ||
      disabledButton.hidden ||
      !disabledButton.disabled ||
      titleButton.disabled ||
      planningButton.disabled ||
      alwaysButton.disabled
    ) {
      fail(
        `${label}: initial deck button visibility/disabled state mismatch: ` +
          JSON.stringify(initial.buttons),
      );
    }
    if (initial.acceptedCommands.length !== 0) {
      fail(
        `${label}: initial accepted commands are not empty: ` +
          JSON.stringify(initial.acceptedCommands),
      );
    }
    const expectedNativeExports = [
      "_start",
      "runtime_tick",
      "runtime_key",
      "runtime_pointer_down",
      "runtime_pointer_move",
      "runtime_pointer_up",
      "runtime_pointer_cancel",
      "runtime_blur",
      "memory",
    ];
    const missingNativeExports = expectedNativeExports.filter(
      name => !initial.nativeExports.includes(name),
    );
    const sortedNativeExports = [...initial.nativeExports].sort();
    const sortedExpectedNativeExports = [...expectedNativeExports].sort();
    if (
      !initial.proxiedExports ||
      initial.nativeExportCount !== initial.nativeExports.length ||
      missingNativeExports.length > 0 ||
      JSON.stringify(sortedNativeExports) !==
        JSON.stringify(sortedExpectedNativeExports) ||
      !initial.nativeExportCalls.includes("_start") ||
      !initial.nativeExportCalls.includes("runtime_tick")
    ) {
      fail(
        `${label}: WebAssembly export wrapper did not proxy native exports: ` +
          JSON.stringify({
            proxiedExports: initial.proxiedExports,
            nativeExports: initial.nativeExports,
            missingNativeExports,
            nativeExportCalls: initial.nativeExportCalls,
          }),
      );
    }
    if (
      !initial.fullscreenEnabled ||
      !initial.hasRequestFullscreen ||
      initial.fullscreen.active ||
      initial.fullscreen.requestCalls !== 0 ||
      initial.fullscreen.exitCalls !== 0 ||
      initial.fullscreen.fullscreenChanges !== 0 ||
      initial.fullscreenElementIsDocumentElement ||
      !initial.toggle ||
      initial.toggle.hidden ||
      initial.toggle.text !== "全屏" ||
      initial.toggle.ariaPressed !== "false"
    ) {
      fail(
        `${label}: initial fullscreen toggle state mismatch: ${JSON.stringify(initial)}`,
      );
    }

    const suppressed = await supportedPage.evaluate(() => {
      const deck = document.querySelector("[data-command-deck]");
      const hiddenButton = deck.querySelector('button[data-command="8"]');
      const disabledButton = deck.querySelector('button[data-command="10"]');
      hiddenButton.click();
      disabledButton.click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const state = window.__moCreativeCommandDeck;
      return {
        hiddenButtonHidden: hiddenButton.hidden,
        disabledButtonDisabled: disabledButton.disabled,
        acceptedCommands: probe.acceptedCommands,
        commands: state.commands,
        last: state.last,
      };
    });
    if (
      !suppressed.hiddenButtonHidden ||
      !suppressed.disabledButtonDisabled ||
      suppressed.acceptedCommands.length !== 0 ||
      suppressed.commands !== 0 ||
      suppressed.last !== -1
    ) {
      fail(
        `${label}: hidden/disabled command buttons were not suppressed: ` +
          JSON.stringify(suppressed),
      );
    }

    const afterTitleClick = await supportedPage.evaluate(() => {
      document
        .querySelector('[data-command-deck] button[data-command="7"]')
        .click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const state = window.__moCreativeCommandDeck;
      return {
        acceptedCommands: probe.acceptedCommands,
        commands: state.commands,
        last: state.last,
        visible: [...state.visible],
      };
    });
    if (
      JSON.stringify(afterTitleClick.acceptedCommands) !== JSON.stringify([7]) ||
      afterTitleClick.commands !== 1 ||
      afterTitleClick.last !== 7
    ) {
      fail(
        `${label}: title command did not invoke runtime_command(7): ` +
          JSON.stringify(afterTitleClick),
      );
    }

    const afterAlwaysClick = await supportedPage.evaluate(() => {
      document
        .querySelector('[data-command-deck] button[data-command="9"]')
        .click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const state = window.__moCreativeCommandDeck;
      return {
        acceptedCommands: probe.acceptedCommands,
        commands: state.commands,
        last: state.last,
        visible: [...state.visible],
      };
    });
    if (
      JSON.stringify(afterAlwaysClick.acceptedCommands) !==
        JSON.stringify([7, 9]) ||
      afterAlwaysClick.commands !== 2 ||
      afterAlwaysClick.last !== 9
    ) {
      fail(
        `${label}: always-visible command did not invoke runtime_command(9): ` +
          JSON.stringify(afterAlwaysClick),
      );
    }

    const focused = await supportedPage.evaluate(() => {
      const canvas = document.querySelector("#game");
      canvas.focus();
      return {
        focused: document.activeElement === canvas,
        screen: window.__moCreativeGameState?.screen ?? null,
      };
    });
    if (!focused.focused || focused.screen !== "title") {
      fail(
        `${label}: canvas could not receive focus before Enter: ` +
          JSON.stringify(focused),
      );
    }
    await supportedPage.keyboard.press("Enter");
    await waitFor(
      supportedPage,
      () => {
        const titleButton = document.querySelector(
          '[data-command-deck] button[data-command="7"]',
        );
        const planningButton = document.querySelector(
          '[data-command-deck] button[data-command="8"]',
        );
        return (
          window.__moCreativeGameState?.screen === "planning" &&
          titleButton?.hidden === true &&
          planningButton?.hidden === false &&
          window.__moCreativeCommandDeck?.visible.includes("迎战")
        );
      },
      null,
      "Enter did not publish planning screen and sync the command deck",
      8_000,
    );
    const planning = await readPageTools(supportedPage);
    if (
      planning.runtimeState !== "running" ||
      planning.gameStateScreen !== "planning" ||
      !planning.deck ||
      planning.deck.commands !== 2 ||
      planning.deck.last !== 9 ||
      JSON.stringify(planning.deck.visible) !==
        JSON.stringify(["迎战", "始终", "禁用"]) ||
      JSON.stringify(planning.acceptedCommands) !== JSON.stringify([7, 9]) ||
      planning.enterScreenTransitions !== 1 ||
      !planning.nativeExportCalls.includes("runtime_key")
    ) {
      fail(
        `${label}: planning deck state did not follow published screen: ` +
          JSON.stringify(planning),
      );
    }
    const planningButtonAfterEnter = requireButton(planning.buttons, 8);
    const titleButtonAfterEnter = requireButton(planning.buttons, 7);
    if (
      planningButtonAfterEnter.hidden ||
      !titleButtonAfterEnter.hidden
    ) {
      fail(
        `${label}: planning entry did not toggle title/planning button visibility: ` +
          JSON.stringify(planning.buttons),
      );
    }

    const afterPlanningClick = await supportedPage.evaluate(() => {
      document
        .querySelector('[data-command-deck] button[data-command="8"]')
        .click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const state = window.__moCreativeCommandDeck;
      return {
        acceptedCommands: probe.acceptedCommands,
        commands: state.commands,
        last: state.last,
      };
    });
    if (
      JSON.stringify(afterPlanningClick.acceptedCommands) !==
        JSON.stringify([7, 9, 8]) ||
      afterPlanningClick.commands !== 3 ||
      afterPlanningClick.last !== 8
    ) {
      fail(
        `${label}: planning command did not invoke runtime_command(8): ` +
          JSON.stringify(afterPlanningClick),
      );
    }

    const afterEnterFullscreen = await supportedPage.evaluate(() => {
      document.querySelector("[data-fullscreen-toggle]").click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const toggle = document.querySelector("[data-fullscreen-toggle]");
      return {
        fullscreen: probe.fullscreen,
        fullscreenEnabled: document.fullscreenEnabled,
        fullscreenElementIsDocumentElement:
          document.fullscreenElement === document.documentElement,
        toggle: {
          hidden: toggle.hidden,
          text: toggle.textContent.trim(),
          ariaPressed: toggle.getAttribute("aria-pressed"),
        },
      };
    });
    if (
      !afterEnterFullscreen.fullscreen.active ||
      afterEnterFullscreen.fullscreen.requestCalls !== 1 ||
      afterEnterFullscreen.fullscreen.exitCalls !== 0 ||
      afterEnterFullscreen.fullscreen.fullscreenChanges !== 1 ||
      !afterEnterFullscreen.fullscreenElementIsDocumentElement ||
      afterEnterFullscreen.toggle.hidden ||
      afterEnterFullscreen.toggle.text !== "退出全屏" ||
      afterEnterFullscreen.toggle.ariaPressed !== "true"
    ) {
      fail(
        `${label}: fullscreen enter did not update toggle state: ` +
          JSON.stringify(afterEnterFullscreen),
      );
    }

    const afterExitFullscreen = await supportedPage.evaluate(() => {
      document.querySelector("[data-fullscreen-toggle]").click();
      const probe = window.__sharedPageToolsProbe.snapshot();
      const toggle = document.querySelector("[data-fullscreen-toggle]");
      return {
        fullscreen: probe.fullscreen,
        fullscreenElementIsDocumentElement:
          document.fullscreenElement === document.documentElement,
        toggle: {
          hidden: toggle.hidden,
          text: toggle.textContent.trim(),
          ariaPressed: toggle.getAttribute("aria-pressed"),
        },
      };
    });
    if (
      afterExitFullscreen.fullscreen.active ||
      afterExitFullscreen.fullscreen.requestCalls !== 1 ||
      afterExitFullscreen.fullscreen.exitCalls !== 1 ||
      afterExitFullscreen.fullscreen.fullscreenChanges !== 2 ||
      afterExitFullscreen.fullscreenElementIsDocumentElement ||
      afterExitFullscreen.toggle.hidden ||
      afterExitFullscreen.toggle.text !== "全屏" ||
      afterExitFullscreen.toggle.ariaPressed !== "false"
    ) {
      fail(
        `${label}: fullscreen exit did not restore toggle state: ` +
          JSON.stringify(afterExitFullscreen),
      );
    }

    const unsupportedPage = await openFreshPage("unsupported");
    const unsupported = await unsupportedPage.evaluate(
      ({ stateKey, gameStateKey }) => {
        const probe = window.__sharedPageToolsProbe.snapshot();
        const toggle = document.querySelector("[data-fullscreen-toggle]");
        return {
          runtimeState: window[stateKey],
          gameStateScreen: window[gameStateKey]?.screen ?? null,
          fullscreenEnabled: document.fullscreenEnabled,
          hasRequestFullscreen:
            typeof document.documentElement.requestFullscreen === "function",
          fullscreen: probe.fullscreen,
          deckCommands: window.__moCreativeCommandDeck?.commands ?? -1,
          toggle: {
            hidden: toggle.hidden,
            text: toggle.textContent.trim(),
            ariaPressed: toggle.getAttribute("aria-pressed"),
          },
        };
      },
      { stateKey: entry.stateKey, gameStateKey },
    );
    if (
      unsupported.runtimeState !== "running" ||
      unsupported.gameStateScreen !== "title" ||
      unsupported.fullscreenEnabled ||
      unsupported.hasRequestFullscreen ||
      unsupported.fullscreen.requestCalls !== 0 ||
      !unsupported.toggle.hidden ||
      unsupported.toggle.text !== "全屏"
    ) {
      fail(
        `${label}: unsupported Fullscreen did not hide the toggle cleanly: ` +
          JSON.stringify(unsupported),
      );
    }

    for (const mode of ["supported", "unsupported"]) {
      const page = pages.get(mode);
      restoration[mode] = await page.evaluate(() =>
        window.__sharedPageToolsProbe.restore(),
      );
      if (
        !restoration[mode].webAssemblyRestored ||
        !restoration[mode].webAssemblyNativeRestored ||
        !restoration[mode].fullscreenRestored ||
        !restoration[mode].inheritedRequestFullscreenRestored ||
        !restoration[mode].gameStateRestored
      ) {
        fail(
          `${label}: ${mode} descriptor restoration failed: ` +
            JSON.stringify(restoration[mode]),
        );
      }
    }
    assertNoErrors("final");

    return {
      entry: entry.id,
      routeRequests,
      supported: {
        initial: {
          screen: initial.gameStateScreen,
          deck: initial.deck,
          buttons: initial.buttons,
          toggle: initial.toggle,
          fullscreenEnabled: initial.fullscreenEnabled,
          hasRequestFullscreen: initial.hasRequestFullscreen,
          nativeExportCount: initial.nativeExportCount,
        },
        suppressed,
        titleCommand: afterTitleClick,
        alwaysCommand: afterAlwaysClick,
        enterPlanning: {
          focusedEntry: focused,
          screen: planning.gameStateScreen,
          deck: planning.deck,
          buttons: planning.buttons,
          activeElement: planning.activeElement,
        },
        planningCommand: afterPlanningClick,
        fullscreen: {
          enter: afterEnterFullscreen,
          exit: afterExitFullscreen,
        },
      },
      unsupported: {
        runtimeState: unsupported.runtimeState,
        screen: unsupported.gameStateScreen,
        fullscreenEnabled: unsupported.fullscreenEnabled,
        hasRequestFullscreen: unsupported.hasRequestFullscreen,
        fullscreen: unsupported.fullscreen,
        deckCommands: unsupported.deckCommands,
        toggle: unsupported.toggle,
      },
      totals: {
        routeRequests,
        runtimeCommandCalls: afterPlanningClick.acceptedCommands.length,
        acceptedCommands: afterPlanningClick.acceptedCommands,
        deckCommands: afterPlanningClick.commands,
        lastCommand: afterPlanningClick.last,
        suppressedHiddenDisabledClicks: 2,
        fullscreenRequestCalls:
          afterExitFullscreen.fullscreen.requestCalls,
        fullscreenExitCalls: afterExitFullscreen.fullscreen.exitCalls,
        fullscreenChangeEvents:
          afterExitFullscreen.fullscreen.fullscreenChanges,
        proxiedNativeExports: initial.nativeExportCount,
      },
      restoration,
      pageErrors: pageErrors.length,
      consoleErrors: consoleErrors.length,
    };
  } finally {
    for (const page of pages.values()) {
      await page
        .evaluate(() => window.__sharedPageToolsProbe?.restore?.())
        .catch(() => {});
      await page.unroute(urlPattern).catch(() => {});
      await page.close();
    }
  }
}

async function inspectFramePlayer(page, label) {
  const ui = await page.evaluate(() => {
    const sourceLabel = document.querySelector("#frame-source-label");
    const playToggle = document.querySelector("#play-toggle");
    const exportStatus = document.querySelector("#export-status");
    const pngButton = document.querySelector("#export-png");
    const webmButton = document.querySelector("#export-webm");
    return {
      sourceLabel: sourceLabel?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      playText: playToggle?.textContent?.trim() ?? "",
      playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
      exportStatus: exportStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      pngDisabled: Boolean(pngButton?.disabled),
      webmDisabled: Boolean(webmButton?.disabled),
      support: window.__framePlayerExportSupport ?? null,
      frameCount: window.__framePlayerFrameCount ?? 0,
      perf: window.__framePlayerPerfStats
        ? { ...window.__framePlayerPerfStats }
        : null,
    };
  });
  if (!ui.sourceLabel.toLowerCase().includes("host-supplied frames, no built-in decoder")) {
    fail(`${label}: host-frame label is missing`);
  }
  if (!ui.playText || !["播放", "暂停"].includes(ui.playText)) {
    fail(`${label}: play/pause control is missing or has unexpected text`);
  }
  if (!ui.support || typeof ui.support.png !== "boolean" || typeof ui.support.webm !== "boolean") {
    fail(`${label}: export capability detection was not published`);
  }
  if (!ui.exportStatus.includes("PNG")) {
    fail(`${label}: export status does not report PNG capability`);
  }
  if (ui.pngDisabled === ui.support.png) {
    fail(`${label}: PNG button state does not match capability detection`);
  }
  if (ui.webmDisabled === ui.support.webm) {
    fail(`${label}: WebM button state does not match capability detection`);
  }
  if (!ui.support.webm && !ui.support.reason) {
    fail(`${label}: WebM unsupported state has no explicit reason`);
  }
  if (ui.frameCount < 1) {
    fail(`${label}: no host frame reached MoonBit`);
  }
  if (!ui.perf || ui.perf.samples < 1) {
    fail(`${label}: host frame timing samples are missing`);
  }
  if (ui.perf.averageTotalMs >= 25) {
    fail(
      `${label}: host frame generation/upload averaged ` +
        `${ui.perf.averageTotalMs.toFixed(2)}ms, above the 25ms budget`,
    );
  }
  const before = ui.playPressed;
  await page.locator("#play-toggle").click();
  await page.waitForTimeout(150);
  const after = await page.locator("#play-toggle").getAttribute("aria-pressed");
  if (after === before) {
    fail(`${label}: play/pause control did not toggle`);
  }
  await page.locator("#play-toggle").click();
  await page.waitForTimeout(80);
  const beforeResize = await page.evaluate(() => ({
    frameCount: window.__framePlayerFrameCount ?? 0,
  }));
  await page.locator("#frame-size").selectOption("320x180");
  await page.waitForTimeout(500);
  const resize = await page.evaluate(() => ({
    frameCount: window.__framePlayerFrameCount ?? 0,
    size: document.querySelector("#frame-size")?.value ?? "",
    perf: window.__framePlayerPerfStats
      ? { ...window.__framePlayerPerfStats }
      : null,
  }));
  if (resize.size !== "320x180") {
    fail(`${label}: frame size control did not switch to 320x180`);
  }
  if (resize.frameCount <= beforeResize.frameCount) {
    fail(
      `${label}: resized host frames stopped reaching MoonBit ` +
        `(${beforeResize.frameCount} -> ${resize.frameCount})`,
    );
  }
  if (!resize.perf || resize.perf.averageTotalMs >= 25) {
    fail(
      `${label}: resized host frame timing is above the 25ms budget: ` +
        JSON.stringify(resize.perf),
    );
  }
  const patterns = {
    gradient: await measureFramePattern(page, "0", label),
    plasma: await measureFramePattern(page, "1", label),
    orbit: await measureFramePattern(page, "2", label),
  };
  const chunkUpload = await inspectToyChunkUpload(page, label);
  await page.selectOption("#pattern", "0");
  await page.waitForTimeout(200);
  return { ...ui, resize, patterns, chunkUpload };
}

async function inspectExportTools(page, label) {
  const probe = await page.evaluate(async () => {
    const tools = await import(new URL("./export-tools.js", location.href).href);
    const { createWebmRecorder, inspectExportSupport } = tools;
    const originalMediaRecorder = window.MediaRecorder;
    const originalAnchorClick = HTMLAnchorElement.prototype.click;
    const downloads = [];
    HTMLAnchorElement.prototype.click = function () {
      downloads.push(this.download);
    };

    class FakeMediaRecorder extends EventTarget {
      static supportedType = "video/webm;codecs=vp9";
      static instances = [];
      static isTypeSupported(type) {
        return type === FakeMediaRecorder.supportedType;
      }
      constructor(stream, options = {}) {
        super();
        FakeMediaRecorder.instances.push(this);
        this.stream = stream;
        this.mimeType = options.mimeType ?? "";
        this.state = "inactive";
        this.startedTimes = [];
        this.stopCalls = 0;
        this.throwOnStop = false;
      }
      start(timeslice) {
        if (this.state !== "inactive") {
          throw new DOMException("already started", "InvalidStateError");
        }
        this.state = "recording";
        this.startedTimes.push(timeslice);
      }
      stop() {
        this.stopCalls += 1;
        if (this.throwOnStop) {
          throw new DOMException("stop failed", "InvalidStateError");
        }
        if (this.state === "inactive") {
          throw new DOMException("not active", "InvalidStateError");
        }
        this.state = "inactive";
      }
      emitData(bytes) {
        const event = new Event("dataavailable");
        event.data = new Blob([new Uint8Array(bytes)], {
          type: this.mimeType || "video/webm",
        });
        this.dispatchEvent(event);
      }
      emitStop(bytes = []) {
        if (bytes.length > 0) {
          this.emitData(bytes);
        }
        this.dispatchEvent(new Event("stop"));
      }
      emitError(message) {
        const event = new Event("error");
        event.error = new Error(message);
        this.dispatchEvent(event);
      }
    }

    const makeCanvas = () => {
      const rates = [];
      const tracks = [];
      return {
        canvas: {
          toBlob(callback) {
            callback(new Blob(["png"], { type: "image/png" }));
          },
          captureStream(fps) {
            rates.push(fps);
            const track = {
              stops: 0,
              stop() {
                this.stops += 1;
              },
            };
            tracks.push(track);
            return { getTracks: () => [track] };
          },
        },
        rates,
        tracks,
        get track() {
          return tracks[0];
        },
      };
    };
    const outcome = async promise => {
      try {
        return { ok: true, value: await promise };
      } catch (error) {
        return { ok: false, message: error?.message ?? String(error) };
      }
    };

    try {
      FakeMediaRecorder.supportedType = "video/webm;codecs=vp9";
      window.MediaRecorder = FakeMediaRecorder;

      const support = inspectExportSupport(makeCanvas().canvas);
      const canvasA = makeCanvas();
      const recorderA = createWebmRecorder(canvasA.canvas, {
        fps: Infinity,
        filename: "probe-a.webm",
      });
      recorderA.start();
      const fakeA = FakeMediaRecorder.instances.at(-1);
      fakeA.emitData([1, 2, 3]);
      const pendingA = recorderA.stop();
      fakeA.emitData([4, 5]);
      fakeA.emitStop();
      const resultA = await pendingA;
      const firstCaptureCalls = canvasA.rates.length;
      const firstTrackStops = canvasA.tracks.map(track => track.stops);
      const firstStream = fakeA.stream;
      recorderA.start();
      const fakeA2 = FakeMediaRecorder.instances.at(-1);
      const secondFreshStream =
        fakeA2 !== fakeA && fakeA2.stream !== firstStream;
      fakeA2.emitData([9]);
      const pendingB = recorderA.stop();
      fakeA2.emitStop();
      const resultB = await pendingB;
      const secondCaptureCalls = canvasA.rates.length;
      const secondTrackStops = canvasA.tracks.map(track => track.stops);
      const idleStop = await outcome(recorderA.stop());

      const canvasB = makeCanvas();
      const recorderB = createWebmRecorder(canvasB.canvas, { fps: 999 });
      recorderB.start();
      const canvasC = makeCanvas();
      const recorderC = createWebmRecorder(canvasC.canvas, { fps: 0 });
      recorderC.start();

      const canvasD = makeCanvas();
      const recorderD = createWebmRecorder(canvasD.canvas, {
        filename: "probe-dispose.webm",
      });
      recorderD.start();
      const fakeD = FakeMediaRecorder.instances.at(-1);
      fakeD.emitData([1, 2]);
      const downloadsBeforeDispose = downloads.length;
      recorderD.dispose();
      recorderD.dispose();
      const fakeDStateAfterDispose = recorderD.state;
      const fakeDStopCallsAfterDispose = fakeD.stopCalls;
      fakeD.emitData([3]);
      fakeD.emitStop([4]);
      const downloadsAfterDispose = downloads.length;
      const disposeTrackStops = canvasD.track.stops;
      let startAfterDispose = "";
      try {
        recorderD.start();
      } catch (error) {
        startAfterDispose = error?.message ?? String(error);
      }
      const stopAfterDispose = await outcome(recorderD.stop());

      const canvasE = makeCanvas();
      const recorderE = createWebmRecorder(canvasE.canvas, {
        filename: "probe-pending-dispose.webm",
      });
      recorderE.start();
      const fakeE = FakeMediaRecorder.instances.at(-1);
      fakeE.emitData([7]);
      const pendingE = recorderE.stop();
      const downloadsBeforePendingDispose = downloads.length;
      recorderE.dispose();
      fakeE.emitData([8]);
      fakeE.emitStop();
      const pendingDisposeOutcome = await outcome(pendingE);
      const downloadsAfterPendingDispose = downloads.length;

      const canvasF = makeCanvas();
      const recorderF = createWebmRecorder(canvasF.canvas, {
        filename: "probe-error.webm",
      });
      recorderF.start();
      const fakeF = FakeMediaRecorder.instances.at(-1);
      fakeF.emitData([5]);
      const pendingF = recorderF.stop();
      const downloadsBeforeError = downloads.length;
      fakeF.emitError("recorder boom");
      fakeF.emitStop([6]);
      const errorOutcome = await outcome(pendingF);
      const stopAfterError = await outcome(recorderF.stop());
      const downloadsAfterError = downloads.length;
      const errorTrackStops = canvasF.track.stops;

      const canvasG = makeCanvas();
      const recorderG = createWebmRecorder(canvasG.canvas, {
        filename: "probe-stop-throw.webm",
      });
      recorderG.start();
      const fakeG = FakeMediaRecorder.instances.at(-1);
      const downloadsBeforeThrow = downloads.length;
      fakeG.throwOnStop = true;
      const pendingG = recorderG.stop();
      const throwOutcome = await outcome(pendingG);
      const throwTrackStops = canvasG.track.stops;
      recorderG.start();
      const fakeGRetry = FakeMediaRecorder.instances.at(-1);
      fakeGRetry.emitData([4]);
      const retryPending = recorderG.stop();
      fakeGRetry.emitStop();
      const retryResult = await retryPending;
      const downloadsAfterRetry = downloads.length;

      const canvasEmpty = makeCanvas();
      const recorderEmpty = createWebmRecorder(canvasEmpty.canvas, {
        filename: "probe-empty.webm",
      });
      recorderEmpty.start();
      const fakeEmpty = FakeMediaRecorder.instances.at(-1);
      const downloadsBeforeEmpty = downloads.length;
      const pendingEmpty = recorderEmpty.stop();
      fakeEmpty.emitStop();
      const emptyOutcome = await outcome(pendingEmpty);
      const emptyCaptureCalls = canvasEmpty.rates.length;
      const emptyTrackStops = canvasEmpty.tracks.map(track => track.stops);
      const stopAfterEmpty = await outcome(recorderEmpty.stop());
      const downloadsAfterEmpty = downloads.length;
      recorderEmpty.start();
      const fakeEmptyRetry = FakeMediaRecorder.instances.at(-1);
      const emptyRetryFresh = fakeEmptyRetry !== fakeEmpty;
      fakeEmptyRetry.emitData([1, 2]);
      const emptyRetryPending = recorderEmpty.stop();
      fakeEmptyRetry.emitStop();
      const emptyRetryResult = await emptyRetryPending;
      const emptyRetryCaptureCalls = canvasEmpty.rates.length;
      const emptyRetryTrackStops = canvasEmpty.tracks.map(
        track => track.stops,
      );

      FakeMediaRecorder.supportedType = "";
      const canvasH = makeCanvas();
      const unsupported = createWebmRecorder(canvasH.canvas, {
        filename: "never.webm",
      });
      unsupported.start();
      const unsupportedStop = await outcome(unsupported.stop());
      unsupported.dispose();

      return {
        supported: support.webm,
        mimeType: support.mimeType,
        supportReason: support.reason,
        supportedRecorder: recorderA.supported && recorderA.mimeType,
        fpsInfinity: canvasA.rates[0],
        fpsHuge: canvasB.rates[0],
        fpsZero: canvasC.rates[0],
        firstResult: resultA,
        secondResult: resultB,
        normalStop: {
          firstCaptureCalls,
          firstTrackStops,
          secondFreshStream,
          secondCaptureCalls,
          secondTrackStops,
        },
        downloadFiles: downloads,
        idleStop,
        emptyStop: {
          outcome: emptyOutcome,
          downloadsBefore: downloadsBeforeEmpty,
          downloadsAfter: downloadsAfterEmpty,
          captureCallsAfterStop: emptyCaptureCalls,
          trackStops: emptyTrackStops,
          stopOutcome: stopAfterEmpty,
          retryFreshStream: emptyRetryFresh,
          retryCaptureCalls: emptyRetryCaptureCalls,
          retryTrackStops: emptyRetryTrackStops,
          retryResult: emptyRetryResult,
        },
        dispose: {
          stateBeforeEvents: fakeDStateAfterDispose,
          stopCallsBeforeEvents: fakeDStopCallsAfterDispose,
          stopCallsAfterEvents: fakeD.stopCalls,
          downloadsBefore: downloadsBeforeDispose,
          downloadsAfter: downloadsAfterDispose,
          trackStops: disposeTrackStops,
          startError: startAfterDispose,
          stopOutcome: stopAfterDispose,
        },
        pendingDispose: {
          pendingOutcome: pendingDisposeOutcome,
          downloadsBefore: downloadsBeforePendingDispose,
          downloadsAfter: downloadsAfterPendingDispose,
          trackStops: canvasE.track.stops,
        },
        error: {
          pendingOutcome: errorOutcome,
          stopOutcome: stopAfterError,
          downloadsBefore: downloadsBeforeError,
          downloadsAfter: downloadsAfterError,
          trackStops: errorTrackStops,
        },
        stopThrow: {
          pendingOutcome: throwOutcome,
          trackStops: throwTrackStops,
          downloadsBefore: downloadsBeforeThrow,
          downloadsAfterRetry,
          retryResult,
        },
        unsupported: {
          supported: unsupported.supported,
          reason: unsupported.reason,
          captureCalls: canvasH.rates.length,
          stopOutcome: unsupportedStop,
        },
      };
    } finally {
      window.MediaRecorder = originalMediaRecorder;
      HTMLAnchorElement.prototype.click = originalAnchorClick;
    }
  });
  if (!probe.supported || probe.mimeType !== "video/webm;codecs=vp9") {
    fail(
      `${label}: export-tools did not prefer VP9 WebM with injected MediaRecorder`,
    );
  }
  if (probe.supportedRecorder !== "video/webm;codecs=vp9") {
    fail(`${label}: createWebmRecorder did not expose its supported MIME type`);
  }
  if (probe.fpsInfinity !== 30 || probe.fpsHuge !== 120 || probe.fpsZero !== 1) {
    fail(
      `${label}: recorder fps sanitization failed: ` +
        JSON.stringify({
          infinity: probe.fpsInfinity,
          huge: probe.fpsHuge,
          zero: probe.fpsZero,
        }),
    );
  }
  if (
    !probe.firstResult ||
    probe.firstResult.bytes !== 5 ||
    probe.firstResult.mimeType !== "video/webm;codecs=vp9"
  ) {
    fail(
      `${label}: normal WebM stop did not resolve the final chunk set: ` +
        JSON.stringify(probe.firstResult),
    );
  }
  if (!probe.secondResult || probe.secondResult.bytes !== 1) {
    fail(
      `${label}: repeated WebM recording retained prior chunks: ` +
        JSON.stringify(probe.secondResult),
    );
  }
  if (
    probe.normalStop.firstCaptureCalls !== 1 ||
    probe.normalStop.firstTrackStops.length !== 1 ||
    probe.normalStop.firstTrackStops[0] !== 1 ||
    !probe.normalStop.secondFreshStream ||
    probe.normalStop.secondCaptureCalls !== 2 ||
    probe.normalStop.secondTrackStops.length !== 2 ||
    probe.normalStop.secondTrackStops.some(stops => stops !== 1)
  ) {
    fail(
      `${label}: WebM stop/restart did not tear down and recreate capture streams: ` +
        JSON.stringify(probe.normalStop),
    );
  }
  if (
    probe.downloadFiles.length !== 4 ||
    probe.downloadFiles[0] !== "probe-a.webm" ||
    probe.downloadFiles[1] !== "probe-a.webm" ||
    probe.downloadFiles[2] !== "probe-stop-throw.webm" ||
    probe.downloadFiles[3] !== "probe-empty.webm"
  ) {
    fail(
      `${label}: recorder downloaded unexpected files: ` +
        JSON.stringify(probe.downloadFiles),
    );
  }
  if (probe.idleStop.ok || !probe.idleStop.message.includes("No WebM recording is active")) {
    fail(`${label}: stopping an idle recorder did not reject: ${JSON.stringify(probe.idleStop)}`);
  }
  if (
    probe.emptyStop.outcome.ok ||
    probe.emptyStop.outcome.message !== "MediaRecorder produced an empty WebM file" ||
    probe.emptyStop.downloadsBefore !== probe.emptyStop.downloadsAfter ||
    probe.emptyStop.captureCallsAfterStop !== 1 ||
    probe.emptyStop.trackStops.length !== 1 ||
    probe.emptyStop.trackStops[0] !== 1 ||
    probe.emptyStop.stopOutcome.ok ||
    !probe.emptyStop.stopOutcome.message.includes("No WebM recording is active") ||
    !probe.emptyStop.retryFreshStream ||
    probe.emptyStop.retryCaptureCalls !== 2 ||
    probe.emptyStop.retryTrackStops.length !== 2 ||
    probe.emptyStop.retryTrackStops.some(stops => stops !== 1) ||
    !probe.emptyStop.retryResult ||
    probe.emptyStop.retryResult.bytes !== 2
  ) {
    fail(
      `${label}: empty WebM output did not tear down capture streams cleanly: ` +
        JSON.stringify(probe.emptyStop),
    );
  }
  if (
    probe.dispose.stateBeforeEvents !== "inactive" ||
    probe.dispose.stopCallsBeforeEvents !== 1 ||
    probe.dispose.stopCallsAfterEvents !== 1 ||
    probe.dispose.downloadsBefore !== probe.dispose.downloadsAfter ||
    probe.dispose.trackStops !== 1 ||
    !probe.dispose.startError.includes("disposed") ||
    probe.dispose.stopOutcome.ok ||
    !probe.dispose.stopOutcome.message.includes("disposed")
  ) {
    fail(
      `${label}: dispose during recording did not fail closed: ` +
        JSON.stringify(probe.dispose),
    );
  }
  if (
    probe.pendingDispose.pendingOutcome.ok ||
    probe.pendingDispose.downloadsBefore !== probe.pendingDispose.downloadsAfter ||
    probe.pendingDispose.trackStops !== 1 ||
    !probe.pendingDispose.pendingOutcome.message.includes("disposed")
  ) {
    fail(
      `${label}: dispose with a pending stop did not reject without downloading: ` +
        JSON.stringify(probe.pendingDispose),
    );
  }
  if (
    probe.error.pendingOutcome.ok ||
    probe.error.pendingOutcome.message !== "recorder boom" ||
    probe.error.stopOutcome.ok ||
    probe.error.stopOutcome.message !== "recorder boom" ||
    probe.error.downloadsBefore !== probe.error.downloadsAfter ||
    probe.error.trackStops !== 1
  ) {
    fail(
      `${label}: MediaRecorder error handling leaked a partial download: ` +
        JSON.stringify(probe.error),
    );
  }
  if (
    probe.stopThrow.pendingOutcome.ok ||
    probe.stopThrow.pendingOutcome.message !== "stop failed" ||
    probe.stopThrow.trackStops !== 1 ||
    probe.stopThrow.downloadsBefore !== 2 ||
    probe.stopThrow.downloadsAfterRetry !== 3 ||
    !probe.stopThrow.retryResult ||
    probe.stopThrow.retryResult.bytes !== 1
  ) {
    fail(
      `${label}: a throwing recorder.stop could not be retried safely: ` +
        JSON.stringify(probe.stopThrow),
    );
  }
  if (
    probe.unsupported.supported ||
    !probe.unsupported.reason ||
    probe.unsupported.captureCalls !== 0 ||
    probe.unsupported.stopOutcome.ok ||
    probe.unsupported.stopOutcome.message !== probe.unsupported.reason
  ) {
    fail(
      `${label}: unsupported WebM state did not stay explicit: ` +
        JSON.stringify(probe.unsupported),
    );
  }
  return {
    supportedMimeType: probe.mimeType,
    downloads: probe.downloadFiles,
    disposalCases: 3,
    fpsCases: 3,
  };
}

async function inspectFrameExportLifecycle(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.addInitScript(() => {
      const probe = { instances: [], downloads: [] };
      window.__frameExportLifecycleProbe = probe;
      class FakeMediaRecorder extends EventTarget {
        static supportedType = "video/webm;codecs=vp9";
        static isTypeSupported(type) {
          return type === FakeMediaRecorder.supportedType;
        }
        constructor(stream, options = {}) {
          super();
          this.stream = stream;
          this.mimeType = options.mimeType ?? "";
          this.state = "inactive";
          this.stopCalls = 0;
          this.startedTimes = [];
          probe.instances.push(this);
        }
        start(timeslice) {
          if (this.state !== "inactive") {
            throw new DOMException("already started", "InvalidStateError");
          }
          this.state = "recording";
          this.startedTimes.push(timeslice);
        }
        stop() {
          this.stopCalls += 1;
          if (this.state === "inactive") {
            throw new DOMException("not active", "InvalidStateError");
          }
          this.state = "inactive";
          const event = new Event("dataavailable");
          event.data = new Blob([new Uint8Array([1, 2, 3, 4])], {
            type: this.mimeType || "video/webm;codecs=vp9",
          });
          const stopEvent = new Event("stop");
          queueMicrotask(() => {
            this.dispatchEvent(event);
            this.dispatchEvent(stopEvent);
          });
        }
      }
      window.MediaRecorder = FakeMediaRecorder;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download) {
          probe.downloads.push(this.download);
        }
      };
    });

    const read = () =>
      page.evaluate(() => {
        const button = document.querySelector("#export-webm");
        const status = document.querySelector("#export-status");
        const probe = window.__frameExportLifecycleProbe;
        const instances = probe?.instances ?? [];
        const first = instances[0];
        const current = instances.at(-1);
        return {
          support: window.__framePlayerExportSupport ?? null,
          buttonText: button?.textContent?.trim() ?? "",
          buttonDisabled: Boolean(button?.disabled),
          statusText:
            status?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          statusState: status?.dataset.state ?? "",
          instanceCount: instances.length,
          currentState: current?.state ?? null,
          currentStopCalls: current?.stopCalls ?? 0,
          startedTimes: current?.startedTimes ?? [],
          freshStream:
            instances.length > 1 && first.stream !== current.stream,
          firstTrackStates: first
            ? first.stream.getTracks().map(track => track.readyState)
            : [],
          downloads: [...(probe?.downloads ?? [])],
          frameCount: window.__framePlayerFrameCount ?? 0,
          ticks: window.__moCreativeRuntimeTickCount ?? 0,
          runtimeState: window.__framePlayerState ?? "",
        };
      });

    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: frame export lifecycle expected HTTP 200, got ` +
          `${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      key => window[key] === "running",
      entry.stateKey,
      { timeout: 30_000 },
    );
    await page.waitForFunction(
      () => window.__framePlayerExportSupport?.webm === true,
      null,
      { timeout: 10_000 },
    );
    const initial = await read();
    if (
      !initial.support?.webm ||
      initial.buttonText !== "录制 WebM" ||
      initial.buttonDisabled ||
      initial.statusState !== "ready" ||
      !initial.statusText.includes("WebM 录制可用")
    ) {
      fail(
        `${entry.title}: frame export lifecycle initial controls are inconsistent: ` +
          JSON.stringify(initial),
      );
    }

    await page.locator("#export-webm").click();
    const started = await read();
    if (
      started.instanceCount !== 1 ||
      started.currentState !== "recording" ||
      started.buttonText !== "停止并下载 WebM" ||
      started.buttonDisabled ||
      started.statusText !== "正在录制 WebM…" ||
      started.statusState !== "busy" ||
      started.downloads.length !== 0
    ) {
      fail(
        `${entry.title}: frame WebM recording did not start cleanly: ` +
          JSON.stringify(started),
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      );
    });
    const hidden = await read();
    if (
      hidden.instanceCount !== 1 ||
      hidden.currentState !== "inactive" ||
      hidden.currentStopCalls !== 1 ||
      hidden.buttonText !== "录制 WebM" ||
      hidden.buttonDisabled ||
      !hidden.statusText.includes("已中止") ||
      hidden.statusState !== "limited" ||
      hidden.downloads.length !== 0 ||
      hidden.firstTrackStates.length === 0 ||
      hidden.firstTrackStates.some(state => state !== "ended") ||
      hidden.runtimeState !== "hidden"
    ) {
      fail(
        `${entry.title}: persisted pagehide left stale frame export state: ` +
          JSON.stringify(hidden),
      );
    }

    await page.waitForTimeout(260);
    const hiddenAfterWait = await read();
    if (
      hiddenAfterWait.frameCount !== hidden.frameCount ||
      hiddenAfterWait.ticks !== hidden.ticks ||
      hiddenAfterWait.currentState !== "inactive" ||
      hiddenAfterWait.buttonText !== "录制 WebM" ||
      !hiddenAfterWait.statusText.includes("已中止") ||
      hiddenAfterWait.downloads.length !== 0
    ) {
      fail(
        `${entry.title}: persisted pagehide did not freeze frame export state: ` +
          JSON.stringify({ hidden, hiddenAfterWait }),
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await page.waitForFunction(
      baseline => {
        return (
          window.__framePlayerState === "running" &&
          (window.__framePlayerFrameCount ?? 0) > baseline.frameCount &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        frameCount: hiddenAfterWait.frameCount,
        ticks: hiddenAfterWait.ticks,
      },
      { timeout: 8_000 },
    );
    const shown = await read();
    if (
      shown.runtimeState !== "running" ||
      shown.instanceCount !== 1 ||
      shown.buttonText !== "录制 WebM" ||
      shown.buttonDisabled ||
      !shown.statusText.includes("已中止") ||
      shown.statusState !== "limited" ||
      shown.downloads.length !== 0
    ) {
      fail(
        `${entry.title}: persisted pageshow did not restore frame export controls: ` +
          JSON.stringify(shown),
      );
    }

    await page.locator("#export-webm").click();
    const restarted = await read();
    if (
      restarted.instanceCount !== 2 ||
      restarted.currentState !== "recording" ||
      !restarted.freshStream ||
      restarted.buttonText !== "停止并下载 WebM" ||
      restarted.buttonDisabled ||
      restarted.statusText !== "正在录制 WebM…" ||
      restarted.statusState !== "busy" ||
      restarted.downloads.length !== 0
    ) {
      fail(
        `${entry.title}: frame export could not restart with a fresh recorder after bfcache: ` +
          JSON.stringify(restarted),
      );
    }

    await page.locator("#export-webm").click();
    await page.waitForFunction(
      () => {
        const status = document.querySelector("#export-status");
        const button = document.querySelector("#export-webm");
        return (
          (status?.textContent ?? "").includes("WebM 已下载") &&
          button?.textContent?.trim() === "录制 WebM" &&
          button.disabled === false
        );
      },
      null,
      { timeout: 5_000 },
    );
    const finished = await read();
    if (
      finished.currentState !== "inactive" ||
      finished.currentStopCalls !== 1 ||
      finished.downloads.length !== 1 ||
      finished.downloads[0] !== "host-frame-player.webm" ||
      !finished.statusText.includes("WebM 已下载") ||
      !finished.statusText.includes("video/webm;codecs=vp9") ||
      finished.statusState !== "ready" ||
      finished.buttonText !== "录制 WebM" ||
      finished.buttonDisabled
    ) {
      fail(
        `${entry.title}: stopped frame WebM recording did not download cleanly after restart: ` +
          JSON.stringify(finished),
      );
    }

    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      );
    });
    const idleHidden = await read();
    await page.evaluate(() => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    const idleShown = await read();
    if (
      idleHidden.buttonText !== "录制 WebM" ||
      idleHidden.buttonDisabled ||
      idleHidden.statusText.includes("已中止") ||
      idleHidden.downloads.length !== 1 ||
      idleShown.runtimeState !== "running" ||
      idleShown.buttonText !== "录制 WebM" ||
      idleShown.buttonDisabled ||
      idleShown.statusText.includes("已中止") ||
      idleShown.statusState !== "ready" ||
      !idleShown.statusText.includes("WebM 录制可用") ||
      idleShown.downloads.length !== 1
    ) {
      fail(
        `${entry.title}: idle frame export lifecycle did not reset controls cleanly: ` +
          JSON.stringify({ idleHidden, idleShown }),
      );
    }

    if (pageErrors.length > 0) {
      fail(
        `${entry.title}: frame export lifecycle page error: ${pageErrors.join("; ")}`,
      );
    }

    return {
      support: initial.support,
      started: {
        buttonText: started.buttonText,
        statusText: started.statusText,
        statusState: started.statusState,
      },
      hidden: {
        buttonText: hidden.buttonText,
        buttonDisabled: hidden.buttonDisabled,
        statusText: hidden.statusText,
        statusState: hidden.statusState,
        recorderState: hidden.currentState,
        stopCalls: hidden.currentStopCalls,
        trackStates: hidden.firstTrackStates,
        downloads: hidden.downloads.length,
      },
      resume: {
        frameCountBefore: hiddenAfterWait.frameCount,
        frameCountAfter: shown.frameCount,
        ticksBefore: hiddenAfterWait.ticks,
        ticksAfter: shown.ticks,
      },
      restarted: {
        instances: restarted.instanceCount,
        freshStream: restarted.freshStream,
        statusText: restarted.statusText,
      },
      finished: {
        statusText: finished.statusText,
        statusState: finished.statusState,
        downloads: finished.downloads,
      },
      idleLifecycle: {
        hiddenStatus: idleHidden.statusText,
        shownStatus: idleShown.statusText,
        shownStatusState: idleShown.statusState,
      },
    };
  } finally {
    await page.close();
  }
}

async function inspectFrameVisibilityLifecycle(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() => {
      const probe = { instances: [], downloads: [] };
      window.__frameVisibilityLifecycleProbe = probe;
      class FakeMediaRecorder extends EventTarget {
        static supportedType = "video/webm;codecs=vp9";
        static isTypeSupported(type) {
          return type === FakeMediaRecorder.supportedType;
        }
        constructor(stream, options = {}) {
          super();
          this.stream = stream;
          this.mimeType = options.mimeType ?? "";
          this.state = "inactive";
          this.stopCalls = 0;
          this.startedTimes = [];
          probe.instances.push(this);
        }
        start(timeslice) {
          if (this.state !== "inactive") {
            throw new DOMException("already started", "InvalidStateError");
          }
          this.state = "recording";
          this.startedTimes.push(timeslice);
        }
        stop() {
          this.stopCalls += 1;
          if (this.state === "inactive") {
            throw new DOMException("not active", "InvalidStateError");
          }
          this.state = "inactive";
          const event = new Event("dataavailable");
          event.data = new Blob([new Uint8Array([1, 2, 3, 4])], {
            type: this.mimeType || "video/webm;codecs=vp9",
          });
          const stopEvent = new Event("stop");
          queueMicrotask(() => {
            this.dispatchEvent(event);
            this.dispatchEvent(stopEvent);
          });
        }
      }
      window.MediaRecorder = FakeMediaRecorder;
      HTMLAnchorElement.prototype.click = function () {
        if (this.download) {
          probe.downloads.push(this.download);
        }
      };
      window.__frameVisibilitySnapshot = () => {
        const playToggle = document.querySelector("#play-toggle");
        const webmButton = document.querySelector("#export-webm");
        const status = document.querySelector("#export-status");
        const instances = probe.instances;
        const first = instances[0];
        const current = instances.at(-1);
        return {
          lifecycle: window.__framePlayerLifecycle ?? null,
          runtimeState: window.__framePlayerState ?? "",
          frameCount: window.__framePlayerFrameCount ?? 0,
          samples: window.__framePlayerPerfStats?.samples ?? 0,
          ticks: window.__moCreativeRuntimeTickCount ?? 0,
          playText: playToggle?.textContent?.trim() ?? "",
          playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
          webmText: webmButton?.textContent?.trim() ?? "",
          webmDisabled: Boolean(webmButton?.disabled),
          statusText:
            status?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          statusState: status?.dataset.state ?? "",
          support: window.__framePlayerExportSupport ?? null,
          instanceCount: instances.length,
          currentState: current?.state ?? null,
          currentStopCalls: current?.stopCalls ?? 0,
          freshStream:
            instances.length > 1 && first.stream !== current.stream,
          firstTrackStates: first
            ? first.stream.getTracks().map(track => track.readyState)
            : [],
          currentTrackStates: current
            ? current.stream.getTracks().map(track => track.readyState)
            : [],
          downloads: [...probe.downloads],
        };
      };
    });

    const read = () =>
      page.evaluate(() => window.__frameVisibilitySnapshot());
    const hideWithBaseline = () =>
      page.evaluate(() => {
        const baseline = window.__frameVisibilitySnapshot();
        window.__frameVisibilityDescriptors ??= {
          hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
          visibilityState: Object.getOwnPropertyDescriptor(
            document,
            "visibilityState",
          ),
        };
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => true,
        });
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => "hidden",
        });
        document.dispatchEvent(new Event("visibilitychange"));
        return {
          baseline,
          hidden: window.__frameVisibilitySnapshot(),
        };
      });
    const hideVisibility = () =>
      page.evaluate(() => {
        window.__frameVisibilityDescriptors ??= {
          hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
          visibilityState: Object.getOwnPropertyDescriptor(
            document,
            "visibilityState",
          ),
        };
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => true,
        });
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => "hidden",
        });
        document.dispatchEvent(new Event("visibilitychange"));
        return window.__frameVisibilitySnapshot();
      });
    const restoreVisibility = () =>
      page.evaluate(() => {
        const descriptors = window.__frameVisibilityDescriptors;
        for (const key of ["hidden", "visibilityState"]) {
          const descriptor = descriptors?.[key];
          if (descriptor) {
            Object.defineProperty(document, key, descriptor);
          } else {
            delete document[key];
          }
        }
        delete window.__frameVisibilityDescriptors;
        document.dispatchEvent(new Event("visibilitychange"));
        return {
          hidden: document.hidden,
          visibilityState: document.visibilityState,
        };
      });
    const assertDescriptorsRestored = restored => {
      if (restored.hidden !== false || restored.visibilityState !== "visible") {
        fail(
          `${entry.title}: visibility descriptors were not restored: ` +
            JSON.stringify(restored),
        );
      }
    };
    const assertNoPageErrors = where => {
      if (pageErrors.length > 0) {
        fail(
          `${entry.title}: frame visibility lifecycle page error at ${where}: ` +
            pageErrors.join("; "),
        );
      }
    };
    const assertLifecycle = (snapshot, expected, where) => {
      const lifecycle = snapshot.lifecycle;
      if (!lifecycle) {
        fail(
          `${entry.title}: frame visibility lifecycle diagnostics missing at ${where}: ` +
            JSON.stringify(snapshot),
        );
      }
      for (const [key, value] of Object.entries(expected)) {
        if (lifecycle[key] !== value) {
          fail(
            `${entry.title}: frame visibility lifecycle ${key} mismatch at ${where}: ` +
              `expected ${JSON.stringify(value)}, got ` +
              JSON.stringify(lifecycle[key]),
          );
        }
      }
    };
    const assertFrozenCounts = (before, after, where) => {
      if (
        after.frameCount !== before.frameCount ||
        after.samples !== before.samples ||
        after.ticks !== before.ticks
      ) {
        fail(
          `${entry.title}: frame visibility lifecycle counts moved at ${where}: ` +
            JSON.stringify({ before, after }),
        );
      }
    };
    const assertAdvancing = (before, after, where) => {
      if (
        after.frameCount <= before.frameCount ||
        after.samples <= before.samples ||
        after.ticks <= before.ticks
      ) {
        fail(
          `${entry.title}: frame visibility lifecycle counts did not advance at ${where}: ` +
            JSON.stringify({ before, after }),
        );
      }
    };

    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: frame visibility lifecycle expected HTTP 200, got ` +
          `${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      key => window[key] === "running",
      entry.stateKey,
      { timeout: 30_000 },
    );
    await page.waitForFunction(
      () =>
        window.__framePlayerExportSupport?.webm === true &&
        window.__framePlayerLifecycle?.lifecycleHidden === false &&
        window.__framePlayerLifecycle?.playing === true &&
        (window.__framePlayerFrameCount ?? 0) > 0 &&
        (window.__framePlayerPerfStats?.samples ?? 0) > 0 &&
        (window.__moCreativeRuntimeTickCount ?? 0) > 0,
      null,
      { timeout: 10_000 },
    );
    const initial = await read();
    if (
      !initial.support?.webm ||
      initial.webmText !== "录制 WebM" ||
      initial.webmDisabled ||
      initial.statusState !== "ready" ||
      !initial.statusText.includes("WebM 录制可用") ||
      initial.lifecycle?.visibilityHidden !== false ||
      initial.lifecycle?.pageHideSuspended !== false ||
      initial.lifecycle?.lifecycleHidden !== false ||
      initial.lifecycle?.exportInterrupted !== false ||
      initial.lifecycle?.playing !== true ||
      initial.playText !== "暂停" ||
      initial.playPressed !== "true"
    ) {
      fail(
        `${entry.title}: frame visibility lifecycle initial state is inconsistent: ` +
          JSON.stringify(initial),
      );
    }

    const { baseline: playingBaseline, hidden: playingHidden } =
      await hideWithBaseline();
    assertLifecycle(
      playingHidden,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: true,
      },
      "playing hidden",
    );
    if (
      playingHidden.playText !== "暂停" ||
      playingHidden.playPressed !== "true" ||
      playingHidden.runtimeState !== playingBaseline.runtimeState
    ) {
      fail(
        `${entry.title}: playing frame visibility lifecycle kept stale UI/state: ` +
          JSON.stringify(playingHidden),
      );
    }
    assertFrozenCounts(playingBaseline, playingHidden, "playing hidden dispatch");
    await page.waitForTimeout(260);
    const playingFrozen = await read();
    assertFrozenCounts(playingHidden, playingFrozen, "playing hidden 260 ms");
    assertLifecycle(
      playingFrozen,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: true,
      },
      "playing hidden after wait",
    );
    if (playingFrozen.playText !== "暂停") {
      fail(
        `${entry.title}: playing frame visibility lifecycle changed play label while hidden: ` +
          JSON.stringify(playingFrozen),
      );
    }
    assertNoPageErrors("playing hidden");

    const playingRestored = await restoreVisibility();
    assertDescriptorsRestored(playingRestored);
    await page.waitForFunction(
      baseline => {
        return (
          window.__framePlayerLifecycle?.visibilityHidden === false &&
          window.__framePlayerLifecycle?.pageHideSuspended === false &&
          window.__framePlayerLifecycle?.lifecycleHidden === false &&
          window.__framePlayerLifecycle?.exportInterrupted === false &&
          window.__framePlayerLifecycle?.playing === true &&
          (window.__framePlayerFrameCount ?? 0) > baseline.frameCount &&
          (window.__framePlayerPerfStats?.samples ?? 0) > baseline.samples &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        frameCount: playingFrozen.frameCount,
        samples: playingFrozen.samples,
        ticks: playingFrozen.ticks,
      },
      { timeout: 8_000 },
    );
    const playingResumed = await read();
    assertAdvancing(playingFrozen, playingResumed, "playing visible resume");
    assertLifecycle(
      playingResumed,
      {
        visibilityHidden: false,
        pageHideSuspended: false,
        lifecycleHidden: false,
        exportInterrupted: false,
        playing: true,
      },
      "playing visible resume",
    );
    if (
      playingResumed.playText !== "暂停" ||
      playingResumed.playPressed !== "true" ||
      playingResumed.runtimeState !== playingBaseline.runtimeState
    ) {
      fail(
        `${entry.title}: playing frame visibility lifecycle did not resume cleanly: ` +
          JSON.stringify(playingResumed),
      );
    }
    assertNoPageErrors("playing visible");

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      () =>
        document.querySelector("#play-toggle")?.textContent?.trim() === "播放" &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false" &&
        window.__framePlayerLifecycle?.playing === false,
      null,
      { timeout: 8_000 },
    );
    const { baseline: pausedBaseline, hidden: pausedHidden } =
      await hideWithBaseline();
    if (
      pausedBaseline.playText !== "播放" ||
      pausedBaseline.playPressed !== "false" ||
      pausedBaseline.lifecycle?.playing !== false
    ) {
      fail(
        `${entry.title}: user pause did not publish paused intent: ` +
          JSON.stringify(pausedBaseline),
      );
    }
    assertLifecycle(
      pausedHidden,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: false,
      },
      "user-paused hidden",
    );
    if (pausedHidden.playText !== "播放" || pausedHidden.playPressed !== "false") {
      fail(
        `${entry.title}: user-paused frame visibility lifecycle changed play intent while hidden: ` +
          JSON.stringify(pausedHidden),
      );
    }
    assertFrozenCounts(pausedBaseline, pausedHidden, "user-paused hidden dispatch");
    await page.waitForTimeout(260);
    const pausedFrozenHidden = await read();
    assertFrozenCounts(pausedHidden, pausedFrozenHidden, "user-paused hidden 260 ms");
    assertLifecycle(
      pausedFrozenHidden,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: false,
      },
      "user-paused hidden after wait",
    );
    assertNoPageErrors("user-paused hidden");

    const pausedRestored = await restoreVisibility();
    assertDescriptorsRestored(pausedRestored);
    await page.waitForTimeout(260);
    const pausedVisible = await read();
    assertFrozenCounts(
      pausedBaseline,
      pausedVisible,
      "user-paused visible 260 ms",
    );
    assertLifecycle(
      pausedVisible,
      {
        visibilityHidden: false,
        pageHideSuspended: false,
        lifecycleHidden: false,
        exportInterrupted: false,
        playing: false,
      },
      "user-paused visible",
    );
    if (
      pausedVisible.playText !== "播放" ||
      pausedVisible.playPressed !== "false"
    ) {
      fail(
        `${entry.title}: user-paused player auto-resumed on visibility restore: ` +
          JSON.stringify(pausedVisible),
      );
    }
    assertNoPageErrors("user-paused visible");

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      baseline => {
        return (
          document.querySelector("#play-toggle")?.textContent?.trim() === "暂停" &&
          window.__framePlayerLifecycle?.playing === true &&
          (window.__framePlayerFrameCount ?? 0) > baseline.frameCount &&
          (window.__framePlayerPerfStats?.samples ?? 0) > baseline.samples &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        frameCount: pausedVisible.frameCount,
        samples: pausedVisible.samples,
        ticks: pausedVisible.ticks,
      },
      { timeout: 8_000 },
    );
    const resumedPlaying = await read();
    assertLifecycle(
      resumedPlaying,
      {
        visibilityHidden: false,
        pageHideSuspended: false,
        lifecycleHidden: false,
        exportInterrupted: false,
        playing: true,
      },
      "resumed before recording",
    );
    if (resumedPlaying.playText !== "暂停") {
      fail(
        `${entry.title}: playback did not resume before recording: ` +
          JSON.stringify(resumedPlaying),
      );
    }

    await page.locator("#export-webm").click();
    const recordingStarted = await read();
    if (
      recordingStarted.instanceCount !== 1 ||
      recordingStarted.currentState !== "recording" ||
      recordingStarted.webmText !== "停止并下载 WebM" ||
      recordingStarted.webmDisabled ||
      recordingStarted.statusText !== "正在录制 WebM…" ||
      recordingStarted.statusState !== "busy" ||
      recordingStarted.downloads.length !== 0 ||
      recordingStarted.lifecycle?.exportInterrupted !== false ||
      recordingStarted.lifecycle?.playing !== true
    ) {
      fail(
        `${entry.title}: frame visibility lifecycle WebM recording did not start cleanly: ` +
          JSON.stringify(recordingStarted),
      );
    }

    const recordingHidden = await hideVisibility();
    assertLifecycle(
      recordingHidden,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: true,
        playing: true,
      },
      "recording hidden",
    );
    if (
      recordingHidden.instanceCount !== 1 ||
      recordingHidden.currentState !== "inactive" ||
      recordingHidden.currentStopCalls !== 1 ||
      recordingHidden.firstTrackStates.length === 0 ||
      recordingHidden.firstTrackStates.some(state => state !== "ended") ||
      recordingHidden.downloads.length !== 0 ||
      recordingHidden.webmText !== "录制 WebM" ||
      recordingHidden.webmDisabled ||
      recordingHidden.statusText !== "页面隐藏或卸载，WebM 录制已中止" ||
      recordingHidden.statusState !== "limited" ||
      recordingHidden.playText !== "暂停"
    ) {
      fail(
        `${entry.title}: hidden visibility left stale WebM recording state: ` +
          JSON.stringify(recordingHidden),
      );
    }
    await page.waitForTimeout(260);
    const recordingFrozen = await read();
    assertFrozenCounts(recordingHidden, recordingFrozen, "recording hidden 260 ms");
    assertLifecycle(
      recordingFrozen,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: true,
        playing: true,
      },
      "recording hidden after wait",
    );
    if (
      recordingFrozen.currentState !== "inactive" ||
      recordingFrozen.currentStopCalls !== 1 ||
      recordingFrozen.downloads.length !== 0 ||
      recordingFrozen.webmText !== "录制 WebM" ||
      recordingFrozen.webmDisabled ||
      recordingFrozen.statusText !== "页面隐藏或卸载，WebM 录制已中止" ||
      recordingFrozen.statusState !== "limited"
    ) {
      fail(
        `${entry.title}: recording state changed while hidden: ` +
          JSON.stringify(recordingFrozen),
      );
    }
    assertNoPageErrors("recording hidden");

    const recordingRestored = await restoreVisibility();
    assertDescriptorsRestored(recordingRestored);
    await page.waitForFunction(
      baseline => {
        return (
          window.__framePlayerLifecycle?.visibilityHidden === false &&
          window.__framePlayerLifecycle?.pageHideSuspended === false &&
          window.__framePlayerLifecycle?.lifecycleHidden === false &&
          window.__framePlayerLifecycle?.exportInterrupted === false &&
          window.__framePlayerLifecycle?.playing === true &&
          (window.__framePlayerFrameCount ?? 0) > baseline.frameCount &&
          (window.__framePlayerPerfStats?.samples ?? 0) > baseline.samples &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        frameCount: recordingFrozen.frameCount,
        samples: recordingFrozen.samples,
        ticks: recordingFrozen.ticks,
      },
      { timeout: 8_000 },
    );
    const recordingResumed = await read();
    assertAdvancing(recordingFrozen, recordingResumed, "recording visible resume");
    assertLifecycle(
      recordingResumed,
      {
        visibilityHidden: false,
        pageHideSuspended: false,
        lifecycleHidden: false,
        exportInterrupted: false,
        playing: true,
      },
      "recording visible resume",
    );
    if (
      recordingResumed.webmText !== "录制 WebM" ||
      recordingResumed.webmDisabled ||
      recordingResumed.statusText !== "页面隐藏或卸载，WebM 录制已中止" ||
      recordingResumed.statusState !== "limited" ||
      recordingResumed.statusText.includes("正在录制 WebM") ||
      recordingResumed.instanceCount !== 1 ||
      recordingResumed.currentState !== "inactive" ||
      recordingResumed.downloads.length !== 0 ||
      recordingResumed.playText !== "暂停"
    ) {
      fail(
        `${entry.title}: visible restore did not preserve recording interruption cleanly: ` +
          JSON.stringify(recordingResumed),
      );
    }
    assertNoPageErrors("recording visible");

    await page.locator("#export-webm").click();
    const recordingRestarted = await read();
    if (
      recordingRestarted.instanceCount !== 2 ||
      recordingRestarted.currentState !== "recording" ||
      !recordingRestarted.freshStream ||
      recordingRestarted.currentTrackStates.length === 0 ||
      recordingRestarted.webmText !== "停止并下载 WebM" ||
      recordingRestarted.webmDisabled ||
      recordingRestarted.statusText !== "正在录制 WebM…" ||
      recordingRestarted.statusState !== "busy" ||
      recordingRestarted.downloads.length !== 0 ||
      recordingRestarted.lifecycle?.exportInterrupted !== false
    ) {
      fail(
        `${entry.title}: frame visibility lifecycle could not restart WebM recording: ` +
          JSON.stringify(recordingRestarted),
      );
    }
    assertNoPageErrors("recording restart");

    await page.locator("#export-webm").click();
    await page.waitForFunction(
      () => {
        const status = document.querySelector("#export-status");
        const button = document.querySelector("#export-webm");
        return (
          (status?.textContent ?? "").includes("WebM 已下载") &&
          button?.textContent?.trim() === "录制 WebM" &&
          button.disabled === false
        );
      },
      null,
      { timeout: 5_000 },
    );
    const recordingFinished = await read();
    if (
      recordingFinished.instanceCount !== 2 ||
      recordingFinished.currentState !== "inactive" ||
      recordingFinished.currentStopCalls !== 1 ||
      recordingFinished.downloads.length !== 1 ||
      recordingFinished.downloads[0] !== "host-frame-player.webm" ||
      !recordingFinished.statusText.includes("WebM 已下载") ||
      !recordingFinished.statusText.includes("video/webm;codecs=vp9") ||
      recordingFinished.statusState !== "ready" ||
      recordingFinished.webmText !== "录制 WebM" ||
      recordingFinished.webmDisabled ||
      recordingFinished.lifecycle?.exportInterrupted !== false ||
      recordingFinished.lifecycle?.lifecycleHidden !== false
    ) {
      fail(
        `${entry.title}: restarted frame WebM recording did not finish cleanly: ` +
          JSON.stringify(recordingFinished),
      );
    }

    const idleHidden = await hideVisibility();
    assertLifecycle(
      idleHidden,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: true,
      },
      "idle hidden",
    );
    if (
      idleHidden.statusText.includes("已中止") ||
      idleHidden.statusText.includes("正在录制 WebM") ||
      idleHidden.downloads.length !== 1 ||
      idleHidden.webmText !== "录制 WebM" ||
      idleHidden.webmDisabled
    ) {
      fail(
        `${entry.title}: idle hidden frame visibility lifecycle left stale export state: ` +
          JSON.stringify(idleHidden),
      );
    }
    await page.waitForTimeout(260);
    const idleFrozen = await read();
    assertFrozenCounts(idleHidden, idleFrozen, "idle hidden 260 ms");
    assertLifecycle(
      idleFrozen,
      {
        visibilityHidden: true,
        pageHideSuspended: false,
        lifecycleHidden: true,
        exportInterrupted: false,
        playing: true,
      },
      "idle hidden after wait",
    );
    assertNoPageErrors("idle hidden");

    const idleRestored = await restoreVisibility();
    assertDescriptorsRestored(idleRestored);
    await page.waitForFunction(
      baseline => {
        return (
          window.__framePlayerLifecycle?.visibilityHidden === false &&
          window.__framePlayerLifecycle?.pageHideSuspended === false &&
          window.__framePlayerLifecycle?.lifecycleHidden === false &&
          window.__framePlayerLifecycle?.exportInterrupted === false &&
          window.__framePlayerLifecycle?.playing === true &&
          (window.__framePlayerFrameCount ?? 0) > baseline.frameCount &&
          (window.__framePlayerPerfStats?.samples ?? 0) > baseline.samples &&
          (window.__moCreativeRuntimeTickCount ?? 0) > baseline.ticks
        );
      },
      {
        frameCount: idleFrozen.frameCount,
        samples: idleFrozen.samples,
        ticks: idleFrozen.ticks,
      },
      { timeout: 8_000 },
    );
    const idleShown = await read();
    assertAdvancing(idleFrozen, idleShown, "idle visible restore");
    assertLifecycle(
      idleShown,
      {
        visibilityHidden: false,
        pageHideSuspended: false,
        lifecycleHidden: false,
        exportInterrupted: false,
        playing: true,
      },
      "idle visible",
    );
    if (
      idleShown.statusText === "页面隐藏或卸载，WebM 录制已中止" ||
      idleShown.statusState !== "ready" ||
      !idleShown.statusText.includes("PNG 快照可用") ||
      !idleShown.statusText.includes("WebM 录制可用") ||
      idleShown.downloads.length !== 1 ||
      idleShown.webmText !== "录制 WebM" ||
      idleShown.webmDisabled ||
      idleShown.playText !== "暂停"
    ) {
      fail(
        `${entry.title}: idle visible restore did not recover capability summary: ` +
          JSON.stringify(idleShown),
      );
    }
    assertNoPageErrors("idle visible");

    return {
      initial: {
        frameCount: initial.frameCount,
        samples: initial.samples,
        ticks: initial.ticks,
        runtimeState: initial.runtimeState,
        lifecycle: initial.lifecycle,
      },
      playing: {
        baseline: {
          frameCount: playingBaseline.frameCount,
          samples: playingBaseline.samples,
          ticks: playingBaseline.ticks,
          runtimeState: playingBaseline.runtimeState,
        },
        hidden: {
          frameCount: playingHidden.frameCount,
          samples: playingHidden.samples,
          ticks: playingHidden.ticks,
          lifecycle: playingHidden.lifecycle,
          playText: playingHidden.playText,
          runtimeState: playingHidden.runtimeState,
        },
        frozen: {
          frameCount: playingFrozen.frameCount,
          samples: playingFrozen.samples,
          ticks: playingFrozen.ticks,
        },
        resumed: {
          frameCount: playingResumed.frameCount,
          samples: playingResumed.samples,
          ticks: playingResumed.ticks,
          lifecycle: playingResumed.lifecycle,
          playText: playingResumed.playText,
          runtimeState: playingResumed.runtimeState,
        },
      },
      userPause: {
        paused: {
          frameCount: pausedBaseline.frameCount,
          samples: pausedBaseline.samples,
          ticks: pausedBaseline.ticks,
          lifecycle: pausedBaseline.lifecycle,
          playText: pausedBaseline.playText,
        },
        hidden: {
          frameCount: pausedHidden.frameCount,
          samples: pausedHidden.samples,
          ticks: pausedHidden.ticks,
          lifecycle: pausedHidden.lifecycle,
          playText: pausedHidden.playText,
        },
        frozenHidden: {
          frameCount: pausedFrozenHidden.frameCount,
          samples: pausedFrozenHidden.samples,
          ticks: pausedFrozenHidden.ticks,
        },
        visible: {
          frameCount: pausedVisible.frameCount,
          samples: pausedVisible.samples,
          ticks: pausedVisible.ticks,
          lifecycle: pausedVisible.lifecycle,
          playText: pausedVisible.playText,
        },
      },
      recording: {
        started: {
          instanceCount: recordingStarted.instanceCount,
          currentState: recordingStarted.currentState,
          webmText: recordingStarted.webmText,
          statusText: recordingStarted.statusText,
          statusState: recordingStarted.statusState,
          downloads: recordingStarted.downloads.length,
        },
        hidden: {
          frameCount: recordingHidden.frameCount,
          samples: recordingHidden.samples,
          ticks: recordingHidden.ticks,
          lifecycle: recordingHidden.lifecycle,
          instanceCount: recordingHidden.instanceCount,
          currentState: recordingHidden.currentState,
          currentStopCalls: recordingHidden.currentStopCalls,
          trackStates: recordingHidden.firstTrackStates,
          downloads: recordingHidden.downloads.length,
          webmText: recordingHidden.webmText,
          webmDisabled: recordingHidden.webmDisabled,
          statusText: recordingHidden.statusText,
          statusState: recordingHidden.statusState,
        },
        frozen: {
          frameCount: recordingFrozen.frameCount,
          samples: recordingFrozen.samples,
          ticks: recordingFrozen.ticks,
          recorderState: recordingFrozen.currentState,
          downloads: recordingFrozen.downloads.length,
        },
        resumed: {
          frameCount: recordingResumed.frameCount,
          samples: recordingResumed.samples,
          ticks: recordingResumed.ticks,
          lifecycle: recordingResumed.lifecycle,
          webmText: recordingResumed.webmText,
          webmDisabled: recordingResumed.webmDisabled,
          statusText: recordingResumed.statusText,
          statusState: recordingResumed.statusState,
          currentState: recordingResumed.currentState,
        },
        restarted: {
          instanceCount: recordingRestarted.instanceCount,
          currentState: recordingRestarted.currentState,
          freshStream: recordingRestarted.freshStream,
          trackStates: recordingRestarted.currentTrackStates,
          webmText: recordingRestarted.webmText,
          statusText: recordingRestarted.statusText,
          statusState: recordingRestarted.statusState,
          downloads: recordingRestarted.downloads.length,
        },
        finished: {
          instanceCount: recordingFinished.instanceCount,
          currentState: recordingFinished.currentState,
          currentStopCalls: recordingFinished.currentStopCalls,
          downloads: recordingFinished.downloads,
          statusText: recordingFinished.statusText,
          statusState: recordingFinished.statusState,
          webmText: recordingFinished.webmText,
          webmDisabled: recordingFinished.webmDisabled,
          lifecycle: recordingFinished.lifecycle,
        },
      },
      idle: {
        hidden: {
          frameCount: idleHidden.frameCount,
          samples: idleHidden.samples,
          ticks: idleHidden.ticks,
          lifecycle: idleHidden.lifecycle,
          statusText: idleHidden.statusText,
          statusState: idleHidden.statusState,
          downloads: idleHidden.downloads.length,
          webmText: idleHidden.webmText,
          webmDisabled: idleHidden.webmDisabled,
        },
        frozenHidden: {
          frameCount: idleFrozen.frameCount,
          samples: idleFrozen.samples,
          ticks: idleFrozen.ticks,
        },
        shown: {
          frameCount: idleShown.frameCount,
          samples: idleShown.samples,
          ticks: idleShown.ticks,
          lifecycle: idleShown.lifecycle,
          statusText: idleShown.statusText,
          statusState: idleShown.statusState,
          downloads: idleShown.downloads.length,
          webmText: idleShown.webmText,
          webmDisabled: idleShown.webmDisabled,
        },
      },
      descriptorsRestored: true,
      errors: pageErrors,
    };
  } finally {
    await page.close();
  }
}

async function inspectRuntimeHostInputs(page, label) {
  const result = await page.evaluate(() => {
    const runtime = window.__moCreativeRuntime;
    const imports = runtime?.imports;
    const ctx = runtime?.ctx;
    const canvas = runtime?.canvas;
    if (!runtime || !imports || !ctx || !canvas) {
      return { available: false };
    }
    const pack = (r, g, b, a) => r | (g << 8) | (b << 16) | (a << 24);
    const bytesEqual = (actual, expected) =>
      actual.length === expected.length &&
      expected.every((value, index) => actual[index] === value);
    const repeatPixel = (pixel, count) =>
      Array.from({ length: count }, () => pixel).flat();
    const backgroundPixel = [255, 0, 255, 255];
    const runCanvasProbe = (width, height, paint) => {
      const saved = ctx.getImageData(0, 0, width, height);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#ff00ff";
      ctx.fillRect(0, 0, width, height);
      let error = null;
      try {
        paint();
      } catch (caught) {
        error = caught?.message ?? String(caught);
      }
      const pixels = ctx.getImageData(0, 0, width, height).data;
      ctx.restore();
      ctx.putImageData(saved, 0, 0);
      return { pixels, error };
    };

    const textHandle = imports.begin_text();
    const invalidCodePoints = [
      0x110000,
      -1,
      0xd800,
      0xdbff,
      0xdc00,
      0xdfff,
      1.5,
      NaN,
      Infinity,
      -Infinity,
      "A",
    ];
    const invalidCodePointOutcomes = invalidCodePoints.map(codePoint => {
      try {
        imports.text_append(textHandle, codePoint);
        return { value: String(codePoint), threw: false };
      } catch (error) {
        return {
          value: String(codePoint),
          threw: true,
          message: error?.message ?? String(error),
        };
      }
    });
    let invalidHandleTextThrew = false;
    try {
      imports.text_append(999999999, 65);
    } catch {
      invalidHandleTextThrew = true;
    }
    const invalidOnlyWidth = imports.measure_text(
      textHandle,
      16,
      400,
      0,
      0,
      0,
      0,
    );
    let validTextThrew = false;
    try {
      imports.text_append(textHandle, 65);
      imports.text_append(textHandle, 0x4e2d);
      imports.text_append(textHandle, 0x1f600);
    } catch {
      validTextThrew = true;
    }
    const validWidth = imports.measure_text(
      textHandle,
      16,
      400,
      0,
      0,
      0,
      0,
    );
    const infinitySizeWidth = imports.measure_text(
      textHandle,
      Infinity,
      400,
      0,
      0,
      0,
      0,
    );
    const unitSizeWidth = imports.measure_text(
      textHandle,
      1,
      400,
      0,
      0,
      0,
      0,
    );
    const nanSizeWidth = imports.measure_text(
      textHandle,
      NaN,
      400,
      0,
      0,
      0,
      0,
    );
    imports.end_text(textHandle);

    const invalidColor = runCanvasProbe(2, 2, () => {
      imports.fill_rect(0, 0, 2, 2, NaN, Infinity, -Infinity, 1);
    });
    const finiteColor = runCanvasProbe(2, 2, () => {
      imports.fill_rect(0, 0, 2, 2, 2, 0.5, -1, 1);
    });

    const whiteWord = pack(255, 255, 255, 255);
    const whiteHandle = imports.begin_image(2, 2);
    imports.image_chunk(
      whiteHandle,
      0,
      whiteWord,
      whiteWord,
      whiteWord,
      whiteWord,
      whiteWord,
      whiteWord,
      whiteWord,
      whiteWord,
    );
    const invalidGeometryCases = [
      [NaN, 0, 2, 2],
      [0, Infinity, 2, 2],
      [0, 0, NaN, 2],
      [0, 0, 2, Infinity],
      [0, 0, Infinity, 2],
      [0, 0, 2, NaN],
    ];
    const invalidGeometry = runCanvasProbe(2, 2, () => {
      for (const [x, y, width, height] of invalidGeometryCases) {
        imports.draw_image(
          whiteHandle,
          x,
          y,
          width,
          height,
          1,
          0,
          0,
          0,
          0,
          0,
        );
      }
    });
    const redTint = runCanvasProbe(2, 2, () => {
      imports.draw_image(whiteHandle, 0, 0, 2, 2, 1, 1, 1, 0, 0, 1);
    });
    const invalidTint = runCanvasProbe(2, 2, () => {
      imports.draw_image(
        whiteHandle,
        0,
        0,
        2,
        2,
        1,
        1,
        NaN,
        Infinity,
        -Infinity,
        1,
      );
    });
    imports.end_image(whiteHandle);

    const localPointAvailable = typeof runtime.localPoint === "function";
    const setRect = rect => {
      canvas.getBoundingClientRect = () => rect;
    };
    const fullRect = { left: 0, top: 0, width: 960, height: 540 };
    setRect(fullRect);
    const pointResults = {
      origin: runtime.localPoint({ clientX: 0, clientY: 0 }),
      center: runtime.localPoint({ clientX: 480, clientY: 270 }),
      corner: runtime.localPoint({ clientX: 960, clientY: 540 }),
      outside: runtime.localPoint({ clientX: -96, clientY: -54 }),
      nanClientX: runtime.localPoint({ clientX: NaN, clientY: 0 }),
      infiniteClientY: runtime.localPoint({ clientX: 0, clientY: Infinity }),
      missingEvent: runtime.localPoint(undefined),
    };
    const invalidRects = {
      zeroWidth: { left: 0, top: 0, width: 0, height: 540 },
      zeroHeight: { left: 0, top: 0, width: 960, height: 0 },
      negativeWidth: { left: 0, top: 0, width: -960, height: 540 },
      negativeHeight: { left: 0, top: 0, width: 960, height: -540 },
      nanWidth: { left: 0, top: 0, width: NaN, height: 540 },
      infiniteHeight: { left: 0, top: 0, width: 960, height: Infinity },
      nanLeft: { left: NaN, top: 0, width: 960, height: 540 },
      infiniteTop: { left: 0, top: Infinity, width: 960, height: 540 },
      missingRect: null,
    };
    const invalidRectPointResults = {};
    for (const [name, rect] of Object.entries(invalidRects)) {
      setRect(rect);
      invalidRectPointResults[name] = runtime.localPoint({
        clientX: 480,
        clientY: 270,
      });
    }

    setRect({ left: 0, top: 0, width: 0, height: 540 });
    const invalidPointerDownNotPrevented = canvas.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 77,
        isPrimary: true,
        button: 0,
        clientX: 480,
        clientY: 270,
        bubbles: true,
        cancelable: true,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: 77,
        isPrimary: true,
        clientX: 480,
        clientY: 270,
        bubbles: true,
      }),
    );
    setRect(fullRect);
    const validPointerDownPrevented = !canvas.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 78,
        isPrimary: true,
        button: 0,
        clientX: 480,
        clientY: 270,
        bubbles: true,
        cancelable: true,
      }),
    );
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: 78,
        isPrimary: true,
        clientX: 480,
        clientY: 270,
        bubbles: true,
      }),
    );
    delete canvas.getBoundingClientRect;
    const restoredRect = canvas.getBoundingClientRect();
    const restoredPoint = runtime.localPoint({
      clientX: restoredRect.left + restoredRect.width / 2,
      clientY: restoredRect.top + restoredRect.height / 2,
    });

    return {
      available: true,
      text: {
        invalidCodePointOutcomes,
        invalidHandleTextThrew,
        invalidOnlyWidth,
        validTextThrew,
        validWidth,
        infinitySizeWidth,
        unitSizeWidth,
        nanSizeWidth,
      },
      colors: {
        invalidColorPixels: Array.from(invalidColor.pixels),
        invalidColorError: invalidColor.error,
        finiteColorPixels: Array.from(finiteColor.pixels),
        finiteColorError: finiteColor.error,
      },
      draw: {
        invalidGeometryPixels: Array.from(invalidGeometry.pixels),
        invalidGeometryError: invalidGeometry.error,
        redTintPixels: Array.from(redTint.pixels),
        redTintError: redTint.error,
        invalidTintPixels: Array.from(invalidTint.pixels),
        invalidTintError: invalidTint.error,
      },
      localPoint: {
        available: localPointAvailable,
        points: pointResults,
        invalidRectPoints: invalidRectPointResults,
        invalidPointerDownNotPrevented,
        validPointerDownPrevented,
        restoredRect: {
          width: restoredRect.width,
          height: restoredRect.height,
        },
        restoredPoint,
      },
    };
  });
  if (!result.available) {
    fail(`${label}: shared runtime host imports are unavailable`);
  }
  const text = result.text;
  const throwingCodePoints = text.invalidCodePointOutcomes.filter(
    outcome => outcome.threw,
  );
  if (throwingCodePoints.length > 0) {
    fail(
      `${label}: text_append threw for invalid Unicode code points: ` +
        JSON.stringify(throwingCodePoints),
    );
  }
  if (text.invalidHandleTextThrew) {
    fail(`${label}: text_append threw for an invalid handle`);
  }
  if (text.invalidOnlyWidth !== 0) {
    fail(
      `${label}: invalid Unicode code points changed the measured text: ${text.invalidOnlyWidth}`,
    );
  }
  if (
    text.validTextThrew ||
    !Number.isFinite(text.validWidth) ||
    text.validWidth <= 0
  ) {
    fail(
      `${label}: valid Unicode text did not measure: ` +
        JSON.stringify({
          threw: text.validTextThrew,
          width: text.validWidth,
        }),
    );
  }
  if (
    !Number.isFinite(text.infinitySizeWidth) ||
    Math.abs(text.infinitySizeWidth - text.unitSizeWidth) > 0.01 ||
    !Number.isFinite(text.nanSizeWidth) ||
    Math.abs(text.nanSizeWidth - text.unitSizeWidth) > 0.01
  ) {
    fail(
      `${label}: non-finite font sizes did not use the 1px fallback: ` +
        JSON.stringify({
          infinity: text.infinitySizeWidth,
          nan: text.nanSizeWidth,
          unit: text.unitSizeWidth,
        }),
    );
  }
  const backgroundPixels = repeatPixel(backgroundPixel, 4);
  const colors = result.colors;
  if (
    colors.invalidColorError !== null ||
    !bytesEqual(colors.invalidColorPixels, repeatPixel([0, 0, 0, 255], 4))
  ) {
    fail(
      `${label}: non-finite color channels did not normalize to black: ` +
        JSON.stringify(colors),
    );
  }
  if (
    colors.finiteColorError !== null ||
    !bytesEqual(colors.finiteColorPixels, repeatPixel([255, 128, 0, 255], 4))
  ) {
    fail(
      `${label}: finite color channels changed their rendered pixels: ` +
        JSON.stringify(colors),
    );
  }
  const draw = result.draw;
  if (
    draw.invalidGeometryError !== null ||
    !bytesEqual(draw.invalidGeometryPixels, backgroundPixels)
  ) {
    fail(
      `${label}: draw_image with non-finite geometry painted pixels: ` +
        JSON.stringify(draw),
    );
  }
  if (
    draw.redTintError !== null ||
    !bytesEqual(draw.redTintPixels, repeatPixel([255, 0, 0, 255], 4)) ||
    draw.invalidTintError !== null ||
    !bytesEqual(draw.invalidTintPixels, repeatPixel([0, 0, 0, 255], 4))
  ) {
    fail(
      `${label}: non-finite tint channels did not normalize to black: ` +
        JSON.stringify(draw),
    );
  }
  const local = result.localPoint;
  if (!local.available) {
    fail(`${label}: shared runtime did not expose its localPoint probe`);
  }
  const expectedPoints = [
    ["origin", [0, 0]],
    ["center", [480, 270]],
    ["corner", [960, 540]],
    ["outside", [-96, -54]],
  ];
  for (const [name, expected] of expectedPoints) {
    const actual = local.points[name];
    if (
      !Array.isArray(actual) ||
      !Number.isFinite(actual[0]) ||
      !Number.isFinite(actual[1]) ||
      Math.abs(actual[0] - expected[0]) > 0.01 ||
      Math.abs(actual[1] - expected[1]) > 0.01
    ) {
      fail(
        `${label}: localPoint mapping for ${name} was ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`,
      );
    }
  }
  for (const name of ["nanClientX", "infiniteClientY", "missingEvent"]) {
    if (local.points[name] !== null) {
      fail(
        `${label}: localPoint accepted invalid client coordinates (${name}: ${JSON.stringify(local.points[name])})`,
      );
    }
  }
  for (const [name, value] of Object.entries(local.invalidRectPoints)) {
    if (value !== null) {
      fail(
        `${label}: localPoint accepted invalid canvas rect ${name}: ${JSON.stringify(value)}`,
      );
    }
  }
  if (!local.invalidPointerDownNotPrevented) {
    fail(
      `${label}: pointerdown on a zero-size canvas was captured or prevented`,
    );
  }
  if (!local.validPointerDownPrevented) {
    fail(`${label}: pointerdown on a valid canvas was not handled`);
  }
  if (
    !Number.isFinite(local.restoredRect.width) ||
    !Number.isFinite(local.restoredRect.height) ||
    local.restoredRect.width <= 0 ||
    local.restoredRect.height <= 0 ||
    !Array.isArray(local.restoredPoint) ||
    !Number.isFinite(local.restoredPoint[0]) ||
    !Number.isFinite(local.restoredPoint[1])
  ) {
    fail(
      `${label}: restoring getBoundingClientRect broke pointer mapping: ` +
        JSON.stringify({
          rect: local.restoredRect,
          point: local.restoredPoint,
        }),
    );
  }
  return {
    invalidCodePoints: text.invalidCodePointOutcomes.length,
    invalidRectsRejected: Object.keys(local.invalidRectPoints).length,
    colorChannelsNormalized: true,
    tintChannelsNormalized: true,
  };
}

async function inspectCanvasHostBoundary(page, label) {
  const result = await page.evaluate(() => {
    const runtime = window.__moCreativeRuntime;
    const imports = runtime?.imports;
    const ctx = runtime?.ctx;
    const canvas = runtime?.canvas;
    if (!runtime || !imports || !ctx || !canvas) {
      return { available: false };
    }

    const backgroundPixel = [255, 0, 255, 255];
    const pack = (r, g, b, a) => r | (g << 8) | (b << 16) | (a << 24);
    const matrixValues = matrix => [
      matrix.a,
      matrix.b,
      matrix.c,
      matrix.d,
      matrix.e,
      matrix.f,
    ];
    const letterSpacingString = () =>
      typeof ctx.letterSpacing === "string" ? ctx.letterSpacing : "";
    const runCanvasProbe = (width, height, paint) => {
      const saved = ctx.getImageData(0, 0, width, height);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#ff00ff";
      ctx.fillRect(0, 0, width, height);
      let error = null;
      try {
        paint();
      } catch (caught) {
        error = caught?.message ?? String(caught);
      }
      const pixels = Array.from(ctx.getImageData(0, 0, width, height).data);
      ctx.restore();
      ctx.putImageData(saved, 0, 0);
      return { pixels, error };
    };

    const savedCorner = ctx.getImageData(0, 0, 4, 4);
    ctx.save();
    imports.begin_frame(1, 1);
    const baseMatrix = matrixValues(ctx.getTransform());
    ctx.putImageData(savedCorner, 0, 0);
    ctx.restore();

    ctx.save();
    const probe = { baseMatrix };
    try {
      const transform = { error: null };
      try {
        imports.set_transform(2, 0, 0, 1, 0, 0);
        transform.scaled = matrixValues(ctx.getTransform());
        imports.set_transform(NaN, 0, 0, 1, 0, 0);
        transform.afterNaN = matrixValues(ctx.getTransform());
        imports.set_transform(1e308, 0, 0, 1, 0, 0);
        transform.afterHuge = matrixValues(ctx.getTransform());
        imports.set_transform(Infinity, 0, 0, 1, 0, 0);
        transform.afterInfinity = matrixValues(ctx.getTransform());
        imports.set_transform(1.25, 0, 0, 1, 5, 7);
        transform.valid = matrixValues(ctx.getTransform());
      } catch (caught) {
        transform.error = caught?.message ?? String(caught);
      }
      probe.transform = transform;

      const stroke = { error: null };
      try {
        imports.begin_path();
        imports.stroke_path(255, 255, 255, 1, 1e308, 0, 0);
        stroke.afterHuge = ctx.lineWidth;
        imports.stroke_path(255, 255, 255, 1, Infinity, 0, 0);
        stroke.afterInfinity = ctx.lineWidth;
        imports.stroke_path(255, 255, 255, 1, 1.5, 0, 0);
        stroke.afterValid = ctx.lineWidth;
        imports.stroke_path(255, 255, 255, 1, NaN, 0, 0);
        stroke.afterNaN = ctx.lineWidth;
        imports.begin_path();
      } catch (caught) {
        stroke.error = caught?.message ?? String(caught);
      }
      probe.stroke = stroke;

      const text = { error: null };
      try {
        const handle = imports.begin_text();
        imports.text_append(handle, 65);
        text.normalWidth = imports.measure_text(handle, 16, 400, 0, 0, 0, 0);
        text.hugeFontWidth = imports.measure_text(
          handle,
          1e308,
          400,
          0,
          0,
          0,
          0,
        );
        text.hugeFontFont = ctx.font;
        text.hugeFontMetrics = [
          imports.measure_text(handle, 1e308, 400, 0, 0, 0, 1),
          imports.measure_text(handle, 1e308, 400, 0, 0, 0, 2),
          imports.measure_text(handle, 1e308, 400, 0, 0, 0, 3),
        ];
        text.hugeSpacingWidth = imports.measure_text(
          handle,
          16,
          400,
          0,
          0,
          1e308,
          0,
        );
        text.hugeSpacingValue = letterSpacingString();
        text.hugeBothWidth = imports.measure_text(
          handle,
          1e308,
          400,
          0,
          0,
          1e308,
          0,
        );
        text.infinityWidth = imports.measure_text(
          handle,
          Infinity,
          400,
          0,
          0,
          Infinity,
          0,
        );
        text.afterNormalWidth = imports.measure_text(
          handle,
          16,
          400,
          0,
          0,
          0,
          0,
        );
        text.afterFont = ctx.font;
        text.afterSpacing = letterSpacingString();
        imports.end_text(handle);
        const incrementalHandle = imports.begin_text();
        imports.text_append(incrementalHandle, 65);
        text.incrementalPrefixWidth = imports.measure_text(
          incrementalHandle,
          16,
          400,
          0,
          0,
          0,
          0,
        );
        imports.text_append(incrementalHandle, 66);
        text.incrementalExtendedWidth = imports.measure_text(
          incrementalHandle,
          16,
          400,
          0,
          0,
          0,
          0,
        );
        imports.end_text(incrementalHandle);
        const freshHandle = imports.begin_text();
        imports.text_append(freshHandle, 65);
        imports.text_append(freshHandle, 66);
        text.freshExtendedWidth = imports.measure_text(
          freshHandle,
          16,
          400,
          0,
          0,
          0,
          0,
        );
        imports.end_text(freshHandle);
      } catch (caught) {
        text.error = caught?.message ?? String(caught);
      }
      probe.text = text;

      const geometry = {};
      geometry.invalidFillRect = runCanvasProbe(4, 4, () => {
        for (const [x, y, width, height] of [
          [NaN, 0, 4, 4],
          [0, Infinity, 4, 4],
          [0, 0, NaN, 4],
          [0, 0, 4, Infinity],
          [1e308, 0, 4, 4],
          [-1e308, 0, 4, 4],
          [0, 0, 1e308, 4],
          [0, 0, 4, -1e308],
        ]) {
          imports.fill_rect(x, y, width, height, 255, 255, 255, 1);
        }
      });
      geometry.validFillRect = runCanvasProbe(4, 4, () => {
        imports.fill_rect(1, 1, 2, 2, 255, 255, 255, 1);
      });
      geometry.invalidClearRect = runCanvasProbe(4, 4, () => {
        imports.fill_rect(0, 0, 4, 4, 255, 255, 255, 1);
        for (const [x, y, width, height] of [
          [NaN, 0, 4, 4],
          [0, Infinity, 4, 4],
          [0, 0, NaN, 4],
          [0, 0, 4, Infinity],
          [1e308, 0, 4, 4],
          [0, 0, 1e308, 4],
        ]) {
          imports.clear_rect(x, y, width, height);
        }
      });
      geometry.validClearRect = runCanvasProbe(4, 4, () => {
        imports.fill_rect(1, 1, 2, 2, 255, 255, 255, 1);
        imports.clear_rect(1, 1, 1, 1);
      });
      geometry.invalidRoundedRect = runCanvasProbe(4, 4, () => {
        imports.fill_rounded_rect(0, 0, 4, 4, Infinity, 255, 255, 255, 1);
        imports.fill_rounded_rect(0, 0, 4, 4, NaN, 255, 255, 255, 1);
        imports.fill_rounded_rect(NaN, 0, 4, 4, 1, 255, 255, 255, 1);
        imports.fill_rounded_rect(0, 0, Infinity, 4, 1, 255, 255, 255, 1);
        imports.stroke_rounded_rect(
          0,
          0,
          4,
          4,
          Infinity,
          2,
          255,
          255,
          255,
          1,
        );
        imports.stroke_rounded_rect(
          0,
          0,
          4,
          4,
          NaN,
          2,
          255,
          255,
          255,
          1,
        );
      });
      geometry.validRoundedRect = runCanvasProbe(4, 4, () => {
        imports.fill_rounded_rect(0, 0, 4, 4, 0, 255, 255, 255, 1);
      });
      geometry.invalidPathFill = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 0);
        imports.path_line_to(NaN, 2);
        imports.path_line_to(4, 2);
        imports.path_line_to(4, 4);
        imports.path_line_to(0, 4);
        imports.path_close();
        imports.fill_path(255, 255, 255, 1);
      });
      geometry.validPathFill = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 0);
        imports.path_line_to(4, 0);
        imports.path_line_to(4, 4);
        imports.path_line_to(0, 4);
        imports.path_close();
        imports.fill_path(255, 255, 255, 1);
      });
      geometry.invalidPathStroke = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 2);
        imports.path_line_to(Infinity, 2);
        imports.path_line_to(4, 2);
        imports.stroke_path(255, 255, 255, 1, 2, 0, 0);
      });
      geometry.validPathStroke = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 2);
        imports.path_line_to(4, 2);
        imports.stroke_path(255, 255, 255, 1, 2, 0, 0);
      });
      geometry.invalidClipPath = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 0);
        imports.path_line_to(4, 0);
        imports.path_line_to(4, 4);
        imports.path_line_to(NaN, 4);
        imports.path_line_to(0, 4);
        imports.path_close();
        imports.clip_path();
        imports.fill_rect(0, 0, 4, 4, 255, 255, 255, 1);
        imports.clip_end();
      });
      geometry.validClipPath = runCanvasProbe(4, 4, () => {
        imports.begin_path();
        imports.path_move_to(0, 0);
        imports.path_line_to(4, 0);
        imports.path_line_to(4, 4);
        imports.path_line_to(0, 4);
        imports.path_close();
        imports.clip_path();
        imports.fill_rect(0, 0, 4, 4, 255, 255, 255, 1);
        imports.clip_end();
      });

      const whiteWord = pack(255, 255, 255, 255);
      const imageHandle = imports.begin_image(2, 2);
      imports.image_chunk(
        imageHandle,
        0,
        whiteWord,
        whiteWord,
        whiteWord,
        whiteWord,
        whiteWord,
        whiteWord,
        whiteWord,
        whiteWord,
      );
      geometry.validImageDraw = runCanvasProbe(4, 4, () => {
        imports.draw_image(imageHandle, 0, 0, 2, 2, 1, 0, 0, 0, 0, 0);
      });
      geometry.invalidImageDraw = runCanvasProbe(4, 4, () => {
        for (const [x, y, width, height] of [
          [NaN, 0, 2, 2],
          [0, Infinity, 2, 2],
          [0, 0, 2, Infinity],
          [1e308, 0, 2, 2],
          [0, 0, 1e308, 2],
          [-1e308, 0, 2, 2],
        ]) {
          imports.draw_image(imageHandle, x, y, width, height, 1, 0, 0, 0, 0, 0);
        }
      });
      imports.end_image(imageHandle);

      geometry.validFillText = runCanvasProbe(16, 16, () => {
        const handle = imports.begin_text();
        imports.text_append(handle, 65);
        imports.fill_text(
          handle,
          2,
          2,
          255,
          255,
          255,
          1,
          16,
          700,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          1,
          0,
        );
      });
      geometry.invalidFillTextCoords = runCanvasProbe(16, 16, () => {
        for (const [x, y] of [
          [NaN, 2],
          [2, NaN],
          [Infinity, 2],
          [2, Infinity],
          [1e308, 2],
          [2, -1e308],
        ]) {
          const handle = imports.begin_text();
          imports.text_append(handle, 65);
          imports.fill_text(
            handle,
            x,
            y,
            255,
            255,
            255,
            1,
            16,
            400,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
          );
        }
      });

      const fillTextStyles = {};
      geometry.fillTextStyle = runCanvasProbe(16, 16, () => {
        const handle = imports.begin_text();
        imports.text_append(handle, 65);
        imports.fill_text(
          handle,
          2,
          14,
          255,
          255,
          255,
          1,
          16,
          NaN,
          0,
          0,
          999,
          999,
          1,
          255,
          255,
          255,
          1,
          Infinity,
          1e308,
        );
        fillTextStyles.font = ctx.font;
        fillTextStyles.lineWidth = ctx.lineWidth;
        fillTextStyles.textAlign = ctx.textAlign;
        fillTextStyles.textBaseline = ctx.textBaseline;
        fillTextStyles.letterSpacing = letterSpacingString();
      });
      probe.geometry = geometry;
      probe.fillTextStyles = fillTextStyles;

      const beginFrame = { error: null };
      const savedFrame = ctx.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      try {
        imports.begin_frame(NaN, Infinity);
        beginFrame.afterNanInfinity = matrixValues(ctx.getTransform());
        imports.begin_frame(-1, 0);
        beginFrame.afterNegativeZero = matrixValues(ctx.getTransform());
        imports.begin_frame(1e308, 1e308);
        beginFrame.afterHuge = matrixValues(ctx.getTransform());
      } catch (caught) {
        beginFrame.error = caught?.message ?? String(caught);
      } finally {
        ctx.putImageData(savedFrame, 0, 0);
      }
      probe.beginFrame = beginFrame;
    } finally {
      imports.begin_path();
      ctx.restore();
    }

    return { available: true, ...probe };
  });
  if (!result.available) {
    fail(`${label}: shared runtime Canvas host boundary is unavailable`);
  }

  const base = result.baseMatrix;
  const dpr = base[0];
  if (
    !Array.isArray(base) ||
    !Number.isFinite(dpr) ||
    dpr < 1 ||
    dpr > 2 ||
    base[1] !== 0 ||
    base[2] !== 0 ||
    base[3] !== dpr ||
    base[4] !== 0 ||
    base[5] !== 0
  ) {
    fail(
      `${label}: shared runtime base transform was unexpected: ${JSON.stringify(base)}`,
    );
  }
  const expectedBase = [dpr, 0, 0, dpr, 0, 0];
  const matrixClose = (actual, expected) =>
    Array.isArray(actual) &&
    actual.length === expected.length &&
    actual.every(
      (value, index) =>
        Number.isFinite(value) && Math.abs(value - expected[index]) <= 0.001,
    );
  const transform = result.transform;
  if (transform.error !== null) {
    fail(`${label}: set_transform probe threw: ${transform.error}`);
  }
  if (!matrixClose(transform.scaled, [2 * dpr, 0, 0, dpr, 0, 0])) {
    fail(
      `${label}: finite set_transform scale changed: ${JSON.stringify(transform.scaled)}`,
    );
  }
  for (const [name, matrix] of [
    ["NaN", transform.afterNaN],
    ["1e308", transform.afterHuge],
    ["Infinity", transform.afterInfinity],
  ]) {
    if (!matrixClose(matrix, expectedBase)) {
      fail(
        `${label}: invalid set_transform(${name}) was not reset to the base transform: ${JSON.stringify(matrix)}`,
      );
    }
  }
  if (!matrixClose(transform.valid, [1.25 * dpr, 0, 0, dpr, 5 * dpr, 7 * dpr])) {
    fail(
      `${label}: finite set_transform changed normal rendering: ${JSON.stringify(transform.valid)}`,
    );
  }

  const stroke = result.stroke;
  if (stroke.error !== null) {
    fail(`${label}: stroke style probe threw: ${stroke.error}`);
  }
  if (
    !Number.isFinite(stroke.afterHuge) ||
    stroke.afterHuge <= 0 ||
    stroke.afterHuge > 10_000
  ) {
    fail(
      `${label}: huge finite stroke width was not bounded: ${stroke.afterHuge}`,
    );
  }
  if (stroke.afterInfinity !== 1) {
    fail(
      `${label}: non-finite stroke width retained stale lineWidth: ${stroke.afterInfinity}`,
    );
  }
  if (
    !Number.isFinite(stroke.afterValid) ||
    Math.abs(stroke.afterValid - 1.5) > 0.001
  ) {
    fail(
      `${label}: finite stroke width changed normal rendering: ${stroke.afterValid}`,
    );
  }
  if (stroke.afterNaN !== 1) {
    fail(
      `${label}: NaN stroke width retained stale lineWidth: ${stroke.afterNaN}`,
    );
  }

  const parseCanvasPx = value => {
    if (value === "") {
      return 0;
    }
    if (typeof value !== "string" || /NaN|Infinity/i.test(value)) {
      return null;
    }
    const match = value.match(
      /([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)px/i,
    );
    if (!match) {
      return null;
    }
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const text = result.text;
  if (text.error !== null) {
    fail(`${label}: text metrics probe threw: ${text.error}`);
  }
  if (
    !Number.isFinite(text.normalWidth) ||
    text.normalWidth <= 0 ||
    !Number.isFinite(text.afterNormalWidth) ||
    Math.abs(text.afterNormalWidth - text.normalWidth) > 0.01
  ) {
    fail(
      `${label}: normal text measurement changed: ` +
        JSON.stringify({
          normal: text.normalWidth,
          after: text.afterNormalWidth,
        }),
    );
  }
  for (const [name, width] of [
    ["huge font", text.hugeFontWidth],
    ["huge letter spacing", text.hugeSpacingWidth],
    ["huge font and spacing", text.hugeBothWidth],
    ["Infinity font and spacing", text.infinityWidth],
  ]) {
    if (!Number.isFinite(width) || width < 0 || width >= 5000) {
      fail(
        `${label}: ${name} produced an unbounded text width: ${width}`,
      );
    }
  }
  for (const [index, metric] of text.hugeFontMetrics.entries()) {
    if (!Number.isFinite(metric) || metric < 0 || metric >= 5000) {
      fail(
        `${label}: huge font metric ${index + 1} was unbounded: ${metric}`,
      );
    }
  }
  const hugeFontSize = parseCanvasPx(text.hugeFontFont);
  if (
    hugeFontSize === null ||
    hugeFontSize < 1 ||
    hugeFontSize > 4096
  ) {
    fail(
      `${label}: huge font size was not bounded in ctx.font: ${JSON.stringify(text.hugeFontFont)}`,
    );
  }
  const hugeSpacing = parseCanvasPx(text.hugeSpacingValue);
  if (
    hugeSpacing === null ||
    Math.abs(hugeSpacing) > 4096
  ) {
    fail(
      `${label}: huge letter spacing was not bounded: ${JSON.stringify(text.hugeSpacingValue)}`,
    );
  }
  const afterFontSize = parseCanvasPx(text.afterFont);
  if (
    afterFontSize === null ||
    Math.abs(afterFontSize - 16) > 0.01
  ) {
    fail(
      `${label}: normal font size was not restored after huge text: ${JSON.stringify(text.afterFont)}`,
    );
  }
  const afterSpacing = parseCanvasPx(text.afterSpacing);
  if (afterSpacing === null || Math.abs(afterSpacing) > 0.01) {
    fail(
      `${label}: normal letter spacing was not restored after huge text: ${JSON.stringify(text.afterSpacing)}`,
    );
  }
  if (
    !Number.isFinite(text.incrementalPrefixWidth) ||
    text.incrementalPrefixWidth <= 0 ||
    !Number.isFinite(text.incrementalExtendedWidth) ||
    text.incrementalExtendedWidth <= text.incrementalPrefixWidth ||
    !Number.isFinite(text.freshExtendedWidth) ||
    Math.abs(text.incrementalExtendedWidth - text.freshExtendedWidth) > 0.01
  ) {
    fail(
      `${label}: incremental text handle append changed measured width: ` +
        JSON.stringify({
          prefix: text.incrementalPrefixWidth,
          extended: text.incrementalExtendedWidth,
          fresh: text.freshExtendedWidth,
        }),
    );
  }

  const backgroundFor = pixelCount => repeatPixel(backgroundPixel, pixelCount);
  const whiteFor = pixelCount => repeatPixel([255, 255, 255, 255], pixelCount);
  const whitePixel = [255, 255, 255, 255];
  const blackPixel = [0, 0, 0, 255];
  const pixelAt = (pixels, width, x, y) => {
    const offset = (y * width + x) * 4;
    return [
      pixels[offset],
      pixels[offset + 1],
      pixels[offset + 2],
      pixels[offset + 3],
    ];
  };
  const pixelsEqual = (actual, expected) =>
    Array.isArray(actual) && bytesEqual(actual, expected);
  const countNonBackground = pixels => {
    let count = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (
        pixels[index] !== backgroundPixel[0] ||
        pixels[index + 1] !== backgroundPixel[1] ||
        pixels[index + 2] !== backgroundPixel[2] ||
        pixels[index + 3] !== backgroundPixel[3]
      ) {
        count += 1;
      }
    }
    return count;
  };
  const assertCanvasProbe = (name, probeResult, expected) => {
    if (probeResult.error !== null) {
      fail(`${label}: ${name} threw: ${probeResult.error}`);
    }
    if (!pixelsEqual(probeResult.pixels, expected)) {
      fail(
        `${label}: ${name} changed the probe canvas: ${JSON.stringify(probeResult.pixels)}`,
      );
    }
  };

  const geometry = result.geometry;
  assertCanvasProbe(
    "invalid fill_rect geometry",
    geometry.invalidFillRect,
    backgroundFor(16),
  );
  if (
    geometry.validFillRect.error !== null ||
    geometry.validFillRect.pixels.length !== 64 ||
    countNonBackground(geometry.validFillRect.pixels) !== 4 ||
    !bytesEqual(pixelAt(geometry.validFillRect.pixels, 4, 1, 1), whitePixel) ||
    !bytesEqual(pixelAt(geometry.validFillRect.pixels, 4, 0, 0), backgroundPixel)
  ) {
    fail(
      `${label}: finite fill_rect did not paint the expected pixels: ${JSON.stringify(geometry.validFillRect)}`,
    );
  }
  assertCanvasProbe(
    "invalid clear_rect geometry",
    geometry.invalidClearRect,
    whiteFor(16),
  );
  if (
    geometry.validClearRect.error !== null ||
    !bytesEqual(pixelAt(geometry.validClearRect.pixels, 4, 1, 1), blackPixel) ||
    !bytesEqual(pixelAt(geometry.validClearRect.pixels, 4, 2, 1), whitePixel) ||
    !bytesEqual(pixelAt(geometry.validClearRect.pixels, 4, 1, 2), whitePixel) ||
    !bytesEqual(pixelAt(geometry.validClearRect.pixels, 4, 2, 2), whitePixel) ||
    !bytesEqual(pixelAt(geometry.validClearRect.pixels, 4, 0, 0), backgroundPixel)
  ) {
    fail(
      `${label}: finite clear_rect did not clear the expected pixel: ${JSON.stringify(geometry.validClearRect)}`,
    );
  }
  assertCanvasProbe(
    "invalid rounded rectangle geometry",
    geometry.invalidRoundedRect,
    backgroundFor(16),
  );
  assertCanvasProbe(
    "valid rounded rectangle paint",
    geometry.validRoundedRect,
    whiteFor(16),
  );
  assertCanvasProbe(
    "invalid path fill",
    geometry.invalidPathFill,
    backgroundFor(16),
  );
  assertCanvasProbe(
    "valid path fill",
    geometry.validPathFill,
    whiteFor(16),
  );
  assertCanvasProbe(
    "invalid path stroke",
    geometry.invalidPathStroke,
    backgroundFor(16),
  );
  if (
    geometry.validPathStroke.error !== null ||
    countNonBackground(geometry.validPathStroke.pixels) < 4
  ) {
    fail(
      `${label}: finite path stroke did not paint: ${JSON.stringify(geometry.validPathStroke)}`,
    );
  }
  assertCanvasProbe(
    "invalid clipped path",
    geometry.invalidClipPath,
    backgroundFor(16),
  );
  assertCanvasProbe(
    "valid clipped path",
    geometry.validClipPath,
    whiteFor(16),
  );
  if (
    geometry.validImageDraw.error !== null ||
    geometry.validImageDraw.pixels.length !== 64 ||
    countNonBackground(geometry.validImageDraw.pixels) !== 4 ||
    !bytesEqual(pixelAt(geometry.validImageDraw.pixels, 4, 1, 1), whitePixel) ||
    !bytesEqual(
      pixelAt(geometry.validImageDraw.pixels, 4, 3, 3),
      backgroundPixel,
    )
  ) {
    fail(
      `${label}: finite draw_image did not paint the expected pixels: ${JSON.stringify(geometry.validImageDraw)}`,
    );
  }
  assertCanvasProbe(
    "invalid draw_image geometry",
    geometry.invalidImageDraw,
    backgroundFor(16),
  );
  if (
    geometry.validFillText.error !== null ||
    countNonBackground(geometry.validFillText.pixels) === 0
  ) {
    fail(
      `${label}: finite fill_text did not paint: ${JSON.stringify(geometry.validFillText)}`,
    );
  }
  assertCanvasProbe(
    "invalid fill_text coordinates",
    geometry.invalidFillTextCoords,
    backgroundFor(256),
  );

  const fillTextStyles = result.fillTextStyles;
  if (
    geometry.fillTextStyle.error !== null ||
    countNonBackground(geometry.fillTextStyle.pixels) === 0
  ) {
    fail(
      `${label}: fill_text with invalid style options threw or did not paint: ${JSON.stringify(geometry.fillTextStyle)}`,
    );
  }
  const fillTextSize = parseCanvasPx(fillTextStyles.font);
  if (fillTextSize === null || fillTextSize < 1 || fillTextSize > 4096) {
    fail(
      `${label}: fill_text font size was not bounded: ${JSON.stringify(fillTextStyles.font)}`,
    );
  }
  if (
    !Number.isFinite(fillTextStyles.lineWidth) ||
    fillTextStyles.lineWidth <= 0 ||
    fillTextStyles.lineWidth > 10_000 ||
    Math.abs(fillTextStyles.lineWidth - 1) > 0.001
  ) {
    fail(
      `${label}: fill_text stroke width retained stale or unbounded value: ${fillTextStyles.lineWidth}`,
    );
  }
  if (fillTextStyles.textAlign !== "left") {
    fail(
      `${label}: fill_text invalid horizontal alignment did not fall back to left: ${JSON.stringify(fillTextStyles.textAlign)}`,
    );
  }
  if (fillTextStyles.textBaseline !== "alphabetic") {
    fail(
      `${label}: fill_text invalid vertical alignment did not fall back to alphabetic: ${JSON.stringify(fillTextStyles.textBaseline)}`,
    );
  }
  const fillTextSpacing = parseCanvasPx(fillTextStyles.letterSpacing);
  if (fillTextSpacing === null || Math.abs(fillTextSpacing) > 4096) {
    fail(
      `${label}: fill_text letter spacing was not bounded: ${JSON.stringify(fillTextStyles.letterSpacing)}`,
    );
  }

  const beginFrame = result.beginFrame;
  if (beginFrame.error !== null) {
    fail(`${label}: invalid begin_frame threw: ${beginFrame.error}`);
  }
  for (const [name, matrix] of [
    ["NaN/Infinity", beginFrame.afterNanInfinity],
    ["negative/zero", beginFrame.afterNegativeZero],
    ["1e308", beginFrame.afterHuge],
  ]) {
    if (!matrixClose(matrix, expectedBase)) {
      fail(
        `${label}: begin_frame(${name}) did not reset to the base transform: ${JSON.stringify(matrix)}`,
      );
    }
  }

  return {
    transformReset: true,
    strokeWidthBounded: true,
    textMetricsBounded: true,
    invalidGeometryCasesRejected: 35,
    invalidTextCoordinatesRejected: 6,
    fillTextGuards: true,
    beginFrameGuarded: true,
  };
}

async function inspectVideoPlayer(page, label) {
  const pageErrors = [];
  const onPageError = error => pageErrors.push(error.message);
  page.on("pageerror", onPageError);
  const readVideoLifecycle = () =>
    page.evaluate(() => {
      const video = document.querySelector("#video-source");
      const playToggle = document.querySelector("#play-toggle");
      const status = document.querySelector("#video-status");
      const gate = document.querySelector("#autoplay-gate");
      return {
        state: window.__videoPlayerState ?? null,
        paused: video?.paused ?? true,
        readyState: video?.readyState ?? 0,
        currentTime: video?.currentTime ?? 0,
        src: video?.currentSrc ?? video?.src ?? "",
        frameCount: window.__videoPlayerFrameCount ?? 0,
        perf: window.__videoPlayerPerfStats
          ? { ...window.__videoPlayerPerfStats }
          : null,
        ticks: window.__moCreativeRuntimeTickCount ?? 0,
        playText: playToggle?.textContent?.trim() ?? "",
        playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
        status: status?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        gateHidden: Boolean(gate?.hidden),
      };
    });
  const mockVideoVisibility = hidden =>
    page.evaluate(hiddenValue => {
      window.__videoLifecycleVisibilityDescriptors ??= {
        hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
        visibilityState: Object.getOwnPropertyDescriptor(
          document,
          "visibilityState",
        ),
      };
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => hiddenValue,
      });
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hiddenValue ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const restoreVisibility = () =>
    page.evaluate(() => {
      const descriptors = window.__videoLifecycleVisibilityDescriptors;
      for (const key of ["hidden", "visibilityState"]) {
        const descriptor = descriptors?.[key];
        if (descriptor) {
          Object.defineProperty(document, key, descriptor);
        } else {
          delete document[key];
        }
      }
      delete window.__videoLifecycleVisibilityDescriptors;
      document.dispatchEvent(new Event("visibilitychange"));
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
      };
    });
  const ui = await page.evaluate(() => {
    const video = document.querySelector("#video-source");
    const sourceLabel = document.querySelector("#video-source-label");
    const playToggle = document.querySelector("#play-toggle");
    const seek = document.querySelector("#seek");
    const loopToggle = document.querySelector("#loop-toggle");
    const exportStatus = document.querySelector("#export-status");
    const pngButton = document.querySelector("#export-png");
    const webmButton = document.querySelector("#export-webm");
    const failure = document.querySelector("#failure");
    const seekStyle = seek ? getComputedStyle(seek) : null;
    return {
      hasVideo: video instanceof HTMLVideoElement,
      readyState: video?.readyState ?? -1,
      networkState: video?.networkState ?? -1,
      src: video?.currentSrc ?? video?.src ?? "",
      muted: Boolean(video?.muted),
      playsInline: Boolean(video?.playsInline),
      loop: Boolean(video?.loop),
      duration: Number.isFinite(video?.duration) ? video.duration : 0,
      currentTime: video?.currentTime ?? 0,
      videoWidth: video?.videoWidth ?? 0,
      videoHeight: video?.videoHeight ?? 0,
      error: video?.error
        ? { code: video.error.code, message: video.error.message ?? "" }
        : null,
      failureVisible: Boolean(failure && !failure.hidden),
      sourceLabel: sourceLabel?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      playText: playToggle?.textContent?.trim() ?? "",
      playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
      seekLabel: seek?.getAttribute("aria-label") ?? "",
      seekDisabled: Boolean(seek?.disabled),
      seekDisplay: seekStyle?.display ?? "",
      seekMax: Number(seek?.max ?? 0),
      loopLabel: loopToggle?.closest("label")?.textContent?.trim() ?? "",
      loopChecked: Boolean(loopToggle?.checked),
      exportStatus: exportStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      pngDisabled: Boolean(pngButton?.disabled),
      webmDisabled: Boolean(webmButton?.disabled),
      support: window.__videoPlayerExportSupport ?? null,
      frameCount: window.__videoPlayerFrameCount ?? 0,
      perf: window.__videoPlayerPerfStats
        ? { ...window.__videoPlayerPerfStats }
        : null,
    };
  });
  if (!ui.hasVideo) {
    fail(`${label}: hidden source video is missing`);
  }
  if (ui.readyState < 2) {
    fail(`${label}: video.readyState is ${ui.readyState}, expected at least 2`);
  }
  if (!ui.src.endsWith("/assets/sample.webm")) {
    fail(`${label}: unexpected video source ${ui.src}`);
  }
  if (!ui.muted || !ui.playsInline || !ui.loop) {
    fail(`${label}: source video must be muted, playsInline, and looping`);
  }
  if (ui.error) {
    fail(`${label}: video decode error ${JSON.stringify(ui.error)}`);
  }
  if (ui.failureVisible) {
    fail(`${label}: video failure overlay is visible`);
  }
  if (ui.videoWidth <= 0 || ui.videoHeight <= 0 || ui.duration <= 0) {
    fail(`${label}: video metadata is incomplete`);
  }
  if (!ui.sourceLabel.toLowerCase().includes("video") ||
      !ui.sourceLabel.toLowerCase().includes("p5.image")) {
    fail(`${label}: host video decode label is missing`);
  }
  if (!ui.playText || !["播放", "暂停"].includes(ui.playText)) {
    fail(`${label}: play/pause control is missing or has unexpected text`);
  }
  if (!ui.seekLabel || ui.seekDisabled || ui.seekDisplay === "none") {
    fail(`${label}: seek slider is missing, unnamed, or disabled`);
  }
  if (ui.seekMax <= 1) {
    fail(`${label}: seek slider has no usable duration`);
  }
  if (!ui.loopLabel.includes("循环") || !ui.loopChecked) {
    fail(`${label}: loop control is missing or not checked`);
  }
  if (!ui.support || typeof ui.support.png !== "boolean" || typeof ui.support.webm !== "boolean") {
    fail(`${label}: export capability detection was not published`);
  }
  if (!ui.exportStatus.includes("PNG")) {
    fail(`${label}: export status does not report PNG capability`);
  }
  if (ui.pngDisabled === ui.support.png) {
    fail(`${label}: PNG button state does not match capability detection`);
  }
  if (ui.webmDisabled === ui.support.webm) {
    fail(`${label}: WebM button state does not match capability detection`);
  }
  if (!ui.support.webm && !ui.support.reason) {
    fail(`${label}: WebM unsupported state has no explicit reason`);
  }
  if (ui.frameCount < 1) {
    fail(`${label}: no decoded video frame reached MoonBit`);
  }
  if (!ui.perf || ui.perf.samples < 1) {
    fail(`${label}: video frame timing samples are missing`);
  }
  if (
    !Number.isFinite(ui.perf.averageTotalMs) ||
    ui.perf.averageTotalMs >= 25
  ) {
    fail(
      `${label}: video capture/upload averaged ` +
        `${ui.perf.averageTotalMs.toFixed(2)}ms, above the 25ms budget`,
    );
  }

  const startedPlaying = ui.playPressed === "true";
  await page.locator("#play-toggle").click();
  await page.waitForTimeout(120);
  if (startedPlaying) {
    const pausedAt = await page.locator("#play-toggle").getAttribute("aria-pressed");
    if (pausedAt !== "false") {
      fail(`${label}: play/pause control did not pause`);
    }
    await page.locator("#play-toggle").click();
  }
  const before = await page.evaluate(
    () => document.querySelector("#video-source")?.currentTime ?? 0,
  );
  await page.waitForFunction(
    previous => {
      const video = document.querySelector("#video-source");
      return video && video.currentTime > previous + 0.05;
    },
    before,
    { timeout: 8_000 },
  );
  const afterPlay = await page.evaluate(() => ({
    currentTime: document.querySelector("#video-source")?.currentTime ?? 0,
    pressed: document.querySelector("#play-toggle")?.getAttribute("aria-pressed"),
    frameCount: window.__videoPlayerFrameCount ?? 0,
    perf: window.__videoPlayerPerfStats
      ? { ...window.__videoPlayerPerfStats }
      : null,
  }));
  if (afterPlay.pressed !== "true") {
    fail(`${label}: play control does not report playing state`);
  }
  if (afterPlay.frameCount <= ui.frameCount) {
    fail(
      `${label}: playback did not upload new decoded frames ` +
        `(${ui.frameCount} -> ${afterPlay.frameCount})`,
    );
  }
  if (afterPlay.perf?.averageTotalMs >= 25) {
    fail(
      `${label}: video capture/upload timing is above the 25ms budget during playback: ` +
        JSON.stringify(afterPlay.perf),
    );
  }

  await page.locator("#play-toggle").click();
  await page.waitForTimeout(80);
  const seekTarget = Math.min(2.4, Math.max(0.2, ui.duration * 0.6));
  await page.evaluate(target => {
    const seek = document.querySelector("#seek");
    seek.value = String(target);
    seek.dispatchEvent(new Event("input", { bubbles: true }));
  }, seekTarget);
  await page.waitForFunction(
    target => {
      const video = document.querySelector("#video-source");
      return video && Math.abs(video.currentTime - target) < 0.35;
    },
    seekTarget,
    { timeout: 5_000 },
  );
  const mediaClockGuard = await page.evaluate(() => {
    const api = window.__moCreativeRuntime?.exports;
    if (!api?.runtime_set_media_time || !api?.runtime_frame_begin) {
      return null;
    }
    const probe = value => {
      api.runtime_set_media_time(value);
      api.runtime_frame_begin(1, 1);
      api.runtime_frame_chunk(0, 0xff0000ff, 0, 0, 0, 0, 0, 0, 0);
      api.runtime_frame_end();
      return api.runtime_media_time_ms?.();
    };
    return {
      positiveInfinity: probe(Number.POSITIVE_INFINITY),
      negativeInfinity: probe(Number.NEGATIVE_INFINITY),
      nan: probe(Number.NaN),
      negative: probe(-500),
      finite: probe(321.5),
      lastFrameOk: api.runtime_last_frame_ok?.() ?? -1,
    };
  });
  if (
    !mediaClockGuard ||
    mediaClockGuard.positiveInfinity !== 0 ||
    mediaClockGuard.negativeInfinity !== 0 ||
    mediaClockGuard.nan !== 0 ||
    mediaClockGuard.negative !== 0 ||
    mediaClockGuard.finite !== 321.5 ||
    mediaClockGuard.lastFrameOk !== 1
  ) {
    fail(
      `${label}: non-finite media clock guard failed: ` +
        JSON.stringify(mediaClockGuard),
    );
  }
  const chunkUpload = await inspectToyChunkUpload(page, label);
  const wordUpload = {
    ok: chunkUpload.partial.ok && chunkUpload.boundary.ok,
    error: chunkUpload.partial.error,
    frameDelta: chunkUpload.partial.frameDelta,
    pixel:
      chunkUpload.partial.mismatchCount === 0
        ? chunkUpload.partial.expected
        : chunkUpload.partial.firstMismatch?.pixel ?? [],
    expected: chunkUpload.partial.expected,
    partial: chunkUpload.partial,
    boundary: chunkUpload.boundary,
  };
  if (
    !wordUpload ||
    !wordUpload.ok ||
    wordUpload.error !== 0 ||
    wordUpload.frameDelta !== 1 ||
    wordUpload.pixel.join(",") !== wordUpload.expected.join(",")
  ) {
    fail(
      `${label}: typed word upload did not preserve the RGBA channel order: ` +
        JSON.stringify(wordUpload),
    );
  }

  await page.locator("#play-toggle").click();
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      const status = document.querySelector("#video-status");
      return (
        video?.paused === false &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false &&
        document.querySelector("#autoplay-gate")?.hidden === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "true" &&
        (status?.textContent ?? "").includes("正在播放")
      );
    },
    null,
    { timeout: 8_000 },
  );
  const playingStart = await readVideoLifecycle();
  await page.waitForFunction(
    counts => {
      return (
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks
      );
    },
    { frameCount: playingStart.frameCount, ticks: playingStart.ticks },
    { timeout: 8_000 },
  );
  const playingUi = await readVideoLifecycle();
  if (
    playingUi.paused !== false ||
    playingUi.state?.lifecycleHidden !== false ||
    playingUi.state?.lifecyclePaused !== false ||
    playingUi.state?.resumeAfterLifecycle !== false ||
    playingUi.playPressed !== "true" ||
    !playingUi.status.includes("正在播放") ||
    playingUi.frameCount <= playingStart.frameCount ||
    playingUi.ticks <= playingStart.ticks
  ) {
    fail(
      `${label}: video lifecycle did not start playback cleanly: ` +
        JSON.stringify({ playingStart, playingUi }),
    );
  }

  await mockVideoVisibility(true);
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      return (
        video?.paused === true &&
        state?.lifecycleHidden === true &&
        state?.lifecyclePaused === true &&
        state?.resumeAfterLifecycle === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false"
      );
    },
    null,
    { timeout: 8_000 },
  );
  const hiddenUi = await readVideoLifecycle();
  if (
    hiddenUi.paused !== true ||
    hiddenUi.state?.lifecycleHidden !== true ||
    hiddenUi.state?.lifecyclePaused !== true ||
    hiddenUi.state?.resumeAfterLifecycle !== true ||
    hiddenUi.playPressed !== "false" ||
    !hiddenUi.status.includes("已挂起") ||
    !hiddenUi.status.includes("hidden") ||
    hiddenUi.status.includes("正在播放")
  ) {
    fail(
      `${label}: hiding the page did not suspend video playback: ` +
        JSON.stringify(hiddenUi),
    );
  }
  const hiddenCounts = {
    frameCount: hiddenUi.frameCount,
    samples: hiddenUi.perf?.samples ?? 0,
    ticks: hiddenUi.ticks,
  };
  await page.waitForTimeout(260);
  const hiddenAfterWait = await readVideoLifecycle();
  if (
    hiddenAfterWait.paused !== true ||
    hiddenAfterWait.state?.lifecycleHidden !== true ||
    hiddenAfterWait.frameCount !== hiddenCounts.frameCount ||
    (hiddenAfterWait.perf?.samples ?? 0) !== hiddenCounts.samples ||
    hiddenAfterWait.ticks !== hiddenCounts.ticks ||
    hiddenAfterWait.status.includes("正在播放")
  ) {
    fail(
      `${label}: hidden video lifecycle kept uploading frames or ticking: ` +
        JSON.stringify({ hiddenCounts, hiddenAfterWait }),
    );
  }

  await mockVideoVisibility(false);
  const hiddenBaseline = {
    frameCount: hiddenAfterWait.frameCount,
    samples: hiddenAfterWait.perf?.samples ?? 0,
    ticks: hiddenAfterWait.ticks,
  };
  await page.waitForFunction(
    counts => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      const status = document.querySelector("#video-status");
      return (
        video?.paused === false &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false &&
        document.querySelector("#autoplay-gate")?.hidden === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "true" &&
        (status?.textContent ?? "").includes("正在播放") &&
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks
      );
    },
    hiddenBaseline,
    { timeout: 8_000 },
  );
  const resumedUi = await readVideoLifecycle();
  if (
    resumedUi.paused !== false ||
    resumedUi.state?.lifecycleHidden !== false ||
    resumedUi.state?.lifecyclePaused !== false ||
    resumedUi.state?.resumeAfterLifecycle !== false ||
    resumedUi.playPressed !== "true" ||
    resumedUi.gateHidden !== true ||
    resumedUi.readyState < 2 ||
    resumedUi.src !== ui.src ||
    resumedUi.frameCount <= hiddenBaseline.frameCount ||
    (resumedUi.perf?.samples ?? 0) <= hiddenBaseline.samples ||
    resumedUi.ticks <= hiddenBaseline.ticks ||
    !resumedUi.status.includes("正在播放")
  ) {
    fail(
      `${label}: showing the page again did not resume video playback: ` +
        JSON.stringify({ hiddenBaseline, resumedUi }),
    );
  }

  await page.locator("#play-toggle").click();
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const status = document.querySelector("#video-status");
      return (
        video?.paused === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false" &&
        (status?.textContent ?? "").includes("已暂停")
      );
    },
    null,
    { timeout: 8_000 },
  );
  const pausedUi = await readVideoLifecycle();
  if (
    pausedUi.paused !== true ||
    pausedUi.state?.lifecycleHidden !== false ||
    pausedUi.state?.lifecyclePaused !== false ||
    pausedUi.state?.resumeAfterLifecycle !== false ||
    pausedUi.playPressed !== "false" ||
    !pausedUi.status.includes("已暂停") ||
    !pausedUi.status.includes("paused") ||
    pausedUi.status.includes("正在播放")
  ) {
    fail(
      `${label}: ordinary pause left stale playback status: ` +
        JSON.stringify(pausedUi),
    );
  }

  await mockVideoVisibility(true);
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      return (
        video?.paused === true &&
        state?.lifecycleHidden === true &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false
      );
    },
    null,
    { timeout: 8_000 },
  );
  const pausedHidden = await readVideoLifecycle();
  await page.waitForTimeout(260);
  const pausedHiddenAfterWait = await readVideoLifecycle();
  if (
    pausedHidden.paused !== true ||
    pausedHidden.state?.lifecycleHidden !== true ||
    pausedHidden.state?.lifecyclePaused !== false ||
    pausedHidden.state?.resumeAfterLifecycle !== false ||
    pausedHiddenAfterWait.paused !== true ||
    pausedHiddenAfterWait.frameCount !== pausedHidden.frameCount ||
    (pausedHiddenAfterWait.perf?.samples ?? 0) !==
      (pausedHidden.perf?.samples ?? 0) ||
    pausedHiddenAfterWait.ticks !== pausedHidden.ticks ||
    !pausedHiddenAfterWait.status.includes("已暂停") ||
    pausedHiddenAfterWait.status.includes("正在播放")
  ) {
    fail(
      `${label}: user-paused video did not stay paused while hidden: ` +
        JSON.stringify({ pausedUi, pausedHidden, pausedHiddenAfterWait }),
    );
  }

  await mockVideoVisibility(false);
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      const status = document.querySelector("#video-status");
      return (
        video?.paused === true &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false &&
        (status?.textContent ?? "").includes("已暂停")
      );
    },
    null,
    { timeout: 8_000 },
  );
  const pausedVisible = await readVideoLifecycle();
  await page.waitForTimeout(200);
  const pausedVisibleAfterWait = await readVideoLifecycle();
  if (
    pausedVisible.state?.lifecycleHidden !== false ||
    pausedVisible.state?.lifecyclePaused !== false ||
    pausedVisible.state?.resumeAfterLifecycle !== false ||
    pausedVisible.paused !== true ||
    pausedVisible.playPressed !== "false" ||
    pausedVisibleAfterWait.paused !== true ||
    pausedVisibleAfterWait.frameCount !== pausedVisible.frameCount ||
    (pausedVisibleAfterWait.perf?.samples ?? 0) !==
      (pausedVisible.perf?.samples ?? 0) ||
    pausedVisibleAfterWait.ticks !== pausedVisible.ticks ||
    pausedVisibleAfterWait.status.includes("正在播放")
  ) {
    fail(
      `${label}: user-paused video resumed on visibility return: ` +
        JSON.stringify({ pausedVisible, pausedVisibleAfterWait }),
    );
  }

  const restoredVisibility = await restoreVisibility();
  if (
    restoredVisibility.hidden !== false ||
    restoredVisibility.visibilityState !== "visible"
  ) {
    fail(
      `${label}: visibility mock did not restore document state: ` +
        JSON.stringify(restoredVisibility),
    );
  }
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      return (
        video?.paused === true &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false
      );
    },
    null,
    { timeout: 8_000 },
  );

  await page.locator("#play-toggle").click();
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      const status = document.querySelector("#video-status");
      return (
        video?.paused === false &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false &&
        document.querySelector("#autoplay-gate")?.hidden === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "true" &&
        (status?.textContent ?? "").includes("正在播放")
      );
    },
    null,
    { timeout: 8_000 },
  );
  const persistedStart = await readVideoLifecycle();
  await page.waitForFunction(
    counts => {
      return (
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks
      );
    },
    { frameCount: persistedStart.frameCount, ticks: persistedStart.ticks },
    { timeout: 8_000 },
  );
  const persistedPlaying = await readVideoLifecycle();
  if (
    persistedPlaying.paused !== false ||
    persistedPlaying.frameCount <= persistedStart.frameCount ||
    persistedPlaying.ticks <= persistedStart.ticks
  ) {
    fail(
      `${label}: video did not resume before persisted pagehide probe: ` +
        JSON.stringify({ persistedStart, persistedPlaying }),
    );
  }

  await page.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
  });
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      return (
        video?.paused === true &&
        state?.lifecycleHidden === true &&
        state?.lifecyclePaused === true &&
        state?.resumeAfterLifecycle === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false"
      );
    },
    null,
    { timeout: 8_000 },
  );
  const persistedHidden = await readVideoLifecycle();
  if (
    persistedHidden.paused !== true ||
    persistedHidden.state?.lifecycleHidden !== true ||
    persistedHidden.state?.lifecyclePaused !== true ||
    persistedHidden.state?.resumeAfterLifecycle !== true ||
    persistedHidden.playPressed !== "false" ||
    !persistedHidden.status.includes("已挂起") ||
    !persistedHidden.status.includes("hidden") ||
    persistedHidden.status.includes("正在播放")
  ) {
    fail(
      `${label}: persisted pagehide did not suspend video playback: ` +
        JSON.stringify(persistedHidden),
    );
  }
  await page.waitForTimeout(260);
  const persistedHiddenAfterWait = await readVideoLifecycle();
  if (
    persistedHiddenAfterWait.paused !== true ||
    persistedHiddenAfterWait.state?.lifecycleHidden !== true ||
    persistedHiddenAfterWait.frameCount !== persistedHidden.frameCount ||
    (persistedHiddenAfterWait.perf?.samples ?? 0) !==
      (persistedHidden.perf?.samples ?? 0) ||
    persistedHiddenAfterWait.ticks !== persistedHidden.ticks ||
    persistedHiddenAfterWait.status.includes("正在播放")
  ) {
    fail(
      `${label}: persisted pagehide kept uploading video frames or ticking: ` +
        JSON.stringify({ persistedHidden, persistedHiddenAfterWait }),
    );
  }

  await page.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
  });
  const persistedBaseline = {
    frameCount: persistedHiddenAfterWait.frameCount,
    samples: persistedHiddenAfterWait.perf?.samples ?? 0,
    ticks: persistedHiddenAfterWait.ticks,
  };
  await page.waitForFunction(
    counts => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      const status = document.querySelector("#video-status");
      return (
        video?.paused === false &&
        state?.lifecycleHidden === false &&
        state?.lifecyclePaused === false &&
        state?.resumeAfterLifecycle === false &&
        document.querySelector("#autoplay-gate")?.hidden === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "true" &&
        (status?.textContent ?? "").includes("正在播放") &&
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks
      );
    },
    persistedBaseline,
    { timeout: 8_000 },
  );
  const persistedVisible = await readVideoLifecycle();
  if (
    persistedVisible.paused !== false ||
    persistedVisible.state?.lifecycleHidden !== false ||
    persistedVisible.state?.lifecyclePaused !== false ||
    persistedVisible.state?.resumeAfterLifecycle !== false ||
    persistedVisible.playPressed !== "true" ||
    persistedVisible.gateHidden !== true ||
    persistedVisible.readyState < 2 ||
    persistedVisible.src !== ui.src ||
    persistedVisible.frameCount <= persistedBaseline.frameCount ||
    (persistedVisible.perf?.samples ?? 0) <= persistedBaseline.samples ||
    persistedVisible.ticks <= persistedBaseline.ticks ||
    !persistedVisible.status.includes("正在播放") ||
    persistedVisible.status.includes("已挂起")
  ) {
    fail(
      `${label}: persisted pageshow did not resume video playback: ` +
        JSON.stringify({ persistedBaseline, persistedVisible }),
    );
  }

  await page.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: false }),
    );
  });
  await page.waitForFunction(
    () => {
      const video = document.querySelector("#video-source");
      const state = window.__videoPlayerState;
      return (
        video?.paused === true &&
        state?.lifecycleHidden === true &&
        state?.lifecyclePaused === true &&
        state?.resumeAfterLifecycle === true &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false"
      );
    },
    null,
    { timeout: 8_000 },
  );
  const finalHidden = await readVideoLifecycle();
  const finalCounts = {
    frameCount: finalHidden.frameCount,
    samples: finalHidden.perf?.samples ?? 0,
    ticks: finalHidden.ticks,
  };
  await page.waitForTimeout(260);
  const finalHiddenAfterWait = await readVideoLifecycle();
  if (
    finalHidden.paused !== true ||
    finalHidden.state?.lifecycleHidden !== true ||
    finalHidden.state?.lifecyclePaused !== true ||
    finalHidden.state?.resumeAfterLifecycle !== true ||
    finalHiddenAfterWait.paused !== true ||
    finalHiddenAfterWait.frameCount !== finalCounts.frameCount ||
    (finalHiddenAfterWait.perf?.samples ?? 0) !== finalCounts.samples ||
    finalHiddenAfterWait.ticks !== finalCounts.ticks ||
    !finalHiddenAfterWait.status.includes("已挂起") ||
    !finalHiddenAfterWait.status.includes("hidden") ||
    finalHiddenAfterWait.status.includes("正在播放")
  ) {
    fail(
      `${label}: unloading pagehide did not suspend video and freeze ticks: ` +
        JSON.stringify({ finalCounts, finalHiddenAfterWait }),
    );
  }
  if (pageErrors.length > 0) {
    fail(`${label}: video player lifecycle page error: ${pageErrors.join("; ")}`);
  }
  page.off("pageerror", onPageError);

  return {
    ...ui,
    currentTimeAfterPlay: afterPlay.currentTime,
    seekTarget,
    mediaClockGuard,
    wordUpload,
    lifecycle: {
      playing: {
        frameCount: playingUi.frameCount,
        ticks: playingUi.ticks,
      },
      hidden: {
        frameCount: hiddenUi.frameCount,
        samples: hiddenCounts.samples,
        ticks: hiddenCounts.ticks,
        status: hiddenUi.status,
      },
      resumed: {
        frameCount: resumedUi.frameCount,
        samples: resumedUi.perf?.samples ?? 0,
        ticks: resumedUi.ticks,
        currentTime: resumedUi.currentTime,
        readyState: resumedUi.readyState,
      },
      paused: {
        frameCount: pausedHiddenAfterWait.frameCount,
        samples: pausedHiddenAfterWait.perf?.samples ?? 0,
        ticks: pausedHiddenAfterWait.ticks,
        status: pausedHiddenAfterWait.status,
      },
      persistedHidden: {
        frameCount: persistedHiddenAfterWait.frameCount,
        samples: persistedHiddenAfterWait.perf?.samples ?? 0,
        ticks: persistedHiddenAfterWait.ticks,
        status: persistedHiddenAfterWait.status,
      },
      persistedResumed: {
        frameCount: persistedVisible.frameCount,
        samples: persistedVisible.perf?.samples ?? 0,
        ticks: persistedVisible.ticks,
        currentTime: persistedVisible.currentTime,
        readyState: persistedVisible.readyState,
      },
      finalHidden: {
        frameCount: finalHiddenAfterWait.frameCount,
        samples: finalHiddenAfterWait.perf?.samples ?? 0,
        ticks: finalHiddenAfterWait.ticks,
        status: finalHiddenAfterWait.status,
      },
    },
  };
}

async function inspectVideoReducedMotion(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const read = () =>
      page.evaluate(() => {
        const video = document.querySelector("#video-source");
        const button = document.querySelector("#play-toggle");
        const status = document.querySelector("#video-status");
        const gate = document.querySelector("#autoplay-gate");
        const message = document.querySelector("#autoplay-message");
        const state = window.__videoPlayerState ?? null;
        return {
          paused: video?.paused ?? true,
          readyState: video?.readyState ?? 0,
          currentTime: video?.currentTime ?? 0,
          frameCount: window.__videoPlayerFrameCount ?? 0,
          samples: window.__videoPlayerPerfStats?.samples ?? 0,
          ticks: window.__moCreativeRuntimeTickCount ?? 0,
          buttonText: button?.textContent?.trim() ?? "",
          buttonPressed: button?.getAttribute("aria-pressed") ?? "",
          statusText: status?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          statusState: status?.dataset.state ?? "",
          gateHidden: Boolean(gate?.hidden),
          gateMessage:
            message?.textContent?.replace(/\s+/g, " ").trim() ?? "",
          reducedMotion: state?.reducedMotion ?? null,
          motionPaused: state?.motionPaused ?? null,
          resumeAfterMotion: state?.resumeAfterMotion ?? null,
          lifecycleHidden: state?.lifecycleHidden ?? null,
          lifecyclePaused: state?.lifecyclePaused ?? null,
          resumeAfterLifecycle: state?.resumeAfterLifecycle ?? null,
          runtimeReduced: window.__moCreativeMotion?.reduced ?? null,
          runtimePaused: window.__moCreativeMotion?.paused ?? null,
        };
      });
    const waitFor = async (predicate, argument, message) => {
      try {
        await page.waitForFunction(predicate, argument, { timeout: 8_000 });
      } catch {
        const snapshot = await read();
        fail(`${entry.title}: ${message}: ${JSON.stringify(snapshot)}`);
      }
    };
    const assertFrozen = (before, after, label) => {
      if (
        before.paused !== true ||
        after.paused !== true ||
        before.frameCount !== after.frameCount ||
        before.samples !== after.samples ||
        before.ticks !== after.ticks ||
        Math.abs(after.currentTime - before.currentTime) > 0.02
      ) {
        fail(
          `${entry.title}: ${label} did not freeze video playback and uploads: ` +
            JSON.stringify({ before, after }),
        );
      }
    };

    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: reduced-motion live probe expected HTTP 200, got ` +
          `${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () => window.__videoPlayerState?.readyState >= 2,
      null,
      { timeout: 15_000 },
    );
    const gateHiddenAtReady = await page.evaluate(
      () => Boolean(document.querySelector("#autoplay-gate")?.hidden),
    );
    if (!gateHiddenAtReady) {
      await page.locator("#start-playback").click();
    }
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.getAttribute("aria-pressed") === "true" &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "no-preference playback did not start cleanly",
    );
    const initialPlaying = await read();
    await waitFor(
      counts =>
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks,
      initialPlaying,
      "no-preference playback did not advance frames and ticks",
    );
    const playing = await read();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const gate = document.querySelector("#autoplay-gate");
        const message = document.querySelector("#autoplay-message");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === true &&
          state?.reducedMotion === true &&
          state?.motionPaused === true &&
          state?.resumeAfterMotion === true &&
          state?.lifecycleHidden === false &&
          state?.lifecyclePaused === false &&
          window.__moCreativeMotion?.reduced === true &&
          window.__moCreativeMotion?.paused === true &&
          gate?.hidden === false &&
          (message?.textContent ?? "").includes("reduced motion") &&
          button?.textContent?.trim() === "播放" &&
          button?.getAttribute("aria-pressed") === "false" &&
          status?.dataset.state === "limited" &&
          (status?.textContent ?? "").includes("reduced motion")
        );
      },
      null,
      "live reduced-motion preference did not pause active playback",
    );
    const reducedPaused = await read();
    await page.waitForTimeout(280);
    const reducedPausedAfterWait = await read();
    assertFrozen(reducedPaused, reducedPausedAfterWait, "live reduce pause");

    await page.locator("#play-toggle").click();
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.reducedMotion === true &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          state?.lifecyclePaused === false &&
          state?.resumeAfterLifecycle === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.textContent?.trim() === "暂停" &&
          button?.getAttribute("aria-pressed") === "true" &&
          window.__moCreativeMotion?.paused === false &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "explicit playback under reduced motion did not resume",
    );
    const explicitResumed = await read();
    await waitFor(
      counts =>
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks &&
        document.querySelector("#video-source")?.currentTime >
          counts.currentTime + 0.02,
      explicitResumed,
      "explicit playback under reduced motion did not advance",
    );
    const explicitAdvanced = await read();

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.getAttribute("aria-pressed") === "true" &&
          window.__moCreativeMotion?.reduced === false &&
          window.__moCreativeMotion?.paused === false &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "clearing reduced motion interrupted playing playback",
    );
    const noPreferencePlaying = await read();
    await waitFor(
      counts =>
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks,
      noPreferencePlaying,
      "playback did not continue after reduced motion cleared",
    );
    const noPreferenceAdvanced = await read();

    await page.locator("#play-toggle").click();
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === true &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.textContent?.trim() === "播放" &&
          button?.getAttribute("aria-pressed") === "false" &&
          (status?.textContent ?? "").includes("已暂停") &&
          !(status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "manual pause did not expose paused state",
    );
    const userPaused = await read();

    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const gate = document.querySelector("#autoplay-gate");
        const message = document.querySelector("#autoplay-message");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === true &&
          state?.reducedMotion === true &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          window.__moCreativeMotion?.paused === true &&
          gate?.hidden === false &&
          (message?.textContent ?? "").includes("reduced motion") &&
          button?.textContent?.trim() === "播放" &&
          button?.getAttribute("aria-pressed") === "false" &&
          status?.dataset.state === "limited" &&
          (status?.textContent ?? "").includes("reduced motion")
        );
      },
      null,
      "reduce preference while user-paused did not expose reduced-motion state",
    );
    const pausedUnderReduce = await read();
    await page.waitForTimeout(280);
    const pausedUnderReduceAfterWait = await read();
    assertFrozen(pausedUnderReduce, pausedUnderReduceAfterWait, "user-paused reduce");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const gate = document.querySelector("#autoplay-gate");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === true &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          window.__moCreativeMotion?.paused === true &&
          gate?.hidden === true &&
          button?.textContent?.trim() === "播放" &&
          button?.getAttribute("aria-pressed") === "false" &&
          status?.dataset.state === "ready" &&
          (status?.textContent ?? "").includes("已暂停 paused")
        );
      },
      null,
      "clearing reduced motion resumed a user-paused video",
    );
    const pausedAfterReduceCleared = await read();
    await page.waitForTimeout(240);
    const pausedAfterReduceClearedWait = await read();
    assertFrozen(
      pausedAfterReduceCleared,
      pausedAfterReduceClearedWait,
      "user pause after clearing reduce",
    );

    await page.locator("#play-toggle").click();
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const status = document.querySelector("#video-status");
        return (
          video?.paused === false &&
          document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
            "true" &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "video did not resume before automatic reduced-motion pause",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        return (
          video?.paused === true &&
          state?.reducedMotion === true &&
          state?.motionPaused === true &&
          state?.resumeAfterMotion === true &&
          document.querySelector("#autoplay-gate")?.hidden === false &&
          document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
            "false"
        );
      },
      null,
      "active playback was not auto-paused by reduce",
    );
    const autoPaused = await read();
    await page.waitForTimeout(240);
    const autoPausedAfterWait = await read();
    assertFrozen(autoPaused, autoPausedAfterWait, "automatic reduced-motion pause");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          state?.lifecycleHidden === false &&
          state?.lifecyclePaused === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.textContent?.trim() === "暂停" &&
          button?.getAttribute("aria-pressed") === "true" &&
          window.__moCreativeMotion?.paused === false &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "clearing reduced motion did not auto-resume motion-paused playback",
    );
    await waitFor(
      counts =>
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks &&
        document.querySelector("#video-source")?.currentTime >
          counts.currentTime + 0.02,
      autoPausedAfterWait,
      "automatic resume after clearing reduce did not advance playback",
    );
    const autoResumedAdvanced = await read();

    const mockVisibility = hidden =>
      page.evaluate(hiddenValue => {
        window.__videoMotionVisibilityDescriptors ??= {
          hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
          visibilityState: Object.getOwnPropertyDescriptor(
            document,
            "visibilityState",
          ),
        };
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => hiddenValue,
        });
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => (hiddenValue ? "hidden" : "visible"),
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    await mockVisibility(true);
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        return (
          video?.paused === true &&
          state?.lifecycleHidden === true &&
          state?.lifecyclePaused === true &&
          state?.resumeAfterLifecycle === true &&
          state?.reducedMotion === false
        );
      },
      null,
      "hiding the page did not suspend active playback before preference change",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        return (
          video?.paused === true &&
          state?.lifecycleHidden === true &&
          state?.lifecyclePaused === false &&
          state?.resumeAfterLifecycle === false &&
          state?.reducedMotion === true &&
          state?.motionPaused === true &&
          state?.resumeAfterMotion === true &&
          document.querySelector("#autoplay-gate")?.hidden === false &&
          status?.dataset.state === "limited" &&
          (status?.textContent ?? "").includes("reduced motion")
        );
      },
      null,
      "reduced motion while hidden did not hand off lifecycle resume intent",
    );
    const hiddenReduced = await read();
    await page.waitForTimeout(260);
    const hiddenReducedAfterWait = await read();
    assertFrozen(hiddenReduced, hiddenReducedAfterWait, "hidden reduced-motion pause");

    await mockVisibility(false);
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        return (
          video?.paused === true &&
          state?.lifecycleHidden === false &&
          state?.lifecyclePaused === false &&
          state?.resumeAfterLifecycle === false &&
          state?.reducedMotion === true &&
          state?.motionPaused === true &&
          state?.resumeAfterMotion === true &&
          document.querySelector("#autoplay-gate")?.hidden === false
        );
      },
      null,
      "returning visible under reduced motion resumed video playback",
    );
    const visibleReduced = await read();
    await page.waitForTimeout(240);
    const visibleReducedAfterWait = await read();
    assertFrozen(visibleReduced, visibleReducedAfterWait, "visible reduced-motion pause");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitFor(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const status = document.querySelector("#video-status");
        const button = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.lifecycleHidden === false &&
          state?.lifecyclePaused === false &&
          state?.resumeAfterLifecycle === false &&
          state?.reducedMotion === false &&
          state?.motionPaused === false &&
          state?.resumeAfterMotion === false &&
          document.querySelector("#autoplay-gate")?.hidden === true &&
          button?.getAttribute("aria-pressed") === "true" &&
          window.__moCreativeMotion?.paused === false &&
          (status?.textContent ?? "").includes("正在播放")
        );
      },
      null,
      "clearing reduced motion did not resume after visibility handoff",
    );
    await waitFor(
      counts =>
        (window.__videoPlayerFrameCount ?? 0) > counts.frameCount &&
        (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks &&
        document.querySelector("#video-source")?.currentTime >
          counts.currentTime + 0.02,
      visibleReducedAfterWait,
      "resume after visibility handoff did not advance playback",
    );
    const visibleResumedAdvanced = await read();

    const restoredVisibility = await page.evaluate(() => {
      const descriptors = window.__videoMotionVisibilityDescriptors;
      for (const key of ["hidden", "visibilityState"]) {
        const descriptor = descriptors?.[key];
        if (descriptor) {
          Object.defineProperty(document, key, descriptor);
        } else {
          delete document[key];
        }
      }
      delete window.__videoMotionVisibilityDescriptors;
      document.dispatchEvent(new Event("visibilitychange"));
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
      };
    });
    if (
      restoredVisibility.hidden !== false ||
      restoredVisibility.visibilityState !== "visible"
    ) {
      fail(
        `${entry.title}: reduced-motion visibility mock did not restore document state: ` +
          JSON.stringify(restoredVisibility),
      );
    }
    if (pageErrors.length > 0) {
      fail(
        `${entry.title}: video reduced-motion live probe page error: ${pageErrors.join("; ")}`,
      );
    }

    return {
      initial: {
        frameCount: playing.frameCount,
        samples: playing.samples,
        ticks: playing.ticks,
      },
      autoPause: {
        statusText: reducedPausedAfterWait.statusText,
        statusState: reducedPausedAfterWait.statusState,
        buttonText: reducedPausedAfterWait.buttonText,
        buttonPressed: reducedPausedAfterWait.buttonPressed,
        gateMessage: reducedPausedAfterWait.gateMessage,
        frozen: {
          frameCount: reducedPausedAfterWait.frameCount,
          samples: reducedPausedAfterWait.samples,
          ticks: reducedPausedAfterWait.ticks,
          currentTime: reducedPausedAfterWait.currentTime,
        },
      },
      explicitResume: {
        frameCount: explicitAdvanced.frameCount,
        samples: explicitAdvanced.samples,
        ticks: explicitAdvanced.ticks,
        statusText: explicitAdvanced.statusText,
        gateHidden: explicitAdvanced.gateHidden,
      },
      clearWhilePlaying: {
        frameCount: noPreferenceAdvanced.frameCount,
        ticks: noPreferenceAdvanced.ticks,
        paused: noPreferenceAdvanced.paused,
      },
      userPaused: {
        statusText: userPaused.statusText,
        buttonText: userPaused.buttonText,
      },
      reducedWhilePaused: {
        statusText: pausedUnderReduceAfterWait.statusText,
        gateHidden: pausedUnderReduceAfterWait.gateHidden,
        motionPaused: pausedUnderReduceAfterWait.motionPaused,
        frozen: {
          frameCount: pausedUnderReduceAfterWait.frameCount,
          ticks: pausedUnderReduceAfterWait.ticks,
          currentTime: pausedUnderReduceAfterWait.currentTime,
        },
      },
      clearAfterUserPause: {
        paused: pausedAfterReduceClearedWait.paused,
        statusText: pausedAfterReduceClearedWait.statusText,
        gateHidden: pausedAfterReduceClearedWait.gateHidden,
        frozen: {
          frameCount: pausedAfterReduceClearedWait.frameCount,
          ticks: pausedAfterReduceClearedWait.ticks,
        },
      },
      autoResume: {
        pausedBefore: autoPausedAfterWait.paused,
        pausedAfter: autoResumedAdvanced.paused,
        statusText: autoResumedAdvanced.statusText,
        gateHidden: autoResumedAdvanced.gateHidden,
        frameCount: autoResumedAdvanced.frameCount,
        ticks: autoResumedAdvanced.ticks,
      },
      hiddenHandoff: {
        hiddenReducedMotion: hiddenReduced.motionPaused,
        hiddenResumeAfterMotion: hiddenReduced.resumeAfterMotion,
        hiddenAfterWait: {
          frameCount: hiddenReducedAfterWait.frameCount,
          ticks: hiddenReducedAfterWait.ticks,
          currentTime: hiddenReducedAfterWait.currentTime,
        },
        visibleWhileReduced: {
          paused: visibleReducedAfterWait.paused,
          statusText: visibleReducedAfterWait.statusText,
          gateHidden: visibleReducedAfterWait.gateHidden,
        },
        resumedAfterClear: {
          paused: visibleResumedAdvanced.paused,
          statusText: visibleResumedAdvanced.statusText,
          frameCount: visibleResumedAdvanced.frameCount,
          ticks: visibleResumedAdvanced.ticks,
        },
      },
    };
  } finally {
    await page.close();
  }
}

async function inspectSharedMotionRecovery(context, origin, entry) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const motionSelector =
    entry.id === "frame-player" || entry.id === "audio-reactive-visualizer"
      ? "#play-toggle"
      : "[data-motion-toggle]";
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${entry.title}: shared reduced-motion probe expected HTTP 200, got ` +
          `${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", { state: "attached", timeout: 20_000 });
    const read = () =>
      page.evaluate(entryId => {
        const motion = window.__moCreativeMotion ?? null;
        const toggle =
          document.querySelector("[data-motion-toggle]") ??
          document.querySelector("#play-toggle");
        const p5State =
          entryId === "p5-playground" ? window.__p5PlaygroundState ?? null : null;
        const imageState =
          entryId === "image-playground"
            ? window.__imagePlaygroundState ?? null
            : null;
        const typographyState =
          entryId === "typography-playground"
            ? window.__typographyPlaygroundState ?? null
            : null;
        const audioState =
          entryId === "audio-reactive-visualizer"
            ? window.__audioReactiveInfo ?? null
            : null;
        const exports = window.__moCreativeRuntime?.exports ?? null;
        return {
          motion: motion
            ? { reduced: motion.reduced, paused: motion.paused }
            : null,
          ticks: window.__moCreativeRuntimeTickCount ?? 0,
          toggle: toggle
            ? {
                text: toggle.textContent?.trim() ?? "",
                pressed: toggle.getAttribute("aria-pressed"),
              }
            : null,
          framePlaying:
            entryId === "frame-player"
              ? exports?.runtime_is_playing?.() ?? null
              : null,
          frameCount:
            entryId === "frame-player"
              ? window.__framePlayerFrameCount ?? null
              : null,
          p5: p5State
            ? {
                paused: p5State.paused ?? null,
                reducedMotion: p5State.reducedMotion ?? null,
              }
            : null,
          image: imageState
            ? { reducedMotion: imageState.reducedMotion ?? null }
            : null,
          typography: typographyState
            ? { reducedMotion: typographyState.reducedMotion ?? null }
            : null,
          audio: audioState
            ? {
                paused: audioState.paused ?? null,
                reduced: audioState.reduced ?? null,
              }
            : null,
        };
      }, entry.id);
    const waitFor = async (predicate, argument, message) => {
      try {
        await page.waitForFunction(predicate, argument, { timeout: 8_000 });
      } catch {
        const snapshot = await read();
        fail(`${entry.title}: ${message}: ${JSON.stringify(snapshot)}`);
      }
    };
    const waitForState = (baseline, expected, label) =>
      waitFor(
        desired => {
          const motion = window.__moCreativeMotion;
          const toggle =
            document.querySelector("[data-motion-toggle]") ??
            document.querySelector("#play-toggle");
          if (
            motion?.reduced !== desired.reduced ||
            motion?.paused !== desired.paused ||
            toggle?.textContent?.trim() !==
              (desired.paused ? "播放" : "暂停") ||
            toggle?.getAttribute("aria-pressed") !==
              (desired.paused ? "false" : "true")
          ) {
            return false;
          }
          if (
            desired.ticksAdvance &&
            (window.__moCreativeRuntimeTickCount ?? 0) <= desired.ticksBaseline
          ) {
            return false;
          }
          if (desired.entryId === "frame-player") {
            const playing =
              window.__moCreativeRuntime?.exports?.runtime_is_playing?.();
            if (playing !== (desired.paused ? 0 : 1)) {
              return false;
            }
            if (
              desired.frameAdvance &&
              (window.__framePlayerFrameCount ?? 0) <= desired.frameBaseline
            ) {
              return false;
            }
          }
          if (desired.entryId === "p5-playground") {
            const state = window.__p5PlaygroundState;
            if (
              state?.paused !== desired.paused ||
              state?.reducedMotion !== desired.reduced
            ) {
              return false;
            }
          }
          if (desired.entryId === "image-playground") {
            if (
              window.__imagePlaygroundState?.reducedMotion !== desired.reduced
            ) {
              return false;
            }
          }
          if (desired.entryId === "typography-playground") {
            if (
              window.__typographyPlaygroundState?.reducedMotion !==
              desired.reduced
            ) {
              return false;
            }
          }
          if (desired.entryId === "audio-reactive-visualizer") {
            const state = window.__audioReactiveInfo;
            if (
              state?.paused !== desired.paused ||
              state?.reduced !== desired.reduced
            ) {
              return false;
            }
          }
          return true;
        },
        {
          entryId: entry.id,
          ticksBaseline: baseline.ticks,
          ticksAdvance: expected.ticksAdvance ?? false,
          frameBaseline: baseline.frameCount,
          frameAdvance: expected.frameAdvance ?? false,
          reduced: expected.reduced,
          paused: expected.paused,
        },
        label,
      );
    const assertToggle = (snapshot, paused, label) => {
      if (
        !snapshot.toggle ||
        snapshot.toggle.text !== (paused ? "播放" : "暂停") ||
        snapshot.toggle.pressed !== (paused ? "false" : "true")
      ) {
        fail(
          `${entry.title}: ${label} toggle state mismatch: ` +
            JSON.stringify(snapshot.toggle),
        );
      }
    };
    const assertFrozen = (before, after, label) => {
      if (
        after.ticks !== before.ticks ||
        (entry.id === "frame-player" &&
          (after.frameCount !== before.frameCount ||
            after.framePlaying !== 0))
      ) {
        fail(
          `${entry.title}: ${label} did not freeze runtime ticks or host frames: ` +
            JSON.stringify({
              before: {
                ticks: before.ticks,
                frameCount: before.frameCount,
                framePlaying: before.framePlaying,
              },
              after: {
                ticks: after.ticks,
                frameCount: after.frameCount,
                framePlaying: after.framePlaying,
              },
            }),
        );
      }
    };
    const expectEntryState = (snapshot, paused, reduced, label) => {
      if (entry.id === "frame-player" && snapshot.framePlaying !== (paused ? 0 : 1)) {
        fail(
          `${entry.title}: ${label} runtime_is_playing mismatch: ${JSON.stringify(snapshot)}`,
        );
      }
      if (
        entry.id === "p5-playground" &&
        (snapshot.p5?.paused !== paused ||
          snapshot.p5?.reducedMotion !== reduced)
      ) {
        fail(`${entry.title}: ${label} p5 state mismatch: ${JSON.stringify(snapshot)}`);
      }
      if (
        entry.id === "image-playground" &&
        snapshot.image?.reducedMotion !== reduced
      ) {
        fail(
          `${entry.title}: ${label} image state mismatch: ${JSON.stringify(snapshot)}`,
        );
      }
      if (
        entry.id === "typography-playground" &&
        snapshot.typography?.reducedMotion !== reduced
      ) {
        fail(
          `${entry.title}: ${label} typography state mismatch: ${JSON.stringify(snapshot)}`,
        );
      }
      if (
        entry.id === "audio-reactive-visualizer" &&
        (snapshot.audio?.paused !== paused ||
          snapshot.audio?.reduced !== reduced)
      ) {
        fail(
          `${entry.title}: ${label} audio state mismatch: ${JSON.stringify(snapshot)}`,
        );
      }
    };

    await waitForState(
      { ticks: 0, frameCount: 0 },
      { reduced: false, paused: false, ticksAdvance: true },
      "no-preference startup did not run motion",
    );
    const initial = await read();
    assertToggle(initial, false, "initial");
    expectEntryState(initial, false, false, "initial");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitForState(
      initial,
      { reduced: true, paused: true },
      "live reduced motion did not pause motion",
    );
    await page.waitForTimeout(80);
    const reducedBefore = await read();
    assertToggle(reducedBefore, true, "live reduce");
    expectEntryState(reducedBefore, true, true, "live reduce");
    await page.waitForTimeout(280);
    const reducedAfter = await read();
    assertFrozen(reducedBefore, reducedAfter, "live reduce");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitForState(
      reducedAfter,
      {
        reduced: false,
        paused: false,
        ticksAdvance: true,
        frameAdvance: entry.id === "frame-player",
      },
      "clearing reduced motion did not auto-resume preference-paused motion",
    );
    const cleared = await read();
    assertToggle(cleared, false, "auto-resume clear");
    expectEntryState(cleared, false, false, "auto-resume clear");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitForState(
      cleared,
      { reduced: true, paused: true },
      "second live reduced motion did not pause motion",
    );
    await page.waitForTimeout(80);
    const reducedAgain = await read();
    assertToggle(reducedAgain, true, "second live reduce");
    await page.locator(motionSelector).click();
    await waitForState(
      reducedAgain,
      {
        reduced: true,
        paused: false,
        ticksAdvance: true,
        frameAdvance: entry.id === "frame-player",
      },
      "explicit resume under reduced motion did not start motion",
    );
    const explicitResumed = await read();
    assertToggle(explicitResumed, false, "explicit resume under reduce");
    expectEntryState(explicitResumed, false, true, "explicit resume under reduce");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitForState(
      explicitResumed,
      {
        reduced: false,
        paused: false,
        ticksAdvance: true,
        frameAdvance: entry.id === "frame-player",
      },
      "clearing reduced motion interrupted explicit playback",
    );
    const explicitCleared = await read();
    assertToggle(explicitCleared, false, "clear after explicit resume");
    expectEntryState(explicitCleared, false, false, "clear after explicit resume");

    await page.locator(motionSelector).click();
    await waitForState(
      explicitCleared,
      { reduced: false, paused: true },
      "explicit pause did not stop motion",
    );
    await page.waitForTimeout(80);
    const explicitPausedBefore = await read();
    assertToggle(explicitPausedBefore, true, "explicit pause");
    await page.waitForTimeout(220);
    const explicitPausedAfter = await read();
    assertFrozen(explicitPausedBefore, explicitPausedAfter, "explicit pause");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await waitForState(
      explicitPausedAfter,
      { reduced: true, paused: true },
      "reduce preference while user paused exposed wrong state",
    );
    await page.waitForTimeout(80);
    const userPausedReducedBefore = await read();
    assertToggle(userPausedReducedBefore, true, "user pause under reduce");
    expectEntryState(userPausedReducedBefore, true, true, "user pause under reduce");
    await page.waitForTimeout(220);
    const userPausedReducedAfter = await read();
    assertFrozen(
      userPausedReducedBefore,
      userPausedReducedAfter,
      "user pause under reduce",
    );

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await waitForState(
      userPausedReducedAfter,
      { reduced: false, paused: true },
      "clearing reduced motion resumed a user pause",
    );
    await page.waitForTimeout(80);
    const userPausedClearedBefore = await read();
    assertToggle(userPausedClearedBefore, true, "clear after user pause");
    expectEntryState(userPausedClearedBefore, true, false, "clear after user pause");
    await page.waitForTimeout(220);
    const userPausedClearedAfter = await read();
    assertFrozen(
      userPausedClearedBefore,
      userPausedClearedAfter,
      "clear after user pause",
    );
    if (pageErrors.length > 0) {
      fail(
        `${entry.title}: shared reduced-motion probe page error: ${pageErrors.join("; ")}`,
      );
    }
    return {
      initial: {
        ticks: initial.ticks,
        toggle: initial.toggle,
        framePlaying: initial.framePlaying,
      },
      liveReduce: {
        ticks: reducedAfter.ticks,
        frameCount: reducedAfter.frameCount,
        toggle: reducedAfter.toggle,
      },
      autoResumeClear: {
        ticks: cleared.ticks,
        frameCount: cleared.frameCount,
        toggle: cleared.toggle,
      },
      explicitResumeUnderReduce: {
        ticks: explicitResumed.ticks,
        frameCount: explicitResumed.frameCount,
        toggle: explicitResumed.toggle,
      },
      clearAfterExplicitResume: {
        ticks: explicitCleared.ticks,
        frameCount: explicitCleared.frameCount,
        toggle: explicitCleared.toggle,
      },
      userPauseFrozen: {
        ticksBefore: explicitPausedBefore.ticks,
        ticksAfter: explicitPausedAfter.ticks,
        frameCountBefore: explicitPausedBefore.frameCount,
        frameCountAfter: explicitPausedAfter.frameCount,
      },
      userPauseReduced: {
        ticks: userPausedReducedAfter.ticks,
        toggle: userPausedReducedAfter.toggle,
      },
      userPauseCleared: {
        ticks: userPausedClearedAfter.ticks,
        toggle: userPausedClearedAfter.toggle,
      },
      pageErrors,
    };
  } finally {
    await page.close();
  }
}

async function sampleCanvasHash(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("#game");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return { available: false, hash: 0, distinctColors: 0 };
    }
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    const colors = new Set();
    for (let index = 0; index < data.length; index += 97) {
      hash ^= data[index];
      hash = Math.imul(hash, 16777619);
    }
    const step = Math.max(1, Math.floor(canvas.width / 240));
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const offset = (y * canvas.width + x) * 4;
        colors.add(
          ((data[offset] >> 3) << 10) |
            ((data[offset + 1] >> 3) << 5) |
            (data[offset + 2] >> 3),
        );
      }
    }
    return {
      available: true,
      hash: hash >>> 0,
      distinctColors: colors.size,
    };
  });
}

async function inspectImagePlayground(page, label) {
  const ui = await page.evaluate(() => {
    const state = window.__imagePlaygroundState ?? null;
    const support = window.__imagePlaygroundExportSupport ?? null;
    const hostLabel = document.querySelector("#host-decode-label");
    const failure = document.querySelector("#failure");
    const filter = document.querySelector("#filter");
    const strength = document.querySelector("#strength");
    const reset = document.querySelector("#reset-filter");
    const png = document.querySelector("#export-png");
    const motionToggle = document.querySelector("[data-motion-toggle]");
    const exportStatus = document.querySelector("#export-status");
    const controlName = element =>
      element?.getAttribute("aria-label")?.trim() ||
      element?.closest("label")?.textContent?.replace(/\s+/g, " ").trim() ||
      element?.textContent?.trim() ||
      "";
    return {
      state,
      support,
      hostLabel: hostLabel?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      failureVisible: Boolean(failure && !failure.hidden),
      filterOptions: filter
        ? [...filter.options].map(option => option.textContent.trim())
        : [],
      filterName: controlName(filter),
      filterValue: filter?.value ?? "",
      strengthName: controlName(strength),
      strengthMin: Number(strength?.min ?? 0),
      strengthMax: Number(strength?.max ?? 0),
      strengthStep: Number(strength?.step ?? 0),
      strengthValue: Number(strength?.value ?? 0),
      resetName: controlName(reset),
      pngName: controlName(png),
      pngDisabled: Boolean(png?.disabled),
      motionToggle: motionToggle
        ? {
            text: motionToggle.textContent?.trim() ?? "",
            pressed: motionToggle.getAttribute("aria-pressed"),
          }
        : null,
      exportStatus: exportStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    };
  });
  if (!ui.state) {
    fail(`${label}: host image state was not published`);
  }
  if (!ui.state.ready || !ui.state.hasImage || ui.state.error) {
    fail(`${label}: host image was not ready: ${JSON.stringify(ui.state)}`);
  }
  if (ui.state.width !== 640 || ui.state.height !== 360) {
    fail(`${label}: unexpected decoded image size ${ui.state.width}x${ui.state.height}`);
  }
  if (ui.state.sourceType !== "image/png") {
    fail(
      `${label}: host image content type was not preserved: ${ui.state.sourceType}`,
    );
  }
  if (ui.state.frameCount < 1) {
    fail(`${label}: no host RGBA frame reached MoonBit`);
  }
  if (!ui.hostLabel.toLowerCase().includes("png decode") ||
      !ui.hostLabel.toLowerCase().includes("p5.image")) {
    fail(`${label}: host PNG decode label is missing`);
  }
  if (ui.failureVisible) {
    fail(`${label}: image failure overlay is visible`);
  }
  if (ui.filterOptions.length !== 5) {
    fail(`${label}: expected five filter options, got ${ui.filterOptions.length}`);
  }
  for (const [name, value] of [
    ["filter", ui.filterName],
    ["strength", ui.strengthName],
    ["reset", ui.resetName],
    ["export PNG", ui.pngName],
  ]) {
    if (!value) {
      fail(`${label}: ${name} control has no accessible name`);
    }
  }
  if (ui.strengthMin !== 0 || ui.strengthMax !== 1 || ui.strengthStep !== 0.01) {
    fail(`${label}: strength range is not 0..1 step 0.01`);
  }
  if (!ui.motionToggle) {
    fail(`${label}: motion toggle is missing`);
  }
  if (!ui.support || typeof ui.support.png !== "boolean") {
    fail(`${label}: PNG export capability detection was not published`);
  }
  if (ui.pngDisabled === ui.support.png) {
    fail(`${label}: PNG button state does not match capability detection`);
  }
  if (!ui.exportStatus.includes("PNG")) {
    fail(`${label}: export status does not report PNG capability`);
  }

  const before = await sampleCanvasHash(page);
  if (!before.available || before.distinctColors < 6) {
    fail(`${label}: image canvas is blank: ${JSON.stringify(before)}`);
  }
  await page.locator("#filter").selectOption("2");
  await page.waitForTimeout(180);
  const afterFilter = await sampleCanvasHash(page);
  if (afterFilter.hash === before.hash) {
    fail(`${label}: switching filter did not change canvas pixels`);
  }
  await page.locator("#strength").evaluate(element => {
    element.value = "0.5";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(180);
  const afterStrength = await sampleCanvasHash(page);
  if (afterStrength.hash === afterFilter.hash) {
    fail(`${label}: changing strength did not change canvas pixels`);
  }
  await page.locator("#reset-filter").click();
  await page.waitForTimeout(120);
  const afterReset = await sampleCanvasHash(page);
  if (afterReset.hash === afterStrength.hash) {
    fail(`${label}: reset did not restore the default filter`);
  }
  if (await page.locator("#filter").inputValue() !== "1") {
    fail(`${label}: reset did not restore the grayscale selection`);
  }
  if (Number(await page.locator("#strength").inputValue()) !== 1) {
    fail(`${label}: reset did not restore strength 1.00`);
  }
  const cacheBefore = await page.evaluate(() => {
    const stats = window.__moCreativeImageCacheStats;
    return stats ? { ...stats } : null;
  });
  if (!cacheBefore || cacheBefore.uploads < 1 || cacheBefore.hits < 1) {
    fail(
      `${label}: image upload cache did not record uploads and hits: ` +
        JSON.stringify(cacheBefore),
    );
  }
  await page.waitForTimeout(700);
  const cacheAfter = await page.evaluate(() => {
    const stats = window.__moCreativeImageCacheStats;
    return stats ? { ...stats } : null;
  });
  if (!cacheAfter || cacheAfter.uploads !== cacheBefore.uploads) {
    fail(
      `${label}: a stable image repeated uploads instead of using the cache: ` +
        `${cacheBefore?.uploads} -> ${cacheAfter?.uploads}`,
    );
  }
  if (cacheAfter.hits !== cacheBefore.hits) {
    fail(
      `${label}: cache hits grew while idle on the on-demand path: ` +
        `${cacheBefore.hits} -> ${cacheAfter.hits}`,
    );
  }
  if (
    cacheAfter.entries > cacheAfter.maxEntries ||
    cacheAfter.cachedBytes > cacheAfter.maxBytes ||
    cacheAfter.freeEntries > cacheAfter.maxFreeEntries ||
    cacheAfter.freeBytes > cacheAfter.maxFreeBytes
  ) {
    fail(
      `${label}: image upload cache exceeded its bounds: ` +
        JSON.stringify(cacheAfter),
    );
  }
  for (const value of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
    await page.locator("#strength").evaluate((element, next) => {
      element.value = String(next);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
    await page.waitForTimeout(70);
  }
  const cacheEviction = await page.evaluate(() => {
    const stats = window.__moCreativeImageCacheStats;
    return stats ? { ...stats } : null;
  });
  if (!cacheEviction || cacheEviction.uploads <= cacheAfter.uploads) {
    fail(
      `${label}: changing filter strengths did not upload new image digests: ` +
        JSON.stringify(cacheEviction),
    );
  }
  if (cacheEviction.evictions <= cacheAfter.evictions) {
    fail(
      `${label}: image cache did not evict entries after >8 digest changes: ` +
        JSON.stringify(cacheEviction),
    );
  }
  if (
    cacheEviction.entries > cacheEviction.maxEntries ||
    cacheEviction.cachedBytes > cacheEviction.maxBytes ||
    cacheEviction.freeEntries > cacheEviction.maxFreeEntries ||
    cacheEviction.freeBytes > cacheEviction.maxFreeBytes
  ) {
    fail(
      `${label}: image cache exceeded its bounds after eviction: ` +
        JSON.stringify(cacheEviction),
    );
  }
  return {
    ...ui,
    canvas: {
      before,
      afterFilter,
      afterStrength,
      afterReset,
    },
    cache: {
      before: cacheBefore,
      after: cacheAfter,
      eviction: cacheEviction,
    },
  };
}

async function inspectImageIdleRedraw(context, origin, entry) {
  const label = `${entry.title} idle redraw`;
  const idleWindowMs = 400;
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  let spyRestored = false;
  try {
    await page.addInitScript(() => {
      const nativeDrawImage = CanvasRenderingContext2D.prototype.drawImage;
      const nativeDescriptor = Object.getOwnPropertyDescriptor(
        CanvasRenderingContext2D.prototype,
        "drawImage",
      );
      let calls = 0;
      window.__imageIdleDrawImageSpy = {
        count() {
          return calls;
        },
        restore() {
          if (nativeDescriptor) {
            Object.defineProperty(
              CanvasRenderingContext2D.prototype,
              "drawImage",
              nativeDescriptor,
            );
          } else {
            CanvasRenderingContext2D.prototype.drawImage = nativeDrawImage;
          }
        },
        isRestored() {
          if (CanvasRenderingContext2D.prototype.drawImage !== nativeDrawImage) {
            return false;
          }
          if (!nativeDescriptor) {
            return true;
          }
          const current = Object.getOwnPropertyDescriptor(
            CanvasRenderingContext2D.prototype,
            "drawImage",
          );
          return (
            Boolean(current) &&
            current.value === nativeDescriptor.value &&
            current.writable === nativeDescriptor.writable &&
            current.enumerable === nativeDescriptor.enumerable &&
            current.configurable === nativeDescriptor.configurable
          );
        },
      };
      const countingDrawImage = function (...args) {
        if (this?.canvas?.id === "game") {
          calls += 1;
        }
        return nativeDrawImage.apply(this, args);
      };
      if (nativeDescriptor) {
        Object.defineProperty(
          CanvasRenderingContext2D.prototype,
          "drawImage",
          { ...nativeDescriptor, value: countingDrawImage },
        );
      } else {
        CanvasRenderingContext2D.prototype.drawImage = countingDrawImage;
      }
    });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `${label}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () =>
        window.__imagePlaygroundState?.ready === true &&
        (window.__moCreativeImageCacheStats?.uploads ?? 0) >= 1,
      null,
      { timeout: 30_000 },
    );
    await page.waitForTimeout(200);
    const snapshot = () =>
      page.evaluate(() => {
        const canvas = document.querySelector("#game");
        const drawingContext = canvas?.getContext("2d");
        let available = false;
        let hash = 0;
        let distinctColors = 0;
        if (canvas && drawingContext) {
          available = true;
          const data = drawingContext.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          ).data;
          let value = 2166136261;
          for (let index = 0; index < data.length; index += 97) {
            value ^= data[index];
            value = Math.imul(value, 16777619);
          }
          hash = value >>> 0;
          const step = Math.max(1, Math.floor(canvas.width / 240));
          const colors = new Set();
          for (let y = 0; y < canvas.height; y += step) {
            for (let x = 0; x < canvas.width; x += step) {
              const offset = (y * canvas.width + x) * 4;
              colors.add(
                ((data[offset] >> 3) << 10) |
                  ((data[offset + 1] >> 3) << 5) |
                  (data[offset + 2] >> 3),
              );
            }
          }
          distinctColors = colors.size;
        }
        const stats = window.__moCreativeImageCacheStats ?? null;
        const spy = window.__imageIdleDrawImageSpy ?? null;
        const state = window.__imagePlaygroundState ?? null;
        const filter = document.querySelector("#filter");
        const strength = document.querySelector("#strength");
        return {
          available,
          hash,
          distinctColors,
          uploads: stats?.uploads ?? null,
          hits: stats?.hits ?? null,
          entries: stats?.entries ?? null,
          cachedBytes: stats?.cachedBytes ?? null,
          freeEntries: stats?.freeEntries ?? null,
          freeBytes: stats?.freeBytes ?? null,
          maxEntries: stats?.maxEntries ?? null,
          maxBytes: stats?.maxBytes ?? null,
          maxFreeEntries: stats?.maxFreeEntries ?? null,
          maxFreeBytes: stats?.maxFreeBytes ?? null,
          drawImageCalls: spy?.count?.() ?? -1,
          filterKind: state?.filterKind ?? null,
          strength: state?.strength ?? null,
          filterValue: filter?.value ?? null,
          strengthValue: Number(strength?.value ?? NaN),
        };
      });
    const assertCacheBounds = (current, windowLabel) => {
      if (
        current.entries > current.maxEntries ||
        current.cachedBytes > current.maxBytes ||
        current.freeEntries > current.maxFreeEntries ||
        current.freeBytes > current.maxFreeBytes
      ) {
        fail(
          `${label}: image cache exceeded its bounds during ${windowLabel}: ` +
            JSON.stringify(current),
        );
      }
    };
    const assertSettled = (before, after, windowLabel) => {
      if (after.uploads !== before.uploads) {
        fail(
          `${label}: uploads grew during ${windowLabel}: ` +
            `${before.uploads} -> ${after.uploads}`,
        );
      }
      if (after.hits !== before.hits) {
        fail(
          `${label}: cache hits grew during ${windowLabel}: ` +
            `${before.hits} -> ${after.hits}`,
        );
      }
      if (after.drawImageCalls !== before.drawImageCalls) {
        fail(
          `${label}: host drawImage calls grew during ${windowLabel}: ` +
            `${before.drawImageCalls} -> ${after.drawImageCalls}`,
        );
      }
      if (!after.available || after.hash !== before.hash) {
        fail(
          `${label}: canvas pixels changed during ${windowLabel}: ` +
            `${before.hash} -> ${after.hash}`,
        );
      }
      assertCacheBounds(after, windowLabel);
    };

    const baseline = await snapshot();
    if (!baseline.available || baseline.distinctColors < 6) {
      fail(`${label}: initial image canvas is blank: ${JSON.stringify(baseline)}`);
    }
    if (baseline.drawImageCalls < 1) {
      fail(
        `${label}: initial host image draw was not observed: ` +
          JSON.stringify(baseline),
      );
    }
    if (!baseline.uploads || baseline.uploads < 1) {
      fail(
        `${label}: initial committed image upload was not observed: ` +
          JSON.stringify(baseline),
      );
    }
    assertCacheBounds(baseline, "initial settled baseline");

    await page.waitForTimeout(idleWindowMs);
    const idle = await snapshot();
    assertSettled(baseline, idle, "first idle window");

    await page.locator("#filter").selectOption("2");
    const filterSync = await snapshot();
    if (filterSync.filterKind !== 2 || filterSync.filterValue !== "2") {
      fail(
        `${label}: filter state did not update to 2: ` +
          JSON.stringify({ filterSync }),
      );
    }
    if (filterSync.drawImageCalls - idle.drawImageCalls !== 1) {
      fail(
        `${label}: selecting filter 2 did not perform exactly one synchronous ` +
          `redraw: drawImage ${idle.drawImageCalls} -> ${filterSync.drawImageCalls}`,
      );
    }
    if (filterSync.uploads <= idle.uploads) {
      fail(
        `${label}: selecting filter 2 did not commit a new image digest: ` +
          `${idle.uploads} -> ${filterSync.uploads}`,
      );
    }
    if (filterSync.hits < idle.hits) {
      fail(
        `${label}: cache hits decreased after selecting filter 2: ` +
          `${idle.hits} -> ${filterSync.hits}`,
      );
    }
    if (!filterSync.available || filterSync.hash === idle.hash) {
      fail(
        `${label}: selecting filter 2 did not change canvas pixels: ` +
          `${idle.hash} -> ${filterSync.hash}`,
      );
    }
    assertCacheBounds(filterSync, "filter-2 synchronous snapshot");
    await page.waitForFunction(
      () => window.__imagePlaygroundState?.filterKind === 2,
      null,
      { timeout: 5_000 },
    );
    await page.waitForTimeout(idleWindowMs);
    const filterIdle = await snapshot();
    assertSettled(filterSync, filterIdle, "second idle window");

    await page.locator("#reset-filter").click();
    const resetSync = await snapshot();
    if (
      resetSync.filterKind !== 1 ||
      resetSync.filterValue !== "1" ||
      resetSync.strength !== 1 ||
      resetSync.strengthValue !== 1
    ) {
      fail(
        `${label}: reset filter state mismatch: ` + JSON.stringify(resetSync),
      );
    }
    if (resetSync.drawImageCalls - filterIdle.drawImageCalls !== 1) {
      fail(
        `${label}: reset did not perform exactly one synchronous redraw: ` +
          `drawImage ${filterIdle.drawImageCalls} -> ${resetSync.drawImageCalls}`,
      );
    }
    if (resetSync.hits <= filterIdle.hits) {
      fail(
        `${label}: reset did not reuse the cached Grayscale digest: ` +
          `${filterIdle.hits} -> ${resetSync.hits}`,
      );
    }
    if (resetSync.uploads !== filterIdle.uploads) {
      fail(
        `${label}: reset unexpectedly uploaded a new digest: ` +
          `${filterIdle.uploads} -> ${resetSync.uploads}`,
      );
    }
    if (!resetSync.available || resetSync.hash === filterIdle.hash) {
      fail(
        `${label}: reset did not change canvas pixels: ` +
          `${filterIdle.hash} -> ${resetSync.hash}`,
      );
    }
    if (resetSync.hash !== baseline.hash) {
      fail(
        `${label}: reset canvas hash did not match the initial Grayscale frame: ` +
          `${baseline.hash} -> ${resetSync.hash}`,
      );
    }
    assertCacheBounds(resetSync, "reset synchronous snapshot");
    await page.waitForFunction(
      () =>
        window.__imagePlaygroundState?.filterKind === 1 &&
        window.__imagePlaygroundState?.strength === 1,
      null,
      { timeout: 5_000 },
    );
    await page.waitForTimeout(idleWindowMs);
    const resetIdle = await snapshot();
    assertSettled(resetSync, resetIdle, "third idle window");

    spyRestored = await page.evaluate(() => {
      const spy = window.__imageIdleDrawImageSpy;
      if (!spy) {
        return false;
      }
      spy.restore();
      return spy.isRestored();
    });
    if (!spyRestored) {
      fail(`${label}: CanvasRenderingContext2D.drawImage spy was not restored`);
    }
    if (pageErrors.length > 0) {
      fail(`${label}: page error: ${pageErrors.join("; ")}`);
    }
    const cacheFields = current => ({
      entries: current.entries,
      cachedBytes: current.cachedBytes,
      freeEntries: current.freeEntries,
      freeBytes: current.freeBytes,
    });
    return {
      idleWindowMs,
      baseline: {
        uploads: baseline.uploads,
        hits: baseline.hits,
        drawImageCalls: baseline.drawImageCalls,
        canvasHash: baseline.hash,
        distinctColors: baseline.distinctColors,
        cache: cacheFields(baseline),
      },
      idle: {
        uploads: idle.uploads,
        hits: idle.hits,
        drawImageCalls: idle.drawImageCalls,
        canvasHash: idle.hash,
        uploadsDelta: idle.uploads - baseline.uploads,
        hitsDelta: idle.hits - baseline.hits,
        drawImageDelta: idle.drawImageCalls - baseline.drawImageCalls,
        hashStable: idle.hash === baseline.hash,
        cache: cacheFields(idle),
      },
      filter: {
        selected: "2",
        synchronous: {
          uploads: filterSync.uploads,
          hits: filterSync.hits,
          drawImageCalls: filterSync.drawImageCalls,
          uploadsDelta: filterSync.uploads - idle.uploads,
          hitsDelta: filterSync.hits - idle.hits,
          drawImageDelta: filterSync.drawImageCalls - idle.drawImageCalls,
          filterKind: filterSync.filterKind,
          canvasHash: filterSync.hash,
          canvasChanged: filterSync.hash !== idle.hash,
          cache: cacheFields(filterSync),
        },
        settled: {
          uploads: filterIdle.uploads,
          hits: filterIdle.hits,
          drawImageCalls: filterIdle.drawImageCalls,
          canvasHash: filterIdle.hash,
          uploadsDelta: filterIdle.uploads - filterSync.uploads,
          hitsDelta: filterIdle.hits - filterSync.hits,
          drawImageDelta: filterIdle.drawImageCalls - filterSync.drawImageCalls,
          hashStable: filterIdle.hash === filterSync.hash,
          cache: cacheFields(filterIdle),
        },
      },
      reset: {
        synchronous: {
          uploads: resetSync.uploads,
          hits: resetSync.hits,
          drawImageCalls: resetSync.drawImageCalls,
          uploadsDelta: resetSync.uploads - filterIdle.uploads,
          hitsDelta: resetSync.hits - filterIdle.hits,
          drawImageDelta: resetSync.drawImageCalls - filterIdle.drawImageCalls,
          filterKind: resetSync.filterKind,
          strength: resetSync.strength,
          canvasHash: resetSync.hash,
          canvasChanged: resetSync.hash !== filterIdle.hash,
          hashMatchesBaseline: resetSync.hash === baseline.hash,
          cache: cacheFields(resetSync),
        },
        settled: {
          uploads: resetIdle.uploads,
          hits: resetIdle.hits,
          drawImageCalls: resetIdle.drawImageCalls,
          canvasHash: resetIdle.hash,
          uploadsDelta: resetIdle.uploads - resetSync.uploads,
          hitsDelta: resetIdle.hits - resetSync.hits,
          drawImageDelta: resetIdle.drawImageCalls - resetSync.drawImageCalls,
          hashStable: resetIdle.hash === resetSync.hash,
          cache: cacheFields(resetIdle),
        },
      },
      spyRestored,
      pageErrors,
    };
  } finally {
    if (!spyRestored) {
      await page
        .evaluate(() => {
          window.__imageIdleDrawImageSpy?.restore?.();
          return window.__imageIdleDrawImageSpy?.isRestored?.() ?? false;
        })
        .catch(() => {});
    }
    await page.close();
  }
}

async function installGameDrawImageSpy(page, spyName) {
  await page.addInitScript(name => {
    const prototype = CanvasRenderingContext2D.prototype;
    const nativeDrawImage = prototype.drawImage;
    const nativeDescriptor = Object.getOwnPropertyDescriptor(
      prototype,
      "drawImage",
    );
    let calls = 0;
    window[name] = {
      count() {
        return calls;
      },
      restore() {
        if (nativeDescriptor) {
          Object.defineProperty(prototype, "drawImage", nativeDescriptor);
        } else {
          prototype.drawImage = nativeDrawImage;
        }
      },
      isRestored() {
        if (prototype.drawImage !== nativeDrawImage) {
          return false;
        }
        if (!nativeDescriptor) {
          return true;
        }
        const current = Object.getOwnPropertyDescriptor(
          prototype,
          "drawImage",
        );
        return (
          Boolean(current) &&
          current.value === nativeDescriptor.value &&
          current.writable === nativeDescriptor.writable &&
          current.enumerable === nativeDescriptor.enumerable &&
          current.configurable === nativeDescriptor.configurable
        );
      },
    };
    const countingDrawImage = function (...args) {
      if (this?.canvas?.id === "game") {
        calls += 1;
      }
      return nativeDrawImage.apply(this, args);
    };
    if (nativeDescriptor) {
      Object.defineProperty(prototype, "drawImage", {
        ...nativeDescriptor,
        value: countingDrawImage,
      });
    } else {
      prototype.drawImage = countingDrawImage;
    }
  }, spyName);
}

async function restoreGameDrawImageSpy(page, spyName) {
  return page
    .evaluate(name => {
      const spy = window[name];
      if (!spy) {
        return false;
      }
      spy.restore();
      return spy.isRestored();
    }, spyName)
    .catch(() => false);
}

async function snapshotFrameHostOnDemand(page, spyName) {
  return page.evaluate(name => {
    const canvas = document.querySelector("#game");
    const drawingContext = canvas?.getContext("2d");
    let available = false;
    let hash = 0;
    let distinctColors = 0;
    if (canvas && drawingContext) {
      available = true;
      const data = drawingContext.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      let value = 2166136261;
      for (let index = 0; index < data.length; index += 97) {
        value ^= data[index];
        value = Math.imul(value, 16777619);
      }
      hash = value >>> 0;
      const step = Math.max(1, Math.floor(canvas.width / 240));
      const colors = new Set();
      for (let y = 0; y < canvas.height; y += step) {
        for (let x = 0; x < canvas.width; x += step) {
          const offset = (y * canvas.width + x) * 4;
          colors.add(
            ((data[offset] >> 3) << 10) |
              ((data[offset + 1] >> 3) << 5) |
              (data[offset + 2] >> 3),
          );
        }
      }
      distinctColors = colors.size;
    }
    const spy = window[name] ?? null;
    const playToggle = document.querySelector("#play-toggle");
    const pattern = document.querySelector("#pattern");
    const frameSize = document.querySelector("#frame-size");
    const lifecycle = window.__framePlayerLifecycle ?? null;
    const motion = window.__moCreativeMotion ?? null;
    return {
      available,
      canvasWidth: canvas?.width ?? null,
      canvasHeight: canvas?.height ?? null,
      hash,
      distinctColors,
      drawImageCalls: spy?.count?.() ?? -1,
      spyPresent: Boolean(spy),
      samples: window.__framePlayerPerfStats?.samples ?? 0,
      frameCount: window.__framePlayerFrameCount ?? 0,
      ticks: window.__moCreativeRuntimeTickCount ?? 0,
      playText: playToggle?.textContent?.trim() ?? "",
      playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
      playing: lifecycle?.playing ?? null,
      runtimeState: window.__framePlayerState ?? "",
      lifecycle: lifecycle
        ? {
            visibilityHidden: lifecycle.visibilityHidden,
            pageHideSuspended: lifecycle.pageHideSuspended,
            lifecycleHidden: lifecycle.lifecycleHidden,
            exportInterrupted: lifecycle.exportInterrupted,
            playing: lifecycle.playing,
          }
        : null,
      motion: motion
        ? { reduced: motion.reduced ?? null, paused: motion.paused ?? null }
        : null,
      pattern: pattern?.value ?? "",
      frameSize: frameSize?.value ?? "",
    };
  }, spyName);
}

async function snapshotVideoHostOnDemand(page, spyName) {
  return page.evaluate(name => {
    const canvas = document.querySelector("#game");
    const drawingContext = canvas?.getContext("2d");
    let available = false;
    let hash = 0;
    let distinctColors = 0;
    if (canvas && drawingContext) {
      available = true;
      const data = drawingContext.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      let value = 2166136261;
      for (let index = 0; index < data.length; index += 97) {
        value ^= data[index];
        value = Math.imul(value, 16777619);
      }
      hash = value >>> 0;
      const step = Math.max(1, Math.floor(canvas.width / 240));
      const colors = new Set();
      for (let y = 0; y < canvas.height; y += step) {
        for (let x = 0; x < canvas.width; x += step) {
          const offset = (y * canvas.width + x) * 4;
          colors.add(
            ((data[offset] >> 3) << 10) |
              ((data[offset + 1] >> 3) << 5) |
              (data[offset + 2] >> 3),
          );
        }
      }
      distinctColors = colors.size;
    }
    const spy = window[name] ?? null;
    const video = document.querySelector("#video-source");
    const playToggle = document.querySelector("#play-toggle");
    const gate = document.querySelector("#autoplay-gate");
    const state = window.__videoPlayerState ?? null;
    const motion = window.__moCreativeMotion ?? null;
    return {
      available,
      canvasWidth: canvas?.width ?? null,
      canvasHeight: canvas?.height ?? null,
      hash,
      distinctColors,
      drawImageCalls: spy?.count?.() ?? -1,
      spyPresent: Boolean(spy),
      samples: window.__videoPlayerPerfStats?.samples ?? 0,
      frameCount: window.__videoPlayerFrameCount ?? 0,
      ticks: window.__moCreativeRuntimeTickCount ?? 0,
      videoPaused: video?.paused ?? true,
      readyState: video?.readyState ?? 0,
      currentTime: Number.isFinite(video?.currentTime) ? video.currentTime : null,
      duration: Number.isFinite(video?.duration) ? video.duration : null,
      playText: playToggle?.textContent?.trim() ?? "",
      playPressed: playToggle?.getAttribute("aria-pressed") ?? "",
      gateHidden: Boolean(gate?.hidden),
      runtimeState: window.__videoPlayerRunState ?? "",
      seekedObserved: Boolean(window.__videoHostFrameOnDemandSeeked),
      state: state
        ? {
            readyState: state.readyState,
            paused: state.paused,
            ended: state.ended,
            frameCount: state.frameCount,
            lastFrameError: state.lastFrameError,
            reducedMotion: state.reducedMotion,
            motionPaused: state.motionPaused,
            resumeAfterMotion: state.resumeAfterMotion,
            lifecycleHidden: state.lifecycleHidden,
            lifecyclePaused: state.lifecyclePaused,
            resumeAfterLifecycle: state.resumeAfterLifecycle,
          }
        : null,
      motion: motion
        ? { reduced: motion.reduced ?? null, paused: motion.paused ?? null }
        : null,
    };
  }, spyName);
}

async function invokePausedIdleRuntimeTicks(page, spyName) {
  return page.evaluate(name => {
    const runtime = window.__moCreativeRuntime?.exports;
    if (!runtime?.runtime_tick) {
      return { supported: false, timestamps: [], drawImageCalls: -1 };
    }
    const baseMs = performance.now() + 100;
    const timestamps = [];
    for (let index = 1; index <= 8; index += 1) {
      const timestamp = baseMs + index * 10;
      timestamps.push(timestamp);
      runtime.runtime_tick(timestamp);
    }
    const spy = window[name];
    return {
      supported: true,
      baseMs,
      timestamps,
      idleTickCount: 8,
      strictlyIncreasing: timestamps.every(
        (timestamp, index) =>
          index === 0 || timestamp > timestamps[index - 1],
      ),
      drawImageCalls: spy?.count?.() ?? -1,
    };
  }, spyName);
}

function assertPausedSnapshotStable(before, after, label, windowLabel) {
  if (after.drawImageCalls !== before.drawImageCalls) {
    fail(
      `${label}: host drawImage calls grew during ${windowLabel}: ` +
        `${before.drawImageCalls} -> ${after.drawImageCalls}`,
    );
  }
  if (after.samples !== before.samples) {
    fail(
      `${label}: frame timing samples grew during ${windowLabel}: ` +
        `${before.samples} -> ${after.samples}`,
    );
  }
  if (after.frameCount !== before.frameCount) {
    fail(
      `${label}: frame count grew during ${windowLabel}: ` +
        `${before.frameCount} -> ${after.frameCount}`,
    );
  }
  if (after.ticks !== before.ticks) {
    fail(
      `${label}: shared runtime ticks grew during ${windowLabel}: ` +
        `${before.ticks} -> ${after.ticks}`,
    );
  }
  if (!after.available || after.hash !== before.hash) {
    fail(
      `${label}: canvas pixels changed during ${windowLabel}: ` +
        `${before.hash} -> ${after.hash}`,
    );
  }
  if (after.distinctColors !== before.distinctColors) {
    fail(
      `${label}: canvas distinct colors changed during ${windowLabel}: ` +
        `${before.distinctColors} -> ${after.distinctColors}`,
    );
  }
}

async function inspectFrameHostFrameOnDemand(context, origin, entry) {
  const label = `${entry.title} host frame on-demand`;
  const spyName = "__frameHostFrameOnDemandDrawImageSpy";
  const pauseSettleMs = 150;
  const idleSettleMs = 120;
  const idleWindowMs = 400;
  const playingWindowMs = 600;
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  let spyRestored = false;
  let probe = null;
  try {
    await installGameDrawImageSpy(page, spyName);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(`${label}: expected HTTP 200, got ${response?.status() ?? "none"}`);
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () =>
        window.__framePlayerState === "running" &&
        window.__framePlayerLifecycle?.playing === true &&
        (window.__framePlayerFrameCount ?? 0) >= 1 &&
        (window.__framePlayerPerfStats?.samples ?? 0) >= 1,
      null,
      { timeout: 30_000 },
    );
    const initial = await snapshotFrameHostOnDemand(page, spyName);
    if (!initial.available || initial.distinctColors < 6) {
      fail(`${label}: initial frame canvas is blank: ${JSON.stringify(initial)}`);
    }
    if (initial.drawImageCalls < 1) {
      fail(`${label}: initial host frame draw was not observed: ${JSON.stringify(initial)}`);
    }
    if (initial.frameCount < 1 || initial.samples < 1) {
      fail(`${label}: initial frame upload counters are missing: ${JSON.stringify(initial)}`);
    }
    if (initial.playing !== true || initial.playPressed !== "true") {
      fail(`${label}: initial playing state is unexpected: ${JSON.stringify(initial)}`);
    }

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      () =>
        window.__framePlayerLifecycle?.playing === false &&
        window.__moCreativeMotion?.paused === true &&
        document.querySelector("#play-toggle")?.textContent?.trim() === "播放" &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "false",
      null,
      { timeout: 5_000 },
    );
    const pausedAfterStop = await snapshotFrameHostOnDemand(page, spyName);
    await page.waitForTimeout(pauseSettleMs);
    const paused = await snapshotFrameHostOnDemand(page, spyName);
    assertPausedSnapshotStable(
      pausedAfterStop,
      paused,
      label,
      "pause settle",
    );
    if (
      paused.playing !== false ||
      paused.motion?.paused !== true ||
      paused.playText !== "播放" ||
      paused.playPressed !== "false"
    ) {
      fail(`${label}: paused state is unexpected: ${JSON.stringify(paused)}`);
    }

    const directTicks = await invokePausedIdleRuntimeTicks(page, spyName);
    if (!directTicks.supported || !directTicks.strictlyIncreasing) {
      fail(`${label}: exported runtime_tick is unavailable or timestamps are invalid`);
    }
    await page.waitForTimeout(idleSettleMs);
    const idleTicks = await snapshotFrameHostOnDemand(page, spyName);
    assertPausedSnapshotStable(paused, idleTicks, label, "paused idle ticks");
    if (idleTicks.drawImageCalls !== directTicks.drawImageCalls) {
      fail(`${label}: idle runtime_tick changed host drawImage calls`);
    }
    await page.waitForTimeout(idleWindowMs);
    const idle = await snapshotFrameHostOnDemand(page, spyName);
    assertPausedSnapshotStable(idleTicks, idle, label, "paused idle window");

    await page.locator("#pattern").selectOption("1");
    await page.waitForFunction(
      counts =>
        (window.__framePlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__framePlayerFrameCount ?? 0) > counts.frameCount,
      { samples: idle.samples, frameCount: idle.frameCount },
      { timeout: 5_000 },
    );
    const patternWake = await snapshotFrameHostOnDemand(page, spyName);
    const patternSamplesDelta = patternWake.samples - idle.samples;
    const patternFrameDelta = patternWake.frameCount - idle.frameCount;
    const patternDrawDelta =
      patternWake.drawImageCalls - idle.drawImageCalls;
    if (
      patternWake.pattern !== "1" ||
      patternSamplesDelta !== 1 ||
      patternFrameDelta !== 1 ||
      patternDrawDelta !== 1
    ) {
      fail(
        `${label}: paused pattern change did not produce one upload and one ` +
          `synchronous draw: ${JSON.stringify({ patternWake, idle })}`,
      );
    }
    if (!patternWake.available || patternWake.distinctColors < 6) {
      fail(`${label}: paused pattern wake canvas is blank: ${JSON.stringify(patternWake)}`);
    }
    if (patternWake.hash === idle.hash) {
      fail(`${label}: paused pattern wake did not change canvas pixels`);
    }
    await page.waitForTimeout(idleWindowMs);
    const patternIdle = await snapshotFrameHostOnDemand(page, spyName);
    assertPausedSnapshotStable(
      patternWake,
      patternIdle,
      label,
      "pattern wake idle window",
    );

    await page.locator("#frame-size").selectOption("320x180");
    await page.waitForFunction(
      counts =>
        (window.__framePlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__framePlayerFrameCount ?? 0) > counts.frameCount,
      { samples: patternIdle.samples, frameCount: patternIdle.frameCount },
      { timeout: 5_000 },
    );
    const frameSizeWake = await snapshotFrameHostOnDemand(page, spyName);
    const frameSizeSamplesDelta = frameSizeWake.samples - patternIdle.samples;
    const frameSizeFrameDelta =
      frameSizeWake.frameCount - patternIdle.frameCount;
    const frameSizeDrawDelta =
      frameSizeWake.drawImageCalls - patternIdle.drawImageCalls;
    if (
      frameSizeWake.frameSize !== "320x180" ||
      frameSizeSamplesDelta !== 1 ||
      frameSizeFrameDelta !== 1 ||
      frameSizeDrawDelta !== 1
    ) {
      fail(
        `${label}: paused frame-size change did not produce one upload and ` +
          `one synchronous draw: ${JSON.stringify({ frameSizeWake, patternIdle })}`,
      );
    }
    if (!frameSizeWake.available || frameSizeWake.distinctColors < 6) {
      fail(`${label}: paused frame-size wake canvas is blank: ${JSON.stringify(frameSizeWake)}`);
    }
    await page.waitForTimeout(idleWindowMs);
    const frameSizeIdle = await snapshotFrameHostOnDemand(page, spyName);
    assertPausedSnapshotStable(
      frameSizeWake,
      frameSizeIdle,
      label,
      "frame-size wake idle window",
    );

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      counts =>
        window.__framePlayerLifecycle?.playing === true &&
        window.__moCreativeMotion?.paused === false &&
        document.querySelector("#play-toggle")?.textContent?.trim() === "暂停" &&
        document.querySelector("#play-toggle")?.getAttribute("aria-pressed") ===
          "true" &&
        (window.__framePlayerPerfStats?.samples ?? 0) > counts.samples &&
        (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks,
      { samples: frameSizeIdle.samples, ticks: frameSizeIdle.ticks },
      { timeout: 8_000 },
    );
    const playingStart = await snapshotFrameHostOnDemand(page, spyName);
    await page.waitForTimeout(playingWindowMs);
    const playingEnd = await snapshotFrameHostOnDemand(page, spyName);
    const playingSamplesDelta = playingEnd.samples - playingStart.samples;
    const playingFrameDelta = playingEnd.frameCount - playingStart.frameCount;
    const playingDrawDelta = playingEnd.drawImageCalls - playingStart.drawImageCalls;
    const playingTicksDelta = playingEnd.ticks - playingStart.ticks;
    if (
      playingSamplesDelta <= 0 ||
      playingTicksDelta <= 0 ||
      playingDrawDelta !== playingSamplesDelta
    ) {
      fail(
        `${label}: playing draws did not track committed uploads: ` +
          `samples ${playingStart.samples} -> ${playingEnd.samples}, ` +
          `drawImage ${playingStart.drawImageCalls} -> ${playingEnd.drawImageCalls}, ` +
          `ticks ${playingStart.ticks} -> ${playingEnd.ticks}`,
      );
    }
    if (!playingEnd.available || playingEnd.distinctColors < 6) {
      fail(`${label}: playing canvas is blank: ${JSON.stringify(playingEnd)}`);
    }
    if (playingEnd.hash === playingStart.hash) {
      fail(`${label}: playing window did not change canvas pixels`);
    }
    if (
      playingStart.playing !== true ||
      playingEnd.playing !== true ||
      playingEnd.motion?.paused !== false ||
      playingEnd.playPressed !== "true"
    ) {
      fail(`${label}: playing state did not remain active`);
    }

    probe = {
      pauseSettleMs,
      idleSettleMs,
      idleWindowMs,
      playingWindowMs,
      initial,
      paused,
      idleTicks: {
        count: directTicks.idleTickCount,
        baseMs: directTicks.baseMs,
        timestamps: directTicks.timestamps,
        strictlyIncreasing: directTicks.strictlyIncreasing,
        snapshot: idleTicks,
        drawImageDelta: idleTicks.drawImageCalls - paused.drawImageCalls,
        samplesDelta: idleTicks.samples - paused.samples,
        frameCountDelta: idleTicks.frameCount - paused.frameCount,
        ticksDelta: idleTicks.ticks - paused.ticks,
        hashStable: idleTicks.hash === paused.hash,
      },
      idle: {
        snapshot: idle,
        drawImageDelta: idle.drawImageCalls - idleTicks.drawImageCalls,
        samplesDelta: idle.samples - idleTicks.samples,
        frameCountDelta: idle.frameCount - idleTicks.frameCount,
        ticksDelta: idle.ticks - idleTicks.ticks,
        hashStable: idle.hash === idleTicks.hash,
      },
      pattern: {
        selected: "1",
        wake: {
          snapshot: patternWake,
          samplesDelta: patternSamplesDelta,
          frameCountDelta: patternFrameDelta,
          drawImageDelta: patternDrawDelta,
          canvasChanged: patternWake.hash !== idle.hash,
        },
        settled: {
          snapshot: patternIdle,
          samplesDelta: patternIdle.samples - patternWake.samples,
          frameCountDelta: patternIdle.frameCount - patternWake.frameCount,
          drawImageDelta: patternIdle.drawImageCalls - patternWake.drawImageCalls,
          ticksDelta: patternIdle.ticks - patternWake.ticks,
          hashStable: patternIdle.hash === patternWake.hash,
        },
      },
      frameSize: {
        selected: "320x180",
        wake: {
          snapshot: frameSizeWake,
          samplesDelta: frameSizeSamplesDelta,
          frameCountDelta: frameSizeFrameDelta,
          drawImageDelta: frameSizeDrawDelta,
          canvasChanged: frameSizeWake.hash !== patternIdle.hash,
        },
        settled: {
          snapshot: frameSizeIdle,
          samplesDelta: frameSizeIdle.samples - frameSizeWake.samples,
          frameCountDelta: frameSizeIdle.frameCount - frameSizeWake.frameCount,
          drawImageDelta:
            frameSizeIdle.drawImageCalls - frameSizeWake.drawImageCalls,
          ticksDelta: frameSizeIdle.ticks - frameSizeWake.ticks,
          hashStable: frameSizeIdle.hash === frameSizeWake.hash,
        },
      },
      playing: {
        start: playingStart,
        end: playingEnd,
        samplesDelta: playingSamplesDelta,
        frameCountDelta: playingFrameDelta,
        drawImageDelta: playingDrawDelta,
        ticksDelta: playingTicksDelta,
        drawImageEqualsSamples: playingDrawDelta === playingSamplesDelta,
        canvasChanged: playingEnd.hash !== playingStart.hash,
        hashStable: playingEnd.hash === playingStart.hash,
      },
      spyRestored: false,
      pageErrors,
    };
  } finally {
    spyRestored = await restoreGameDrawImageSpy(page, spyName);
    await page.close();
  }
  if (!spyRestored) {
    fail(
      `${label}: CanvasRenderingContext2D.drawImage spy was not restored`,
    );
  }
  if (pageErrors.length > 0) {
    fail(`${label}: page error: ${pageErrors.join("; ")}`);
  }
  probe.spyRestored = spyRestored;
  probe.pageErrors = pageErrors;
  return probe;
}

async function inspectVideoHostFrameOnDemand(context, origin, entry) {
  const label = `${entry.title} host frame on-demand`;
  const spyName = "__videoHostFrameOnDemandDrawImageSpy";
  const pauseSettleMs = 180;
  const idleSettleMs = 120;
  const idleWindowMs = 400;
  const playingWindowMs = 600;
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  let spyRestored = false;
  let probe = null;
  try {
    await installGameDrawImageSpy(page, spyName);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const response = await page.goto(`${origin}/${entry.path}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(`${label}: expected HTTP 200, got ${response?.status() ?? "none"}`);
    }
    await page.waitForSelector("#game", {
      state: "attached",
      timeout: 20_000,
    });
    await page.waitForFunction(
      () =>
        window.__videoPlayerRunState === "running" &&
        (window.__videoPlayerState?.readyState ?? 0) >= 2 &&
        (window.__videoPlayerFrameCount ?? 0) >= 1 &&
        (window.__videoPlayerPerfStats?.samples ?? 0) >= 1 &&
        window.__videoHostFrameOnDemandDrawImageSpy?.count?.() >= 1,
      null,
      { timeout: 30_000 },
    );
    const initial = await snapshotVideoHostOnDemand(page, spyName);
    if (!initial.available || initial.distinctColors < 6) {
      fail(`${label}: initial video canvas is blank: ${JSON.stringify(initial)}`);
    }
    if (initial.drawImageCalls < 1) {
      fail(`${label}: initial video frame draw was not observed: ${JSON.stringify(initial)}`);
    }
    if (initial.frameCount < 1 || initial.samples < 1) {
      fail(`${label}: initial video upload counters are missing: ${JSON.stringify(initial)}`);
    }

    await page.waitForFunction(
      () => {
        const video = document.querySelector("#video-source");
        if (!video) {
          return false;
        }
        if (!video.paused) {
          return true;
        }
        return document.querySelector("#autoplay-gate")?.hidden === false;
      },
      null,
      { timeout: 8_000 },
    );
    const beforeAutoplayGate = await snapshotVideoHostOnDemand(page, spyName);
    let autoplayGateClicked = false;
    if (beforeAutoplayGate.videoPaused) {
      if (beforeAutoplayGate.gateHidden) {
        fail(`${label}: autoplay paused without exposing #start-playback`);
      }
      await page.locator("#start-playback").click();
      autoplayGateClicked = true;
    }
    await page.waitForFunction(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const playToggle = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.paused === false &&
          playToggle?.textContent?.trim() === "暂停" &&
          playToggle?.getAttribute("aria-pressed") === "true"
        );
      },
      null,
      { timeout: 8_000 },
    );
    const playingInitial = await snapshotVideoHostOnDemand(page, spyName);
    if (
      playingInitial.videoPaused !== false ||
      playingInitial.state?.paused !== false ||
      playingInitial.playPressed !== "true"
    ) {
      fail(`${label}: initial playback state is unexpected`);
    }

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      () => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const playToggle = document.querySelector("#play-toggle");
        return (
          video?.paused === true &&
          state?.paused === true &&
          window.__moCreativeMotion?.paused === true &&
          playToggle?.textContent?.trim() === "播放" &&
          playToggle?.getAttribute("aria-pressed") === "false"
        );
      },
      null,
      { timeout: 5_000 },
    );
    const pausedAfterStop = await snapshotVideoHostOnDemand(page, spyName);
    await page.waitForTimeout(pauseSettleMs);
    const paused = await snapshotVideoHostOnDemand(page, spyName);
    assertPausedSnapshotStable(
      pausedAfterStop,
      paused,
      label,
      "pause settle",
    );
    if (
      paused.videoPaused !== true ||
      paused.state?.paused !== true ||
      paused.motion?.paused !== true ||
      paused.playPressed !== "false"
    ) {
      fail(`${label}: video paused state is unexpected: ${JSON.stringify(paused)}`);
    }

    const directTicks = await invokePausedIdleRuntimeTicks(page, spyName);
    if (!directTicks.supported || !directTicks.strictlyIncreasing) {
      fail(`${label}: exported runtime_tick is unavailable or timestamps are invalid`);
    }
    await page.waitForTimeout(idleSettleMs);
    const idleTicks = await snapshotVideoHostOnDemand(page, spyName);
    assertPausedSnapshotStable(paused, idleTicks, label, "paused idle ticks");
    if (idleTicks.drawImageCalls !== directTicks.drawImageCalls) {
      fail(`${label}: idle runtime_tick changed host drawImage calls`);
    }
    await page.waitForTimeout(idleWindowMs);
    const idle = await snapshotVideoHostOnDemand(page, spyName);
    assertPausedSnapshotStable(idleTicks, idle, label, "paused idle window");

    const seek = await page.evaluate(previous => {
      const video = document.querySelector("#video-source");
      const seekInput = document.querySelector("#seek");
      if (
        !(video instanceof HTMLVideoElement) ||
        !(seekInput instanceof HTMLInputElement) ||
        !Number.isFinite(video.duration) ||
        video.duration <= 0 ||
        !Number.isFinite(video.currentTime)
      ) {
        return { supported: false, target: null };
      }
      const current = video.currentTime;
      const duration = video.duration;
      const candidates = [current + 0.8, current - 0.8, duration * 0.5];
      const target = candidates.find(
        candidate =>
          Number.isFinite(candidate) &&
          candidate >= 0.05 &&
          candidate <= duration - 0.05 &&
          Math.abs(candidate - current) >= 0.4,
      );
      if (target === undefined) {
        return { supported: false, target: null };
      }
      window.__videoHostFrameOnDemandSeeked = false;
      const onSeeked = () => {
        window.__videoHostFrameOnDemandSeeked = true;
        window.__videoHostFrameOnDemandSeekedAt = video.currentTime;
        video.removeEventListener("seeked", onSeeked);
      };
      video.addEventListener("seeked", onSeeked);
      seekInput.value = String(target);
      seekInput.dispatchEvent(new Event("input", { bubbles: true }));
      return {
        supported: true,
        previous: previous,
        target: Number(target.toFixed(3)),
        duration,
      };
    }, idle.currentTime);
    if (!seek.supported || !Number.isFinite(seek.target)) {
      fail(`${label}: could not select a finite paused seek target`);
    }
    await page.waitForFunction(
      ({ target, samples, frameCount }) => {
        const video = document.querySelector("#video-source");
        return (
          window.__videoHostFrameOnDemandSeeked === true &&
          video &&
          Math.abs(video.currentTime - target) < 0.35 &&
          (window.__videoPlayerPerfStats?.samples ?? 0) > samples &&
          (window.__videoPlayerFrameCount ?? 0) > frameCount
        );
      },
      {
        target: seek.target,
        samples: idle.samples,
        frameCount: idle.frameCount,
      },
      { timeout: 5_000 },
    );
    const seekWake = await snapshotVideoHostOnDemand(page, spyName);
    const seekSamplesDelta = seekWake.samples - idle.samples;
    const seekFrameDelta = seekWake.frameCount - idle.frameCount;
    const seekDrawDelta = seekWake.drawImageCalls - idle.drawImageCalls;
    if (
      !seekWake.seekedObserved ||
      seekSamplesDelta !== 1 ||
      seekFrameDelta !== 1 ||
      seekDrawDelta !== 1
    ) {
      fail(
        `${label}: paused seek did not produce one upload and one draw: ` +
          JSON.stringify({ seek, seekWake, idle }),
      );
    }
    if (
      seekWake.videoPaused !== true ||
      seekWake.state?.paused !== true ||
      seekWake.motion?.paused !== true
    ) {
      fail(`${label}: paused seek unexpectedly resumed playback`);
    }
    if (!seekWake.available || seekWake.distinctColors < 6) {
      fail(`${label}: paused seek wake canvas is blank: ${JSON.stringify(seekWake)}`);
    }
    if (seekWake.hash === idle.hash) {
      fail(`${label}: paused seek did not change canvas pixels`);
    }
    await page.waitForTimeout(idleWindowMs);
    const seekIdle = await snapshotVideoHostOnDemand(page, spyName);
    assertPausedSnapshotStable(
      seekWake,
      seekIdle,
      label,
      "seek wake idle window",
    );
    if (Math.abs(seekIdle.currentTime - seekWake.currentTime) >= 0.02) {
      fail(`${label}: paused seek media clock moved during idle window`);
    }

    await page.locator("#play-toggle").click();
    await page.waitForFunction(
      counts => {
        const video = document.querySelector("#video-source");
        const state = window.__videoPlayerState;
        const playToggle = document.querySelector("#play-toggle");
        return (
          video?.paused === false &&
          state?.paused === false &&
          window.__moCreativeMotion?.paused === false &&
          playToggle?.textContent?.trim() === "暂停" &&
          playToggle?.getAttribute("aria-pressed") === "true" &&
          (window.__videoPlayerPerfStats?.samples ?? 0) > counts.samples &&
          (window.__moCreativeRuntimeTickCount ?? 0) > counts.ticks
        );
      },
      { samples: seekIdle.samples, ticks: seekIdle.ticks },
      { timeout: 8_000 },
    );
    const playingStart = await snapshotVideoHostOnDemand(page, spyName);
    await page.waitForTimeout(playingWindowMs);
    const playingEnd = await snapshotVideoHostOnDemand(page, spyName);
    const playingSamplesDelta = playingEnd.samples - playingStart.samples;
    const playingFrameDelta = playingEnd.frameCount - playingStart.frameCount;
    const playingDrawDelta =
      playingEnd.drawImageCalls - playingStart.drawImageCalls;
    const playingTicksDelta = playingEnd.ticks - playingStart.ticks;
    if (
      playingSamplesDelta <= 0 ||
      playingTicksDelta <= 0 ||
      playingDrawDelta !== playingSamplesDelta
    ) {
      fail(
        `${label}: playing draws did not track committed uploads: ` +
          `samples ${playingStart.samples} -> ${playingEnd.samples}, ` +
          `drawImage ${playingStart.drawImageCalls} -> ${playingEnd.drawImageCalls}, ` +
          `ticks ${playingStart.ticks} -> ${playingEnd.ticks}`,
      );
    }
    if (!playingEnd.available || playingEnd.distinctColors < 6) {
      fail(`${label}: playing video canvas is blank: ${JSON.stringify(playingEnd)}`);
    }
    if (playingEnd.hash === playingStart.hash) {
      fail(`${label}: playing video window did not change canvas pixels`);
    }
    if (
      playingStart.videoPaused !== false ||
      playingEnd.videoPaused !== false ||
      playingEnd.state?.paused !== false ||
      playingEnd.motion?.paused !== false ||
      playingEnd.playPressed !== "true"
    ) {
      fail(`${label}: video playing state did not remain active`);
    }

    probe = {
      pauseSettleMs,
      idleSettleMs,
      idleWindowMs,
      playingWindowMs,
      initial,
      autoplayGateClicked,
      playingInitial,
      paused,
      idleTicks: {
        count: directTicks.idleTickCount,
        baseMs: directTicks.baseMs,
        timestamps: directTicks.timestamps,
        strictlyIncreasing: directTicks.strictlyIncreasing,
        snapshot: idleTicks,
        drawImageDelta: idleTicks.drawImageCalls - paused.drawImageCalls,
        samplesDelta: idleTicks.samples - paused.samples,
        frameCountDelta: idleTicks.frameCount - paused.frameCount,
        ticksDelta: idleTicks.ticks - paused.ticks,
        hashStable: idleTicks.hash === paused.hash,
      },
      idle: {
        snapshot: idle,
        drawImageDelta: idle.drawImageCalls - idleTicks.drawImageCalls,
        samplesDelta: idle.samples - idleTicks.samples,
        frameCountDelta: idle.frameCount - idleTicks.frameCount,
        ticksDelta: idle.ticks - idleTicks.ticks,
        hashStable: idle.hash === idleTicks.hash,
        mediaClockDelta:
          Number.isFinite(idle.currentTime) && Number.isFinite(idleTicks.currentTime)
            ? idle.currentTime - idleTicks.currentTime
            : null,
      },
      seek: {
        target: seek.target,
        previous: seek.previous,
        duration: seek.duration,
        wake: {
          snapshot: seekWake,
          samplesDelta: seekSamplesDelta,
          frameCountDelta: seekFrameDelta,
          drawImageDelta: seekDrawDelta,
          canvasChanged: seekWake.hash !== idle.hash,
          mediaClockTargetDelta:
            seekWake.currentTime === null
              ? null
              : seekWake.currentTime - seek.target,
        },
        settled: {
          snapshot: seekIdle,
          samplesDelta: seekIdle.samples - seekWake.samples,
          frameCountDelta: seekIdle.frameCount - seekWake.frameCount,
          drawImageDelta: seekIdle.drawImageCalls - seekWake.drawImageCalls,
          ticksDelta: seekIdle.ticks - seekWake.ticks,
          hashStable: seekIdle.hash === seekWake.hash,
          mediaClockDelta:
            seekIdle.currentTime === null || seekWake.currentTime === null
              ? null
              : seekIdle.currentTime - seekWake.currentTime,
        },
      },
      playing: {
        start: playingStart,
        end: playingEnd,
        samplesDelta: playingSamplesDelta,
        frameCountDelta: playingFrameDelta,
        drawImageDelta: playingDrawDelta,
        ticksDelta: playingTicksDelta,
        drawImageEqualsSamples: playingDrawDelta === playingSamplesDelta,
        canvasChanged: playingEnd.hash !== playingStart.hash,
        hashStable: playingEnd.hash === playingStart.hash,
        mediaClockDelta:
          Number.isFinite(playingStart.currentTime) &&
          Number.isFinite(playingEnd.currentTime)
            ? playingEnd.currentTime - playingStart.currentTime
            : null,
      },
      spyRestored: false,
      pageErrors,
    };
  } finally {
    spyRestored = await restoreGameDrawImageSpy(page, spyName);
    await page.close();
  }
  if (!spyRestored) {
    fail(
      `${label}: CanvasRenderingContext2D.drawImage spy was not restored`,
    );
  }
  if (pageErrors.length > 0) {
    fail(`${label}: page error: ${pageErrors.join("; ")}`);
  }
  probe.spyRestored = spyRestored;
  probe.pageErrors = pageErrors;
  return probe;
}

async function inspectImageHostAbi(page, label) {
  const result = await page.evaluate(() => {
    const runtime = window.__moCreativeRuntime;
    const imports = runtime?.imports;
    const ctx = runtime?.ctx;
    const stats = window.__moCreativeImageCacheStats;
    if (!imports || !ctx || !stats) {
      return { available: false };
    }

    const pack = (r, g, b, a) => r | (g << 8) | (b << 16) | (a << 24);
    const wordBytes = word => [
      word & 0xff,
      (word >>> 8) & 0xff,
      (word >>> 16) & 0xff,
      (word >>> 24) & 0xff,
    ];
    const background = [255, 0, 255, 255];
    const backgroundStyle = "#ff00ff";
    const snapshotStats = () => ({ ...stats });
    const bytesEqual = (actual, expected) =>
      actual.length === expected.length &&
      expected.every((value, index) => actual[index] === value);
    const pixelAt = (pixels, width, x, y) => {
      const offset = (y * width + x) * 4;
      return [
        pixels[offset],
        pixels[offset + 1],
        pixels[offset + 2],
        pixels[offset + 3],
      ];
    };
    const draw = (handle, width, height) =>
      imports.draw_image(handle, 0, 0, width, height, 1, 0, 0, 0, 0, 0);
    const runCanvasProbe = (width, height, paint) => {
      const saved = ctx.getImageData(0, 0, width, height);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = backgroundStyle;
      ctx.fillRect(0, 0, width, height);
      paint();
      const pixels = ctx.getImageData(0, 0, width, height).data;
      ctx.restore();
      ctx.putImageData(saved, 0, 0);
      return pixels;
    };
    const nativeDataViewSetInt32 = DataView.prototype.setInt32;
    const nativeDataViewSetInt32Descriptor = Object.getOwnPropertyDescriptor(
      DataView.prototype,
      "setInt32",
    );
    let dataViewSetInt32Calls = 0;
    const countingDataViewSetInt32 = function (...args) {
      dataViewSetInt32Calls += 1;
      return nativeDataViewSetInt32.apply(this, args);
    };
    const restoreDataViewSetInt32 = () => {
      if (nativeDataViewSetInt32Descriptor) {
        Object.defineProperty(
          DataView.prototype,
          "setInt32",
          nativeDataViewSetInt32Descriptor,
        );
      } else {
        DataView.prototype.setInt32 = nativeDataViewSetInt32;
      }
    };
    const measureDataViewSetInt32Calls = action => {
      const before = dataViewSetInt32Calls;
      if (nativeDataViewSetInt32Descriptor) {
        Object.defineProperty(DataView.prototype, "setInt32", {
          ...nativeDataViewSetInt32Descriptor,
          value: countingDataViewSetInt32,
        });
      } else {
        DataView.prototype.setInt32 = countingDataViewSetInt32;
      }
      try {
        action();
      } finally {
        restoreDataViewSetInt32();
      }
      return dataViewSetInt32Calls - before;
    };
    const isDataViewSetInt32Restored = () => {
      if (DataView.prototype.setInt32 !== nativeDataViewSetInt32) {
        return false;
      }
      if (!nativeDataViewSetInt32Descriptor) {
        return true;
      }
      const current = Object.getOwnPropertyDescriptor(
        DataView.prototype,
        "setInt32",
      );
      return (
        Boolean(current) &&
        current.value === nativeDataViewSetInt32Descriptor.value &&
        current.writable === nativeDataViewSetInt32Descriptor.writable &&
        current.enumerable === nativeDataViewSetInt32Descriptor.enumerable &&
        current.configurable === nativeDataViewSetInt32Descriptor.configurable
      );
    };

    const invalidDimensionCases = [
      ["zero-width", 0, 4],
      ["zero-height", 4, 0],
      ["negative-width", -1, 4],
      ["negative-height", 4, -1],
      ["fractional-width", 1.5, 4],
      ["fractional-height", 4, 2.5],
      ["nan-width", NaN, 4],
      ["infinite-height", 4, Infinity],
      ["over-64mib-width", 4097, 4096],
      ["over-64mib-height", 4096, 4097],
      ["unsafe-byte-length", 4.3e15, 1],
      ["oversized-square", 65536, 65536],
      ["overflowing-product", 1e10, 1e10],
    ];
    const cacheStatsBeforeInvalid = snapshotStats();
    const beginImageInvalid = invalidDimensionCases.map(([, width, height]) =>
      imports.begin_image(width, height),
    );
    const beginCachedInvalid = invalidDimensionCases.map(([, width, height]) =>
      imports.begin_cached_image(width, height, 0x7fffffff, 0x7fffffff),
    );
    const cacheStatsAfterInvalid = snapshotStats();
    const cacheStatsUnchanged = Object.keys(cacheStatsBeforeInvalid).every(
      key => cacheStatsBeforeInvalid[key] === cacheStatsAfterInvalid[key],
    );
    for (let index = 0; index < 10; index += 1) {
      imports.begin_cached_image(
        1,
        1,
        0x6f000000 + index,
        0x6e000000 + index,
      );
    }
    const cacheStatsBeforeOversized = snapshotStats();
    const oversizedHandle = imports.begin_cached_image(
      2048,
      4097,
      0x33333333,
      0x55555555,
    );
    const oversizedHandleNonzero =
      Number.isSafeInteger(oversizedHandle) && oversizedHandle > 0;
    const oversizedReadyBeforeCommit = imports.cached_image_ready(oversizedHandle);
    imports.release_image(oversizedHandle);
    const oversizedReadyAfterRelease = imports.cached_image_ready(oversizedHandle);
    const secondOversizedHandle = imports.begin_cached_image(
      2048,
      4097,
      0x33333333,
      0x55555555,
    );
    const oversizedNotCached =
      Number.isSafeInteger(secondOversizedHandle) &&
      secondOversizedHandle > oversizedHandle;
    imports.release_image(secondOversizedHandle);
    const cacheStatsAfterOversized = snapshotStats();
    const oversizedCacheStatsUnchanged = Object.keys(
      cacheStatsBeforeOversized,
    ).every(key => cacheStatsBeforeOversized[key] === cacheStatsAfterOversized[key]);

    const p0 = pack(255, 0, 0, 255);
    const p1 = pack(0, 255, 0, 255);
    const p2 = pack(0, 0, 255, 255);
    const p3 = pack(255, 255, 0, 255);
    const garbage = pack(1, 2, 3, 4);
    const garbageWords = [
      garbage,
      garbage,
      garbage,
      garbage,
      garbage,
      garbage,
      garbage,
      garbage,
    ];

    const smallHandle = imports.begin_image(2, 2);
    imports.image_chunk(smallHandle, 0, p0, p1, p2);
    const partialPixels = runCanvasProbe(2, 2, () =>
      draw(smallHandle, 2, 2),
    );
    const partialChunkZeroFill = bytesEqual(partialPixels, [
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, ...background,
    ]);
    imports.image_chunk(
      smallHandle,
      0,
      p0,
      p1,
      p2,
      p3,
      garbage,
      garbage,
      garbage,
      garbage,
    );
    const trailingPixels = runCanvasProbe(2, 2, () =>
      draw(smallHandle, 2, 2),
    );
    const trailingWordsIgnored = bytesEqual(trailingPixels, [
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255,
    ]);

    const invalidChunkCalls = [
      [smallHandle, -1],
      [smallHandle, 1],
      [smallHandle, 0.5],
      [smallHandle, NaN],
      [smallHandle, Infinity],
      [smallHandle, 4.3e15],
      [999999999, 0],
    ];
    let invalidChunkThrew = false;
    for (const [handle, chunk] of invalidChunkCalls) {
      try {
        imports.image_chunk(handle, chunk, ...garbageWords);
      } catch (error) {
        invalidChunkThrew = true;
      }
    }
    const invalidChunkPixels = runCanvasProbe(2, 2, () =>
      draw(smallHandle, 2, 2),
    );
    const invalidChunkPixelsStable = bytesEqual(
      invalidChunkPixels,
      trailingPixels,
    );

    const invalidDrawPixels = runCanvasProbe(2, 2, () => {
      imports.draw_image(smallHandle, 0, 0, 0, 2, 1, 0, 0, 0, 0, 0);
      imports.draw_image(smallHandle, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0);
      imports.draw_image(smallHandle, 0, 0, -2, 2, 1, 0, 0, 0, 0, 0);
      imports.draw_image(999999999, 0, 0, 2, 2, 1, 0, 0, 0, 0, 0);
    });
    const invalidDrawNoOp = bytesEqual(invalidDrawPixels, [
      ...background,
      ...background,
      ...background,
      ...background,
    ]);

    let invalidHandleThrew = false;
    try {
      imports.image_chunk(999999999, 0, ...garbageWords);
      imports.commit_cached_image(999999999);
      imports.end_image(999999999);
    } catch (error) {
      invalidHandleThrew = true;
    }
    const invalidHandleReady = imports.cached_image_ready(999999999);

    imports.end_image(smallHandle);
    const reusedHandle = imports.begin_image(2, 2);
    imports.image_chunk(reusedHandle, 0, pack(10, 20, 30, 255));
    const reusedPixels = runCanvasProbe(2, 2, () =>
      draw(reusedHandle, 2, 2),
    );
    const reusedBufferCleared = bytesEqual(reusedPixels, [
      10,
      20,
      30,
      255,
      ...background,
      ...background,
      ...background,
    ]);
    imports.end_image(reusedHandle);

    const staleHandle = imports.begin_cached_image(
      2,
      2,
      0x11111111,
      0x22222222,
    );
    const stalePixels = [p0, p1, p2, p3];
    imports.image_chunk(staleHandle, 0, ...stalePixels);
    imports.commit_cached_image(staleHandle);
    for (let index = 0; index < 10; index += 1) {
      imports.begin_cached_image(
        1,
        1,
        0x71000000 + index,
        0x31000000 + index,
      );
    }
    const reusedCachedHandle = imports.begin_cached_image(
      2,
      2,
      0x66666666,
      0x77777777,
    );
    imports.image_chunk(reusedCachedHandle, 0, p0, p1, p2);
    imports.commit_cached_image(reusedCachedHandle);
    const reusedCachedPixels = runCanvasProbe(2, 2, () =>
      draw(reusedCachedHandle, 2, 2),
    );
    const reusedCachedZeroFill = bytesEqual(reusedCachedPixels, [
      ...wordBytes(p0),
      ...wordBytes(p1),
      ...wordBytes(p2),
      ...background,
    ]);

    const cachedPixels = [p0, p1, p2, p3, pack(20, 30, 40, 255), pack(50, 60, 70, 255)];
    const cachedHandle = imports.begin_cached_image(
      3,
      2,
      0x4d4f,
      0x4142,
    );
    const cachedReadyBeforeCommit = imports.cached_image_ready(cachedHandle);
    imports.image_chunk(
      cachedHandle,
      0,
      ...cachedPixels,
      garbage,
      garbage,
    );
    imports.image_chunk(cachedHandle, 1, ...garbageWords);
    imports.commit_cached_image(cachedHandle);
    const cachedReadyAfterCommit = imports.cached_image_ready(cachedHandle);
    imports.release_image(cachedHandle);
    const cachedReadyAfterRelease = imports.cached_image_ready(cachedHandle);
    const cachedProbePixels = runCanvasProbe(3, 2, () =>
      draw(cachedHandle, 3, 2),
    );
    const cachedExpected = cachedPixels.flatMap(word => [
      word & 0xff,
      (word >>> 8) & 0xff,
      (word >>> 16) & 0xff,
      (word >>> 24) & 0xff,
    ]);
    const cachedPixelsMatch = bytesEqual(cachedProbePixels, cachedExpected);
    imports.end_image(cachedHandle);
    const cachedReadyAfterEnd = imports.cached_image_ready(cachedHandle);

    const width640 = 640;
    const height360 = 360;
    const totalPixels = width640 * height360;
    const chunkCount = Math.ceil(totalPixels / 8);
    const colorForPixel = pixel => [
      (pixel * 17 + 3) & 0xff,
      (pixel * 29 + 7) & 0xff,
      (pixel * 53 + 11) & 0xff,
      255,
    ];
    const handle640 = imports.begin_cached_image(
      width640,
      height360,
      0x7a3c9f21,
      0x5b8d0e47,
    );
    let firstChunkWords = [];
    for (let chunk = 0; chunk < chunkCount; chunk += 1) {
      const words = [];
      for (let index = 0; index < 8; index += 1) {
        const [r, g, b, a] = colorForPixel(chunk * 8 + index);
        words.push(pack(r, g, b, a));
      }
      if (chunk === 0) {
        firstChunkWords = words.slice();
      }
      imports.image_chunk(handle640, chunk, ...words);
    }
    imports.image_chunk(handle640, 0, ...firstChunkWords, garbage);
    imports.image_chunk(handle640, 0.5, ...garbageWords);
    imports.image_chunk(handle640, 1.5, ...garbageWords);
    imports.image_chunk(handle640, chunkCount, ...garbageWords);
    imports.image_chunk(handle640, chunkCount + 1, ...garbageWords);
    imports.image_chunk(handle640, -1, ...garbageWords);
    imports.commit_cached_image(handle640);
    const pixels640 = runCanvasProbe(width640, height360, () =>
      draw(handle640, width640, height360),
    );
    const samplePoints = [
      [0, 0],
      [4, 0],
      [7, 0],
      [8, 0],
      [12, 0],
      [15, 0],
      [16, 0],
      [320, 180],
      [639, 359],
    ];
    const pixelSampleMismatches = [];
    for (const [x, y] of samplePoints) {
      const expected = colorForPixel(y * width640 + x);
      const actual = pixelAt(pixels640, width640, x, y);
      if (!bytesEqual(actual, expected)) {
        pixelSampleMismatches.push({ x, y, expected, actual });
      }
    }
    imports.end_image(handle640);

    let fullChunkHandle = 0;
    let partialFallbackHandle = 0;
    let fullChunkDataViewCalls = 0;
    let partialFallbackDataViewCalls = 0;
    let fullChunkPixelsMatch = false;
    let partialFallbackPixelsMatch = false;
    let dataViewSpyRestored = false;
    try {
      const fullChunkWords = [
        pack(255, 0, 0, 255),
        pack(0, 255, 0, 255),
        pack(0, 0, 255, 255),
        pack(255, 255, 0, 255),
        pack(0, 255, 255, 255),
        pack(255, 0, 255, 255),
        pack(17, 34, 51, 255),
        pack(128, 64, 32, 255),
      ];
      fullChunkHandle = imports.begin_image(4, 2);
      if (Number.isSafeInteger(fullChunkHandle) && fullChunkHandle > 0) {
        fullChunkDataViewCalls = measureDataViewSetInt32Calls(() => {
          imports.image_chunk(fullChunkHandle, 0, ...fullChunkWords);
        });
        const fullChunkPixels = runCanvasProbe(4, 2, () =>
          draw(fullChunkHandle, 4, 2),
        );
        fullChunkPixelsMatch = bytesEqual(
          fullChunkPixels,
          fullChunkWords.flatMap(word => wordBytes(word)),
        );
      }
      const partialFallbackWords = [
        p0,
        p1,
        p2,
        p3,
        garbage,
        garbage,
        garbage,
        garbage,
      ];
      partialFallbackHandle = imports.begin_image(2, 2);
      if (
        Number.isSafeInteger(partialFallbackHandle) &&
        partialFallbackHandle > 0
      ) {
        partialFallbackDataViewCalls = measureDataViewSetInt32Calls(() => {
          imports.image_chunk(
            partialFallbackHandle,
            0,
            ...partialFallbackWords,
          );
        });
        const partialFallbackPixels = runCanvasProbe(2, 2, () =>
          draw(partialFallbackHandle, 2, 2),
        );
        partialFallbackPixelsMatch = bytesEqual(
          partialFallbackPixels,
          [p0, p1, p2, p3].flatMap(word => wordBytes(word)),
        );
      }
      if (fullChunkHandle) {
        imports.end_image(fullChunkHandle);
      }
      if (partialFallbackHandle) {
        imports.end_image(partialFallbackHandle);
      }
    } finally {
      restoreDataViewSetInt32();
    }
    dataViewSpyRestored = isDataViewSetInt32Restored();

    return {
      available: true,
      invalidDimensionCases: invalidDimensionCases.map(([name]) => name),
      beginImageInvalid,
      beginCachedInvalid,
      cacheStatsUnchanged,
      oversizedHandleNonzero,
      oversizedReadyBeforeCommit,
      oversizedReadyAfterRelease,
      oversizedNotCached,
      oversizedCacheStatsUnchanged,
      smallHandleNonzero: Number.isSafeInteger(smallHandle) && smallHandle > 0,
      partialChunkZeroFill,
      trailingWordsIgnored,
      invalidChunkThrew,
      invalidChunkPixelsStable,
      invalidDrawNoOp,
      invalidHandleThrew,
      invalidHandleReady,
      reusedHandleNonzero: Number.isSafeInteger(reusedHandle) && reusedHandle > 0,
      reusedBufferCleared,
      reusedCachedHandleNonzero:
        Number.isSafeInteger(reusedCachedHandle) && reusedCachedHandle > 0,
      reusedCachedZeroFill,
      cachedHandleNonzero: Number.isSafeInteger(cachedHandle) && cachedHandle > 0,
      cachedReadyBeforeCommit,
      cachedReadyAfterCommit,
      cachedReadyAfterRelease,
      cachedReadyAfterEnd,
      cachedPixelsMatch,
      handle640Nonzero: Number.isSafeInteger(handle640) && handle640 > 0,
      chunkCount,
      pixelSampleMismatches,
      littleEndianWordView: stats.littleEndianWordView === true,
      fullChunkHandleNonzero:
        Number.isSafeInteger(fullChunkHandle) && fullChunkHandle > 0,
      fullChunkDataViewCalls,
      fullChunkPixelsMatch,
      partialFallbackHandleNonzero:
        Number.isSafeInteger(partialFallbackHandle) &&
        partialFallbackHandle > 0,
      partialFallbackDataViewCalls,
      partialFallbackPixelsMatch,
      dataViewSpyRestored,
    };
  });
  if (!result.available) {
    fail(`${label}: shared runtime host imports are unavailable`);
  }
  if (result.beginImageInvalid.some(value => value !== 0)) {
    fail(
      `${label}: begin_image accepted an invalid dimension: ` +
        JSON.stringify({
          cases: result.invalidDimensionCases,
          results: result.beginImageInvalid,
        }),
    );
  }
  if (result.beginCachedInvalid.some(value => value !== 0)) {
    fail(
      `${label}: begin_cached_image accepted an invalid dimension: ` +
        JSON.stringify({
          cases: result.invalidDimensionCases,
          results: result.beginCachedInvalid,
        }),
    );
  }
  if (!result.cacheStatsUnchanged) {
    fail(`${label}: invalid image dimensions changed cache statistics`);
  }
  if (!result.oversizedHandleNonzero) {
    fail(`${label}: begin_cached_image rejected a valid over-cache-budget image`);
  }
  if (result.oversizedReadyBeforeCommit !== 0) {
    fail(`${label}: oversized cached image reported ready before commit`);
  }
  if (result.oversizedReadyAfterRelease !== 0) {
    fail(`${label}: oversized image handle survived release_image`);
  }
  if (!result.oversizedNotCached) {
    fail(`${label}: oversized image entered the persistent digest cache`);
  }
  if (!result.oversizedCacheStatsUnchanged) {
    fail(`${label}: oversized image changed persistent cache statistics`);
  }
  if (!result.smallHandleNonzero) {
    fail(`${label}: begin_image did not create a valid 2x2 handle`);
  }
  if (!result.partialChunkZeroFill) {
    fail(`${label}: partial image_chunk did not preserve zero-filled pixels`);
  }
  if (!result.trailingWordsIgnored) {
    fail(`${label}: image_chunk extra words leaked past the RGBA buffer`);
  }
  if (result.invalidChunkThrew) {
    fail(`${label}: invalid image_chunk calls threw instead of no-oping`);
  }
  if (!result.invalidChunkPixelsStable) {
    fail(`${label}: invalid chunk offsets modified existing pixels`);
  }
  if (!result.invalidDrawNoOp) {
    fail(`${label}: draw_image with invalid handle or size changed pixels`);
  }
  if (result.invalidHandleThrew) {
    fail(`${label}: invalid image handles threw instead of no-oping`);
  }
  if (result.invalidHandleReady !== 0) {
    fail(
      `${label}: cached_image_ready returned ${result.invalidHandleReady} for an invalid handle`,
    );
  }
  if (!result.reusedHandleNonzero) {
    fail(`${label}: begin_image did not create a reused 2x2 handle`);
  }
  if (!result.reusedBufferCleared) {
    fail(`${label}: reused ImageData retained stale pixels after begin_image`);
  }
  if (!result.reusedCachedHandleNonzero) {
    fail(`${label}: begin_cached_image did not create a reused 2x2 handle`);
  }
  if (!result.reusedCachedZeroFill) {
    fail(`${label}: reused cached ImageData retained stale pixels`);
  }
  if (!result.cachedHandleNonzero) {
    fail(`${label}: begin_cached_image did not create a valid 3x2 handle`);
  }
  if (result.cachedReadyBeforeCommit !== 0) {
    fail(`${label}: cached image reported ready before commit`);
  }
  if (result.cachedReadyAfterCommit !== 1) {
    fail(`${label}: cached image did not report ready after commit`);
  }
  if (result.cachedReadyAfterRelease !== 1) {
    fail(`${label}: release_image dropped a cached image handle`);
  }
  if (result.cachedReadyAfterEnd !== 0) {
    fail(`${label}: end_image did not dispose a cached image handle`);
  }
  if (!result.cachedPixelsMatch) {
    fail(`${label}: cached 3x2 image pixels were not uploaded intact`);
  }
  if (!result.handle640Nonzero) {
    fail(`${label}: begin_cached_image rejected the 640x360 image`);
  }
  if (result.chunkCount !== 28800) {
    fail(`${label}: 640x360 upload expected 28,800 chunks, got ${result.chunkCount}`);
  }
  if (result.pixelSampleMismatches.length > 0) {
    fail(
      `${label}: 640x360 image upload pixel samples did not match: ` +
        JSON.stringify(result.pixelSampleMismatches),
    );
  }
  if (!result.dataViewSpyRestored) {
    fail(`${label}: DataView.prototype.setInt32 spy was not restored`);
  }
  if (!result.fullChunkHandleNonzero) {
    fail(`${label}: begin_image did not create a valid 4x2 full-chunk handle`);
  }
  if (!result.fullChunkPixelsMatch) {
    fail(`${label}: 4x2 full-chunk pixels did not match the uploaded words`);
  }
  const expectedFullChunkDataViewCalls = result.littleEndianWordView ? 0 : 8;
  if (result.fullChunkDataViewCalls !== expectedFullChunkDataViewCalls) {
    fail(
      `${label}: full 4x2 chunk expected ${expectedFullChunkDataViewCalls} DataView writes, got ${result.fullChunkDataViewCalls}`,
    );
  }
  if (!result.partialFallbackHandleNonzero) {
    fail(`${label}: begin_image did not create a valid 2x2 partial-tail handle`);
  }
  if (!result.partialFallbackPixelsMatch) {
    fail(
      `${label}: 2x2 partial chunk did not write exactly four complete words`,
    );
  }
  if (result.partialFallbackDataViewCalls !== 4) {
    fail(
      `${label}: partial 2x2 chunk expected 4 DataView writes, got ${result.partialFallbackDataViewCalls}`,
    );
  }
  return {
    invalidDimensionsRejected: result.invalidDimensionCases.length,
    cacheStatsUnchanged: result.cacheStatsUnchanged,
    partialChunkZeroFill: result.partialChunkZeroFill,
    trailingWordsIgnored: result.trailingWordsIgnored,
    invalidChunkNoOp: result.invalidChunkPixelsStable && !result.invalidChunkThrew,
    invalidDrawNoOp: result.invalidDrawNoOp,
    invalidHandleNoOp:
      !result.invalidHandleThrew && result.invalidHandleReady === 0,
    reusedBufferCleared: result.reusedBufferCleared,
    cachedImageUpload: result.cachedPixelsMatch,
    image640x360Chunks: result.chunkCount,
    image640x360Samples: 9,
    littleEndianWordView: result.littleEndianWordView,
    fullChunkDataViewCalls: result.fullChunkDataViewCalls,
    fullChunkPixelsMatch: result.fullChunkPixelsMatch,
    partialFallbackDataViewCalls: result.partialFallbackDataViewCalls,
  };
}

async function inspectAssetLoader(page, label) {
  const probe = await page.evaluate(async () => {
    const loader = await import(new URL("./asset-loader.js", location.href).href);
    const imageLoader = await import(
      new URL("./image-loader.js", location.href).href
    );
    const {
      AssetLoadError,
      ASSET_BUDGETS,
      ASSET_ERROR_CODES,
      fetchAssetBytes,
      loadAudioBuffer,
    } = loader;
    const { loadImageRgba } = imageLoader;
    const originalFetch = window.fetch.bind(window);

    const errorSummary = error => ({
      name: error?.name ?? "",
      code: error?.code ?? "",
      message: error?.message ?? String(error),
      isAssetLoadError: error instanceof AssetLoadError,
      status: error?.status ?? null,
      maxBytes: error?.maxBytes ?? null,
      actualBytes: error?.actualBytes ?? null,
      declaredBytes: error?.declaredBytes ?? null,
      causeName: error?.cause?.name ?? "",
      causeCode: error?.cause?.code ?? "",
      causeStatus: error?.cause?.status ?? null,
      causeMessage: error?.cause?.message ?? "",
    });
    const valueSummary = value => {
      if (value && typeof value === "object" && value.bytes instanceof Uint8Array) {
        return {
          url: value.url ?? "",
          byteLength: value.byteLength ?? value.bytes.byteLength,
          contentType: value.contentType ?? "",
          bytes: Array.from(value.bytes),
          buffer: value.buffer
            ? {
                numberOfChannels: value.buffer.numberOfChannels,
                sampleRate: value.buffer.sampleRate,
                duration: value.buffer.duration,
              }
            : null,
        };
      }
      return value;
    };
    const outcome = async (fakeFetch, action) => {
      const previousFetch = window.fetch;
      window.fetch = fakeFetch;
      try {
        const value = await action();
        return { ok: true, value: valueSummary(value) };
      } catch (error) {
        return { ok: false, error: errorSummary(error) };
      } finally {
        window.fetch = previousFetch;
      }
    };
    const streamedResponse = (
      chunks,
      headers,
      { close = true, onCancel = () => {} } = {},
    ) => {
      const stream = new ReadableStream({
        start(controller) {
          for (const chunk of chunks) {
            controller.enqueue(chunk);
          }
          if (close) {
            controller.close();
          }
        },
        cancel() {
          onCancel();
        },
      });
      return new Response(stream, { headers });
    };

    let invalidUrlFetches = 0;
    const invalidUrl = await outcome(
      async () => {
        invalidUrlFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => fetchAssetBytes(""),
    );
    let invalidLimitFetches = 0;
    const invalidLimit = await outcome(
      async () => {
        invalidLimitFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => fetchAssetBytes("./ok", { maxBytes: 0 }),
    );
    const httpFailure = await outcome(
      () => new Response("missing", { status: 404, statusText: "Not Found" }),
      () => fetchAssetBytes("./missing", { maxBytes: 16 }),
    );
    const fetchFailure = await outcome(
      () => {
        throw new Error("network down");
      },
      () => fetchAssetBytes("./offline"),
    );
    const abortFailure = await outcome(
      () => {
        throw new DOMException("The operation was aborted.", "AbortError");
      },
      () => fetchAssetBytes("./slow"),
    );

    let contentLengthCancelled = false;
    const declaredTooLarge = await outcome(
      () =>
        streamedResponse([new Uint8Array([1, 2, 3])], {
          "content-length": "10",
          "content-type": "application/octet-stream",
        }, {
          close: false,
          onCancel: () => {
            contentLengthCancelled = true;
          },
        }),
      () => fetchAssetBytes("./declared", { maxBytes: 4 }),
    );

    let streamOverflowCancelled = false;
    const streamOverflow = await outcome(
      () =>
        streamedResponse(
          [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6])],
          { "content-type": "application/octet-stream" },
          {
            close: false,
            onCancel: () => {
              streamOverflowCancelled = true;
            },
          },
        ),
      () => fetchAssetBytes("./overflow", { maxBytes: 4 }),
    );
    const exactLimit = await outcome(
      () =>
        streamedResponse([new Uint8Array([9, 8, 7, 6])], {
          "content-type": "audio/wav",
        }),
      () => fetchAssetBytes("./exact", { maxBytes: 4 }),
    );
    const emptyResponse = await outcome(
      () =>
        streamedResponse([], {
          "content-type": "application/octet-stream",
        }),
      () => fetchAssetBytes("./empty", { maxBytes: 4 }),
    );

    let invalidContextFetches = 0;
    const invalidAudioContext = await outcome(
      async () => {
        invalidContextFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => loadAudioBuffer("./audio", {}),
    );
    let audioLimitCancelled = false;
    const audioDefaultLimit = await outcome(
      () =>
        streamedResponse(
          [new Uint8Array([1])],
          {
            "content-length": String(ASSET_BUDGETS.audio + 1),
            "content-type": "audio/wav",
          },
          {
            close: false,
            onCancel: () => {
              audioLimitCancelled = true;
            },
          },
        ),
      () =>
        loadAudioBuffer("./audio-over", {
          decodeAudioData: async () => ({
            numberOfChannels: 1,
            sampleRate: 44100,
            duration: 1,
          }),
        }),
    );

    let audioDecodeInputBytes = null;
    const audioSuccessContext = {
      decodeAudioData: async input => {
        audioDecodeInputBytes = input.byteLength;
        return {
          numberOfChannels: 2,
          sampleRate: 48000,
          duration: 1.5,
        };
      },
    };
    const audioSuccess = await outcome(
      () =>
        streamedResponse([new Uint8Array([1, 2, 3])], {
          "content-type": "audio/wav",
        }),
      () => loadAudioBuffer("./assets/ok.wav", audioSuccessContext),
    );
    const audioDecodeFailure = await outcome(
      () =>
        streamedResponse([new Uint8Array([1, 2, 3])], {
          "content-type": "audio/wav",
        }),
      () =>
        loadAudioBuffer("./audio-broken", {
          decodeAudioData: async () => {
            throw new Error("bad wav payload");
          },
        }),
    );
    const audioInvalidBuffer = await outcome(
      () =>
        streamedResponse([new Uint8Array([1, 2, 3])], {
          "content-type": "audio/wav",
        }),
      () =>
        loadAudioBuffer("./audio-empty-buffer", {
          decodeAudioData: async () => ({
            numberOfChannels: 0,
            sampleRate: 0,
            duration: 0,
          }),
        }),
    );

    let imageInvalidUrlFetches = 0;
    const imageInvalidUrl = await outcome(
      async () => {
        imageInvalidUrlFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => loadImageRgba("   "),
    );
    let imageInvalidLimitFetches = 0;
    const imageInvalidLimit = await outcome(
      async () => {
        imageInvalidLimitFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => loadImageRgba("./assets/sample.png", { maxRgbaBytes: 0 }),
    );
    let imageInvalidCompressedLimitFetches = 0;
    const imageInvalidCompressedLimit = await outcome(
      async () => {
        imageInvalidCompressedLimitFetches += 1;
        throw new Error("unexpected fetch");
      },
      () => loadImageRgba("./assets/sample.png", { maxImageBytes: 0 }),
    );
    let imageHttpFetches = 0;
    const imageHttpFailure = await outcome(
      () => {
        imageHttpFetches += 1;
        return new Response("broken", {
          status: 500,
          statusText: "Internal Server Error",
        });
      },
      () => loadImageRgba("./missing.png"),
    );
    const imageTooLarge = await outcome(
      originalFetch,
      () => loadImageRgba("./assets/sample.png", { maxImageBytes: 1024 }),
    );
    const imageEmpty = await outcome(
      () => streamedResponse([], { "content-type": "image/png" }),
      () => loadImageRgba("./empty.png", { maxImageBytes: 4 }),
    );

    return {
      budgets: { ...ASSET_BUDGETS },
      errorCodes: [...ASSET_ERROR_CODES],
      invalidUrl,
      invalidUrlFetches,
      invalidLimit,
      invalidLimitFetches,
      httpFailure,
      fetchFailure,
      abortFailure,
      declaredTooLarge,
      contentLengthCancelled,
      streamOverflow,
      streamOverflowCancelled,
      exactLimit,
      emptyResponse,
      invalidAudioContext,
      invalidContextFetches,
      audioDefaultLimit,
      audioLimitCancelled,
      audioSuccess,
      audioDecodeInputBytes,
      audioDecodeFailure,
      audioInvalidBuffer,
      imageInvalidUrl,
      imageInvalidUrlFetches,
      imageInvalidLimit,
      imageInvalidLimitFetches,
      imageInvalidCompressedLimit,
      imageInvalidCompressedLimitFetches,
      imageHttpFailure,
      imageHttpFetches,
      imageTooLarge,
      imageEmpty,
    };
  });

  const expectedBudgets = {
    image: 8 * 1024 * 1024,
    audio: 2 * 1024 * 1024,
    video: 8 * 1024 * 1024,
    generic: 8 * 1024 * 1024,
  };
  if (JSON.stringify(probe.budgets) !== JSON.stringify(expectedBudgets)) {
    fail(
      `${label}: asset budgets are unexpected: ${JSON.stringify(probe.budgets)}`,
    );
  }
  const expectedCodes = [
    "invalid-url",
    "invalid-limit",
    "fetch-failed",
    "http-error",
    "too-large",
    "empty",
    "decode-failed",
    "aborted",
  ];
  if (JSON.stringify(probe.errorCodes) !== JSON.stringify(expectedCodes)) {
    fail(
      `${label}: asset error codes are unexpected: ${JSON.stringify(probe.errorCodes)}`,
    );
  }
  const requireFailure = (name, outcome, code, checks = {}) => {
    if (!outcome || outcome.ok !== false || !outcome.error) {
      fail(
        `${label}: asset loader ${name} did not fail: ${JSON.stringify(outcome)}`,
      );
    }
    const error = outcome.error;
    if (error.code !== code) {
      fail(
        `${label}: asset loader ${name} expected code ${code}, got ` +
          `${JSON.stringify(error)}`,
      );
    }
    if (checks.prefix && !error.message.startsWith(checks.prefix)) {
      fail(
        `${label}: asset loader ${name} error did not start with ${checks.prefix}: ${error.message}`,
      );
    }
    for (const text of checks.includes ?? []) {
      if (!error.message.includes(text)) {
        fail(
          `${label}: asset loader ${name} error message is missing ${JSON.stringify(text)}: ${error.message}`,
        );
      }
    }
    for (const [field, expected] of Object.entries(checks.fields ?? {})) {
      if (error[field] !== expected) {
        fail(
          `${label}: asset loader ${name} field ${field} expected ${JSON.stringify(expected)}, got ${JSON.stringify(error[field])}`,
        );
      }
    }
    return error;
  };
  const requireSuccess = (name, outcome) => {
    if (!outcome || outcome.ok !== true) {
      fail(
        `${label}: asset loader ${name} did not succeed: ${JSON.stringify(outcome)}`,
      );
    }
    return outcome.value;
  };

  const invalidUrl = requireFailure("invalid URL", probe.invalidUrl, "invalid-url", {
    fields: { isAssetLoadError: true, causeName: "" },
  });
  if (probe.invalidUrlFetches !== 0) {
    fail(`${label}: invalid URL triggered a fetch`);
  }
  requireFailure("invalid limit", probe.invalidLimit, "invalid-limit", {
    fields: { isAssetLoadError: true },
  });
  if (probe.invalidLimitFetches !== 0) {
    fail(`${label}: invalid maxBytes triggered a fetch`);
  }
  requireFailure("HTTP error", probe.httpFailure, "http-error", {
    includes: ["HTTP 404"],
    fields: { isAssetLoadError: true, status: 404 },
  });
  requireFailure("network failure", probe.fetchFailure, "fetch-failed", {
    includes: ["network down"],
    fields: { isAssetLoadError: true },
  });
  requireFailure("abort", probe.abortFailure, "aborted", {
    fields: { isAssetLoadError: true },
  });
  requireFailure("declared oversized asset", probe.declaredTooLarge, "too-large", {
    includes: ["declares 10 bytes", "limit is 4 bytes"],
    fields: {
      isAssetLoadError: true,
      declaredBytes: 10,
      maxBytes: 4,
    },
  });
  if (!probe.contentLengthCancelled) {
    fail(`${label}: declared oversized asset did not cancel its response body`);
  }
  requireFailure("streaming oversized asset", probe.streamOverflow, "too-large", {
    includes: ["is 6 bytes", "limit is 4 bytes"],
    fields: {
      isAssetLoadError: true,
      actualBytes: 6,
      maxBytes: 4,
    },
  });
  if (!probe.streamOverflowCancelled) {
    fail(`${label}: streaming oversized asset did not cancel its reader`);
  }
  const exact = requireSuccess("exact-limit asset", probe.exactLimit);
  if (
    exact.byteLength !== 4 ||
    exact.contentType !== "audio/wav" ||
    JSON.stringify(exact.bytes) !== JSON.stringify([9, 8, 7, 6])
  ) {
    fail(
      `${label}: exact-limit asset returned unexpected bytes: ${JSON.stringify(exact)}`,
    );
  }
  requireFailure("empty asset", probe.emptyResponse, "empty", {
    fields: { isAssetLoadError: true },
  });

  requireFailure("missing audio context", probe.invalidAudioContext, "decode-failed", {
    includes: ["decodeAudioData is unavailable"],
    fields: { isAssetLoadError: true },
  });
  if (probe.invalidContextFetches !== 0) {
    fail(`${label}: missing decodeAudioData still triggered a fetch`);
  }
  requireFailure("audio default limit", probe.audioDefaultLimit, "too-large", {
    includes: [String(expectedBudgets.audio + 1)],
    fields: {
      isAssetLoadError: true,
      maxBytes: expectedBudgets.audio,
      declaredBytes: expectedBudgets.audio + 1,
    },
  });
  if (!probe.audioLimitCancelled) {
    fail(`${label}: oversized audio asset did not cancel its response body`);
  }
  const audio = requireSuccess("decoded audio asset", probe.audioSuccess);
  if (
    audio.byteLength !== 3 ||
    audio.contentType !== "audio/wav" ||
    JSON.stringify(audio.bytes) !== JSON.stringify([1, 2, 3]) ||
    audio.buffer?.numberOfChannels !== 2 ||
    audio.buffer?.sampleRate !== 48000 ||
    audio.buffer?.duration !== 1.5 ||
    probe.audioDecodeInputBytes !== 3
  ) {
    fail(
      `${label}: decoded audio asset returned unexpected metadata: ${JSON.stringify({ audio, decodeInputBytes: probe.audioDecodeInputBytes })}`,
    );
  }
  requireFailure("audio decode rejection", probe.audioDecodeFailure, "decode-failed", {
    includes: ["bad wav payload"],
    fields: { isAssetLoadError: true, actualBytes: 3, causeName: "Error" },
  });
  requireFailure("invalid decoded AudioBuffer", probe.audioInvalidBuffer, "decode-failed", {
    includes: ["invalid AudioBuffer"],
    fields: { isAssetLoadError: true, actualBytes: 3 },
  });

  requireFailure("image invalid URL", probe.imageInvalidUrl, "invalid-url", {
    prefix: "loadImageRgba:",
    fields: { causeName: "" },
  });
  if (probe.imageInvalidUrlFetches !== 0) {
    fail(`${label}: invalid image URL triggered a fetch`);
  }
  requireFailure("image invalid limit", probe.imageInvalidLimit, "invalid-limit", {
    prefix: "loadImageRgba:",
  });
  if (probe.imageInvalidLimitFetches !== 0) {
    fail(`${label}: invalid maxRgbaBytes triggered a fetch`);
  }
  requireFailure(
    "image invalid compressed limit",
    probe.imageInvalidCompressedLimit,
    "invalid-limit",
    {
      prefix: "loadImageRgba:",
      fields: { causeName: "" },
    },
  );
  if (probe.imageInvalidCompressedLimitFetches !== 0) {
    fail(`${label}: invalid maxImageBytes triggered a fetch`);
  }
  requireFailure("image HTTP error", probe.imageHttpFailure, "http-error", {
    prefix: "loadImageRgba:",
    includes: ["HTTP 500"],
    fields: { causeName: "AssetLoadError", causeCode: "http-error", causeStatus: 500 },
  });
  if (probe.imageHttpFetches !== 1) {
    fail(`${label}: image HTTP probe made ${probe.imageHttpFetches} fetches`);
  }
  requireFailure("image compressed budget", probe.imageTooLarge, "too-large", {
    prefix: "loadImageRgba:",
    includes: ["21845 bytes", "limit is 1024 bytes"],
    fields: { causeName: "AssetLoadError", causeCode: "too-large" },
  });
  requireFailure("image empty response", probe.imageEmpty, "empty", {
    prefix: "loadImageRgba:",
    includes: ["empty asset response"],
    fields: { causeName: "AssetLoadError", causeCode: "empty" },
  });

  return {
    budgets: probe.budgets,
    errorCodes: probe.errorCodes,
    contentLengthPrecheck: probe.declaredTooLarge.error.code,
    streamingCap: probe.streamOverflow.error.code,
    exactLimitAccepted: exact.byteLength === 4,
    audioDefaultLimit: probe.audioDefaultLimit.error.maxBytes,
    audioDecoded: audio.buffer.numberOfChannels === 2,
    imageCompressedLimit: probe.imageTooLarge.error.code,
    imageEmptyResponse: probe.imageEmpty.error.code,
    invalidUrl,
  };
}

async function inspectTypographyPlayground(page, label) {
  const ui = await page.evaluate(() => {
    const state = window.__typographyPlaygroundState ?? null;
    const host = window.__moCreativeHostTextMetrics ?? null;
    const support = window.__typographyPlaygroundExportSupport ?? null;
    const hostLabel = document.querySelector("#host-decode-label");
    const failure = document.querySelector("#failure");
    const layoutStatus = document.querySelector("#layout-status");
    const fontStatus = document.querySelector("#font-status");
    const inputSafetyStatus = document.querySelector("#input-safety-status");
    const apply = document.querySelector("#apply-text");
    const png = document.querySelector("#export-png");
    const sdkScript = document.querySelector("script[data-toy-sdk]");
    return {
      state,
      host,
      support,
      hostLabel: hostLabel?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      failureVisible: Boolean(failure && !failure.hidden),
      layoutStatus: layoutStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      fontStatus: fontStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      inputSafetyStatus:
        inputSafetyStatus?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      applyExists: apply instanceof HTMLButtonElement,
      applyDisabled: Boolean(apply?.disabled),
      sdkScriptSrc: sdkScript?.src ?? "",
      sdkCalls: Number(window.__toySafetyCalls ?? 0),
      pngExists: png instanceof HTMLButtonElement,
      pngName: png?.getAttribute("aria-label") || png?.textContent?.trim() || "",
      pngDisabled: Boolean(png?.disabled),
    };
  });
  if (!ui.state) {
    fail(`${label}: typography state was not published`);
  }
  if (!ui.state.ready || ui.state.error) {
    fail(`${label}: typography playground was not ready: ${JSON.stringify(ui.state)}`);
  }
  if (ui.state.hostMetrics !== true || ui.state.metricCalls <= 0) {
    fail(`${label}: host Canvas2D metrics were not delivered to MoonBit`);
  }
  if (ui.host?.engine !== "Canvas2D measureText") {
    fail(`${label}: host text metrics engine is not Canvas2D measureText`);
  }
  if (
    ui.state.layoutWidth <= 0 ||
    ui.state.layoutHeight <= 0 ||
    ui.state.lineCount <= 0 ||
    ui.state.ascent <= 0 ||
    ui.state.descent <= 0
  ) {
    fail(`${label}: host text metrics are incomplete: ${JSON.stringify(ui.state)}`);
  }
  if (!ui.hostLabel.toLowerCase().includes("host font metrics, no moonbit shaping")) {
    fail(`${label}: host font metrics label is missing`);
  }
  if (ui.failureVisible) {
    fail(`${label}: typography failure overlay is visible`);
  }
  if (!ui.pngExists || !ui.pngName) {
    fail(`${label}: PNG export control is missing or unnamed`);
  }
  if (!ui.support || typeof ui.support.png !== "boolean") {
    fail(`${label}: PNG export capability detection was not published`);
  }
  if (ui.pngDisabled === ui.support.png) {
    fail(`${label}: PNG button state does not match capability detection`);
  }
  if (!ui.fontStatus) {
    fail(`${label}: font status message is missing`);
  }
  if (!ui.applyExists || !ui.inputSafetyStatus) {
    fail(`${label}: input-safety submit control or status is missing`);
  }
  if (
    !ui.sdkScriptSrc.includes("s1.hdslb.com") ||
    !ui.sdkScriptSrc.includes("toy-sdk.js")
  ) {
    fail(`${label}: the official Toy SDK script is not statically integrated`);
  }
  if (ui.state.inputSafety !== "initial") {
    fail(`${label}: default developer text should start without a player check`);
  }

  const before = await sampleCanvasHash(page);
  if (!before.available || before.distinctColors < 6) {
    fail(`${label}: typography canvas is blank: ${JSON.stringify(before)}`);
  }
  const originalText = ui.state.text;

  const nextText =
    "Browser metrics\ndrive honest line breaks.\nMoonBit wraps and aligns.";
  await page.locator("#text-input").fill(nextText);
  const dirty = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
  }));
  if (!dirty.state?.textDirty || dirty.state.text === dirty.state.pendingText) {
    fail(`${label}: editing text did not leave a pending submission`);
  }
  if (dirty.sdkCalls !== 0) {
    fail(`${label}: typing text called checkInputSafety before submission`);
  }
  if (!dirty.status.includes("提交")) {
    fail(`${label}: pending text status does not ask for submission: ${dirty.status}`);
  }
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () =>
      window.__typographyPlaygroundState?.text?.includes("wraps and aligns") &&
      window.__typographyPlaygroundState?.inputSafety === "ok",
    null,
    { timeout: 5_000 },
  );
  const approved = await page.evaluate(() => ({
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
  }));
  if (approved.sdkCalls !== 1) {
    fail(`${label}: expected exactly one checkInputSafety call, got ${approved.sdkCalls}`);
  }
  if (!approved.status.includes("通过")) {
    fail(`${label}: approved input status did not report success: ${approved.status}`);
  }
  await page.waitForTimeout(160);
  const afterText = await sampleCanvasHash(page);
  if (afterText.hash === before.hash) {
    fail(`${label}: editing text did not change canvas pixels`);
  }

  await page.evaluate(() => {
    window.toy.checkInputSafety = async () => {
      window.__toySafetyCalls += 1;
      return { passed: false, status: "rejected" };
    };
  });
  await page.locator("#text-input").fill("blocked player text");
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.inputSafety === "rejected",
    null,
    { timeout: 5_000 },
  );
  const rejected = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
  }));
  if (rejected.state.text.includes("blocked player text")) {
    fail(`${label}: rejected text replaced the approved canvas text`);
  }
  if (!rejected.state.textDirty || rejected.sdkCalls !== 2) {
    fail(`${label}: rejected submission did not remain pending or call the SDK once`);
  }
  if (!rejected.status.includes("未通过")) {
    fail(`${label}: rejected input status is not explicit: ${rejected.status}`);
  }
  const afterRejected = await sampleCanvasHash(page);
  if (afterRejected.hash !== afterText.hash) {
    fail(`${label}: rejected text changed the canvas pixels`);
  }

  await page.evaluate(() => {
    window.toy.checkInputSafety = async () => {
      window.__toySafetyCalls += 1;
      return { passed: false, status: "unavailable" };
    };
  });
  await page.locator("#text-input").fill("unavailable player text");
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.inputSafety === "unavailable",
    null,
    { timeout: 5_000 },
  );
  const unavailable = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
  }));
  if (unavailable.state.text.includes("unavailable player text")) {
    fail(`${label}: unavailable input was treated as approved`);
  }
  if (!unavailable.status.includes("不可用") || unavailable.sdkCalls !== 3) {
    fail(`${label}: unavailable input status or SDK call count is wrong`);
  }

  await page.evaluate(() => {
    window.toy.checkInputSafety = async () => {
      window.__toySafetyCalls += 1;
      const error = new Error("rate limited");
      error.type = "http_error";
      error.code = 307044;
      throw error;
    };
  });
  await page.locator("#text-input").fill("rate limited player text");
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.inputSafety === "rate-limited",
    null,
    { timeout: 5_000 },
  );
  const rateLimited = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
  }));
  if (rateLimited.state.text.includes("rate limited player text")) {
    fail(`${label}: rate-limited input was treated as approved`);
  }
  if (!rateLimited.status.includes("307044") || rateLimited.sdkCalls !== 4) {
    fail(`${label}: rate-limit status or SDK call count is wrong`);
  }

  await page.evaluate(() => {
    window.toy.checkInputSafety = async () => {
      window.__toySafetyCalls += 1;
      return { passed: true, status: "ok" };
    };
  });
  await page.locator("#text-input").fill("a".repeat(17_000));
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.inputSafety === "too-long",
    null,
    { timeout: 5_000 },
  );
  const tooLong = await page.evaluate(() => ({
    status:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
    host: window.__moCreativeHostTextMetrics
      ? { ...window.__moCreativeHostTextMetrics }
      : null,
  }));
  if (!tooLong.status.includes("16384") || tooLong.sdkCalls !== 4) {
    fail(`${label}: oversized input should be rejected locally without an SDK call`);
  }

  const longText = Array.from({ length: 1200 }, () => "typography").join(" ");
  const longTextBytes = Buffer.byteLength(longText, "utf8");
  if (longTextBytes > 16_384) {
    fail(`${label}: long-text fixture exceeded the playground byte limit`);
  }
  await page.locator("#text-input").fill(longText);
  const longTextStarted = performance.now();
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    expected =>
      window.__typographyPlaygroundState?.text === expected &&
      window.__typographyPlaygroundState?.inputSafety === "ok" &&
      window.__typographyPlaygroundState?.truncated === true,
    longText,
    { timeout: 5_000 },
  );
  const longTextMs = performance.now() - longTextStarted;
  const longTextResult = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    sdkCalls: Number(window.__toySafetyCalls ?? 0),
    host: window.__moCreativeHostTextMetrics
      ? { ...window.__moCreativeHostTextMetrics }
      : null,
  }));
  if (longTextResult.sdkCalls !== 5) {
    fail(
      `${label}: long text expected one SDK call, got ${longTextResult.sdkCalls}`,
    );
  }
  const hostBeforeLong = tooLong.host;
  const hostAfterLong = longTextResult.host;
  if (!hostBeforeLong || !hostAfterLong) {
    fail(`${label}: host text metrics diagnostics are unavailable`);
  }
  const appendedDelta =
    hostAfterLong.appendedCodePoints - hostBeforeLong.appendedCodePoints;
  const measuredDelta =
    hostAfterLong.measuredCharacters - hostBeforeLong.measuredCharacters;
  const reuseDelta =
    hostAfterLong.incrementalMeasureReuses - hostBeforeLong.incrementalMeasureReuses;
  const callDelta = hostAfterLong.calls - hostBeforeLong.calls;
  if (
    !Number.isFinite(appendedDelta) ||
    !Number.isFinite(measuredDelta) ||
    !Number.isFinite(reuseDelta) ||
    !Number.isFinite(callDelta) ||
    appendedDelta <= 0 ||
    measuredDelta <= 0 ||
    reuseDelta <= 0 ||
    callDelta <= 0
  ) {
    fail(
      `${label}: long-text layout did not exercise incremental host text handles: ` +
        JSON.stringify({
          appendedDelta,
          measuredDelta,
          reuseDelta,
          callDelta,
        }),
    );
  }
  if (measuredDelta > longTextBytes * 2) {
    fail(
      `${label}: truncated long-text layout measured too many characters: ` +
        JSON.stringify({ measuredDelta, longTextBytes }),
    );
  }
  if (
    !longTextResult.state.truncated ||
    longTextResult.state.lineCount !== 3 ||
    !(longTextResult.state.layoutWidth > 0) ||
    longTextResult.state.layoutWidth > longTextResult.state.wrapWidth + 1 ||
    longTextResult.state.layoutHeight > 230 + 1
  ) {
    const summary = {
      truncated: longTextResult.state.truncated,
      lineCount: longTextResult.state.lineCount,
      layoutWidth: longTextResult.state.layoutWidth,
      layoutHeight: longTextResult.state.layoutHeight,
      wrapWidth: longTextResult.state.wrapWidth,
    };
    fail(
      `${label}: long-text layout is not bounded by wrap width and max height: ` +
        JSON.stringify(summary),
    );
  }
  const afterLong = await sampleCanvasHash(page);
  if (afterLong.hash === afterText.hash) {
    fail(`${label}: long text did not change canvas pixels`);
  }

  await page.locator("#text-input").fill("");
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.empty === true,
    null,
    { timeout: 5_000 },
  );
  const emptyState = await page.evaluate(() => ({
    state: window.__typographyPlaygroundState,
    status: document.querySelector("#layout-status")?.textContent ?? "",
    safetyStatus:
      document.querySelector("#input-safety-status")?.textContent
        ?.replace(/\s+/g, " ")
        .trim() ?? "",
  }));
  if (
    emptyState.state.lineCount !== 0 ||
    emptyState.state.layoutWidth !== 0 ||
    emptyState.state.inputSafety !== "empty" ||
    !emptyState.status.includes("空文本") ||
    !emptyState.safetyStatus.includes("空文本")
  ) {
    fail(`${label}: empty text does not have an explicit zero-layout state`);
  }

  await page.locator("#text-input").fill(originalText);
  await page.locator("#apply-text").click();
  await page.waitForFunction(
    text =>
      window.__typographyPlaygroundState?.text === text &&
      window.__typographyPlaygroundState?.inputSafety === "ok",
    originalText,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(140);
  const afterRestore = await sampleCanvasHash(page);

  await page.locator("#font-size").evaluate(element => {
    element.value = "64";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.fontSize === 64,
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(160);
  const afterFontSize = await sampleCanvasHash(page);
  if (afterFontSize.hash === afterRestore.hash) {
    fail(`${label}: changing font size did not change canvas pixels`);
  }

  await page.locator("#align").selectOption("1");
  await page.waitForFunction(
    () => window.__typographyPlaygroundState?.alignment === "center",
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(160);
  const afterAlign = await sampleCanvasHash(page);
  if (afterAlign.hash === afterFontSize.hash) {
    fail(`${label}: changing alignment did not change canvas pixels`);
  }

  return {
    ...ui,
    canvas: { before, afterText, afterRestore, afterFontSize, afterAlign },
    longText: {
      words: 1200,
      bytes: longTextBytes,
      elapsedMs: Number(longTextMs.toFixed(1)),
      lineCount: longTextResult.state.lineCount,
      truncated: longTextResult.state.truncated,
      layoutWidth: longTextResult.state.layoutWidth,
      layoutHeight: longTextResult.state.layoutHeight,
      hostIncrementalReuses: reuseDelta,
      hostAppendedCodePoints: appendedDelta,
      hostMeasuredCharacters: measuredDelta,
      hostMeasureCalls: callDelta,
    },
    emptyState: {
      lineCount: emptyState.state.lineCount,
      layoutWidth: emptyState.state.layoutWidth,
      status: emptyState.status,
    },
  };
}

async function inspectP5Playground(page, label) {
  const initial = await page.evaluate(() => {
    const state = window.__p5PlaygroundState ?? null;
    const hostLabel = document.querySelector(".host-label");
    const buttons = [...document.querySelectorAll("[data-demo]")].map(button => ({
      demo: Number(button.dataset.demo),
      text: button.textContent?.replace(/\s+/g, " ").trim() ?? "",
      pressed: button.getAttribute("aria-pressed"),
    }));
    const toggle = document.querySelector("[data-motion-toggle]");
    return {
      state,
      hostLabel: hostLabel?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      buttons,
      toggle: toggle
        ? {
            text: toggle.textContent?.trim() ?? "",
            pressed: toggle.getAttribute("aria-pressed"),
          }
        : null,
    };
  });
  if (!initial.state?.ready || initial.state.error) {
    fail(`${label}: p5 state was not published or ready: ${JSON.stringify(initial.state)}`);
  }
  if (initial.state.demoCount !== 4 || initial.state.demoName !== "Shapes") {
    fail(`${label}: expected four demos starting at Shapes: ${JSON.stringify(initial.state)}`);
  }
  if (initial.buttons.length !== 4) {
    fail(`${label}: expected four demo buttons, got ${initial.buttons.length}`);
  }
  if (initial.buttons.filter(button => button.pressed === "true").length !== 1) {
    fail(`${label}: expected exactly one selected demo button`);
  }
  if (!initial.hostLabel.toLowerCase().includes("p5-style drawing, no moui adapter")) {
    fail(`${label}: host boundary label is missing`);
  }
  if (!initial.toggle || initial.toggle.pressed !== "true") {
    fail(`${label}: motion toggle is missing or does not start playing`);
  }

  const before = await sampleCanvasHash(page);
  if (!before.available || before.distinctColors < 6) {
    fail(`${label}: initial canvas is blank: ${JSON.stringify(before)}`);
  }
  await page.locator('[data-demo="1"]').click();
  await page.waitForFunction(
    () => window.__p5PlaygroundState?.demo === 1,
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(220);
  const afterButton = await sampleCanvasHash(page);
  if (afterButton.hash === before.hash) {
    fail(`${label}: switching to Flow with the button did not redraw the canvas`);
  }

  await page.locator("#game").focus();
  await page.locator("#game").press("Digit3");
  await page.waitForFunction(
    () => window.__p5PlaygroundState?.demo === 2,
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(220);
  const afterKeyboard = await sampleCanvasHash(page);
  if (afterKeyboard.hash === afterButton.hash) {
    fail(`${label}: switching to Bouncing Balls with the keyboard did not redraw`);
  }

  await page.locator("[data-motion-toggle]").click();
  await page.waitForFunction(
    () =>
      window.__moCreativeMotion?.paused === true &&
      window.__p5PlaygroundState?.paused === true,
    null,
    { timeout: 5_000 },
  );
  await page.locator("[data-motion-toggle]").click();
  await page.waitForFunction(
    () => window.__moCreativeMotion?.paused === false,
    null,
    { timeout: 5_000 },
  );

  return {
    initial: initial.state,
    buttons: initial.buttons,
    canvas: { before, afterButton, afterKeyboard },
    motionToggleSupported: true,
  };
}

async function inspectAudioFixtureFailure(context, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const urlPattern =
    /\/demos\/audio-reactive-visualizer\/assets\/sample\.wav(?:\?.*)?$/;
  const invalidFixtureBody = "not a valid wav payload";
  let mode = "missing";
  let requests = 0;
  const readUi = () =>
    page.evaluate(() => {
      const status = document.querySelector("#audio-status");
      const toggle = document.querySelector("#audio-toggle");
      return {
        state: window.__audioReactiveInfo ?? null,
        audioStatus:
          status?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        audioStatusState: status?.dataset.state ?? "",
        audioToggle: toggle
          ? {
              text: toggle.textContent?.trim() ?? "",
              pressed: toggle.getAttribute("aria-pressed"),
            }
          : null,
      };
    });
  try {
    await page.route(urlPattern, route => {
      requests += 1;
      if (mode === "missing") {
        return route.fulfill({
          status: 404,
          contentType: "text/plain; charset=utf-8",
          body: "missing fixture",
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: invalidFixtureBody,
      });
    });
    const response = await page.goto(
      `${origin}/demos/audio-reactive-visualizer/index.html`,
      { waitUntil: "domcontentloaded", timeout: 30_000 },
    );
    if (!response || response.status() !== 200) {
      fail(
        `audio fixture failure: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForFunction(
      () => window.__audioReactiveInfo?.ready === true,
      null,
      { timeout: 10_000 },
    );
    await page.locator("#audio-source").selectOption("fixture");
    await page.waitForFunction(
      () => window.__audioReactiveInfo?.audioSource === "fixture",
      null,
      { timeout: 5_000 },
    );
    await page.locator("#audio-toggle").click();
    await page.waitForFunction(
      () => {
        const state = window.__audioReactiveInfo;
        return (
          state?.audioEnabled === false &&
          state?.fixtureState === "error" &&
          state?.fixtureErrorCode === "http-error" &&
          state?.fixtureFetches === 1 &&
          state?.lastFeature?.source === "synthetic fallback"
        );
      },
      null,
      { timeout: 8_000 },
    );
    const fetchFailureUi = await readUi();
    const fetchFailure = fetchFailureUi.state;
    if (
      fetchFailure.audioMode !== "synthetic" ||
      fetchFailure.audioSource !== "fixture" ||
      fetchFailure.audioError?.includes("HTTP 404") !== true ||
      fetchFailure.fixtureDecoded !== false ||
      fetchFailure.fixtureBytes !== 0 ||
      fetchFailure.fixturePlaying !== false ||
      fetchFailure.fixtureLoop !== false ||
      fetchFailure.fixtureError?.includes("HTTP 404") !== true ||
      fetchFailureUi.audioToggle?.pressed !== "false" ||
      fetchFailureUi.audioToggle?.text !== "启用声音" ||
      fetchFailureUi.audioStatusState !== "error" ||
      !fetchFailureUi.audioStatus.includes("HTTP 404")
    ) {
      fail(
        `audio fixture failure: missing fixture did not surface an HTTP error cleanly: ` +
          JSON.stringify(fetchFailureUi),
      );
    }

    await page.locator("#audio-source").selectOption("synth");
    await page.waitForFunction(
      () => window.__audioReactiveInfo?.audioSource === "synth",
      null,
      { timeout: 5_000 },
    );
    mode = "invalid-body";
    await page.locator("#audio-source").selectOption("fixture");
    await page.waitForFunction(
      () => {
        const state = window.__audioReactiveInfo;
        return (
          state?.audioSource === "fixture" &&
          state.fixtureState === "idle" &&
          state.fixtureErrorCode === ""
        );
      },
      null,
      { timeout: 5_000 },
    );
    await page.locator("#audio-toggle").click();
    await page.waitForFunction(
      () => {
        const state = window.__audioReactiveInfo;
        return (
          state?.audioEnabled === false &&
          state?.fixtureState === "error" &&
          state?.fixtureErrorCode === "decode-failed" &&
          state?.fixtureFetches === 2 &&
          state?.lastFeature?.source === "synthetic fallback"
        );
      },
      null,
      { timeout: 8_000 },
    );
    const decodeFailureUi = await readUi();
    const decodeFailure = decodeFailureUi.state;
    if (
      decodeFailure.audioMode !== "synthetic" ||
      decodeFailure.audioSource !== "fixture" ||
      decodeFailure.audioError?.includes("decodeAudioData") !== true ||
      decodeFailure.fixtureError?.includes("decodeAudioData") !== true ||
      decodeFailure.fixtureDecoded !== false ||
      decodeFailure.fixtureBytes !== invalidFixtureBody.length ||
      decodeFailure.fixturePlaying !== false ||
      decodeFailure.fixtureLoop !== false ||
      decodeFailureUi.audioToggle?.pressed !== "false" ||
      decodeFailureUi.audioStatusState !== "error" ||
      !decodeFailureUi.audioStatus.includes("decodeAudioData")
    ) {
      fail(
        `audio fixture failure: invalid WAV did not surface a decode error cleanly: ` +
          JSON.stringify(decodeFailureUi),
      );
    }

    await page.locator("#audio-source").selectOption("synth");
    await page.waitForFunction(
      () => window.__audioReactiveInfo?.audioSource === "synth",
      null,
      { timeout: 5_000 },
    );
    await page.locator("#audio-toggle").click();
    await page.waitForFunction(
      () => {
        const state = window.__audioReactiveInfo;
        return (
          state?.audioEnabled === true &&
          state?.audioMode === "web-audio" &&
          state?.audioSource === "synth" &&
          state?.lastFeature?.source === "Web Audio AnalyserNode" &&
          Number.isFinite(state?.lastFeature?.rms)
        );
      },
      null,
      { timeout: 8_000 },
    );
    const recoveryUi = await readUi();
    const recovery = recoveryUi.state;
    if (
      recovery.audioEnabled !== true ||
      recovery.audioMode !== "web-audio" ||
      recovery.contextState !== "running" ||
      recovery.audioError !== "" ||
      recovery.audioSource !== "synth" ||
      recovery.lastFeature.source !== "Web Audio AnalyserNode" ||
      recovery.lastFeature.rms < 0 ||
      recovery.lastFeature.rms > 1 ||
      recoveryUi.audioToggle?.pressed !== "true" ||
      recoveryUi.audioToggle?.text !== "静音" ||
      !recoveryUi.audioStatus.toLowerCase().includes("oscillator + seeded noise")
    ) {
      fail(
        `audio fixture failure: synthetic audio did not recover after fixture errors: ` +
          JSON.stringify(recoveryUi),
      );
    }
    if (pageErrors.length > 0) {
      fail(
        `audio fixture failure: uncaught page errors: ${pageErrors.join("; ")}`,
      );
    }
    if (requests !== 2) {
      fail(
        `audio fixture failure: expected 2 fixture requests, got ${requests}`,
      );
    }
    return {
      fetchFailure: {
        audioEnabled: fetchFailure.audioEnabled,
        audioMode: fetchFailure.audioMode,
        fixtureState: fetchFailure.fixtureState,
        fixtureErrorCode: fetchFailure.fixtureErrorCode,
        fixtureBytes: fetchFailure.fixtureBytes,
        fixtureFetches: fetchFailure.fixtureFetches,
        audioError: fetchFailure.audioError,
        fixtureError: fetchFailure.fixtureError,
        lastFeatureSource: fetchFailure.lastFeature?.source ?? "",
      },
      decodeFailure: {
        audioEnabled: decodeFailure.audioEnabled,
        audioMode: decodeFailure.audioMode,
        fixtureState: decodeFailure.fixtureState,
        fixtureErrorCode: decodeFailure.fixtureErrorCode,
        fixtureBytes: decodeFailure.fixtureBytes,
        fixtureFetches: decodeFailure.fixtureFetches,
        audioError: decodeFailure.audioError,
        fixtureError: decodeFailure.fixtureError,
        lastFeatureSource: decodeFailure.lastFeature?.source ?? "",
      },
      recovery: {
        audioEnabled: recovery.audioEnabled,
        audioMode: recovery.audioMode,
        contextState: recovery.contextState,
        audioSource: recovery.audioSource,
        lastFeatureSource: recovery.lastFeature.source,
        rms: recovery.lastFeature.rms,
      },
      requests,
      pageErrors,
    };
  } finally {
    await page.unroute(urlPattern).catch(() => {});
    await page.close();
  }
}

async function inspectAudioVisualizer(page, label) {
  const fixtureSourceLabel = "Web Audio AnalyserNode · assets/sample.wav loop";
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const expectedFixtureBytes = statSync(
    join(
      siteDir,
      "demos",
      "audio-reactive-visualizer",
      "assets",
      "sample.wav",
    ),
  ).size;
  const readAudioUi = () =>
    page.evaluate(() => {
      const text = selector =>
        document
          .querySelector(selector)
          ?.textContent?.replace(/\s+/g, " ")
          .trim() ?? "";
      const audioToggle = document.querySelector("#audio-toggle");
      const playToggle = document.querySelector("#play-toggle");
      const audioSource = document.querySelector("#audio-source");
      const intensity = document.querySelector("#intensity");
      const palette = document.querySelector("#palette");
      return {
        state: window.__audioReactiveInfo ?? null,
        hostLabel: text("#host-audio-label"),
        analysisStatus: text("#analysis-status"),
        audioStatus: text("#audio-status"),
        audioToggle: audioToggle
          ? {
              text: audioToggle.textContent?.trim() ?? "",
              pressed: audioToggle.getAttribute("aria-pressed"),
            }
          : null,
        playToggle: playToggle
          ? {
              text: playToggle.textContent?.trim() ?? "",
              pressed: playToggle.getAttribute("aria-pressed"),
            }
          : null,
        audioSourceControl: audioSource
          ? {
              value: audioSource.value,
              values: [...audioSource.options].map(option => option.value),
              labels: [...audioSource.options].map(
                option => option.textContent?.trim() ?? "",
              ),
            }
          : null,
        intensity: intensity
          ? {
              min: Number(intensity.min),
              max: Number(intensity.max),
              step: Number(intensity.step),
              value: Number(intensity.value),
            }
          : null,
        intensityOutput: text("#intensity-output"),
        paletteValues: palette
          ? [...palette.options].map(option => option.value)
          : [],
      };
    });

  const ui = await readAudioUi();
  if (!ui.state) {
    fail(`${label}: audio state was not published`);
  }
  if (!ui.state.ready || ui.state.error) {
    fail(`${label}: audio visualizer was not ready: ${JSON.stringify(ui.state)}`);
  }
  const hostLabel = ui.hostLabel.toLowerCase();
  if (
    !hostLabel.includes("web audio fft") ||
    !hostLabel.includes("runtime abi") ||
    !hostLabel.includes("no moonbit decoder") ||
    !hostLabel.includes("decodeaudiodata") ||
    !hostLabel.includes("assets/sample.wav loop")
  ) {
    fail(`${label}: host Web Audio boundary label is missing`);
  }
  if (ui.state.fftBins !== 32) {
    fail(`${label}: expected 32 FFT bins, got ${ui.state.fftBins}`);
  }
  if (ui.state.featurePackets < 1 || ui.state.audioPackets < 1) {
    fail(`${label}: no audio feature packet reached MoonBit`);
  }
  if (ui.state.patternTimerActive !== false || ui.state.lifecycleHidden !== false) {
    fail(
      `${label}: audio lifecycle diagnostics should start idle: ` +
        JSON.stringify({
          patternTimerActive: ui.state.patternTimerActive,
          lifecycleHidden: ui.state.lifecycleHidden,
        }),
    );
  }
  if (!ui.state.lastFeature || ui.state.lastFeature.source !== "synthetic fallback") {
    fail(`${label}: synthetic fallback was not active before enabling audio`);
  }
  if (!ui.analysisStatus.toLowerCase().includes("synthetic fallback")) {
    fail(`${label}: analysis status does not identify the synthetic fallback`);
  }
  if (!ui.audioToggle || ui.audioToggle.pressed !== "false") {
    fail(`${label}: audio toggle is missing or does not start disabled`);
  }
  if (!ui.playToggle || ui.playToggle.pressed !== "true") {
    fail(`${label}: playback toggle is missing or does not start playing`);
  }
  if (
    !ui.audioSourceControl ||
    JSON.stringify(ui.audioSourceControl.values) !==
      JSON.stringify(["synth", "fixture"]) ||
    ui.audioSourceControl.value !== "synth" ||
    ui.audioSourceControl.labels.some(labelText => !labelText)
  ) {
    fail(
      `${label}: audio source selector is missing or unexpected: ` +
        JSON.stringify(ui.audioSourceControl),
    );
  }
  if (
    !ui.intensity ||
    ui.intensity.min !== 0.25 ||
    ui.intensity.max !== 2.5 ||
    ui.intensity.step !== 0.05
  ) {
    fail(
      `${label}: intensity range is not 0.25..2.5 step 0.05: ` +
        JSON.stringify(ui.intensity),
    );
  }
  if (JSON.stringify(ui.paletteValues) !== JSON.stringify(["0", "1", "2"])) {
    fail(`${label}: palette selector does not expose three palettes`);
  }
  if (
    ui.state.audioSource !== "synth" ||
    ui.state.fixtureState !== "idle" ||
    ui.state.fixtureDecoded !== false ||
    ui.state.fixtureBytes !== 0 ||
    ui.state.fixtureFetches !== 0 ||
    ui.state.fixturePlaying !== false ||
    ui.state.fixtureLoop !== false
  ) {
    fail(
      `${label}: audio fixture should stay untouched before selection: ` +
        JSON.stringify({
          audioSource: ui.state.audioSource,
          fixtureState: ui.state.fixtureState,
          fixtureDecoded: ui.state.fixtureDecoded,
          fixtureBytes: ui.state.fixtureBytes,
          fixtureFetches: ui.state.fixtureFetches,
          fixturePlaying: ui.state.fixturePlaying,
          fixtureLoop: ui.state.fixtureLoop,
        }),
    );
  }

  await page.locator("#audio-source").selectOption("fixture");
  await page.waitForFunction(
    () => window.__audioReactiveInfo?.audioSource === "fixture",
    null,
    { timeout: 5_000 },
  );
  const fixtureSelected = await readAudioUi();
  if (
    fixtureSelected.state.audioSource !== "fixture" ||
    fixtureSelected.state.fixtureState !== "idle" ||
    fixtureSelected.state.fixtureDecoded !== false ||
    fixtureSelected.state.fixtureBytes !== 0 ||
    fixtureSelected.state.fixtureFetches !== 0 ||
    fixtureSelected.state.fixturePlaying !== false ||
    fixtureSelected.state.lastFeature?.source !== "synthetic fallback" ||
    fixtureSelected.audioSourceControl?.value !== "fixture"
  ) {
    fail(
      `${label}: selecting the fixture before enabling sound changed decode state: ` +
        JSON.stringify({
          state: fixtureSelected.state,
          audioSourceControl: fixtureSelected.audioSourceControl,
        }),
    );
  }
  if (
    !fixtureSelected.audioStatus.toLowerCase().includes("assets/sample.wav") ||
    !fixtureSelected.audioStatus.toLowerCase().includes("decodeaudiodata")
  ) {
    fail(`${label}: fixture selection status does not describe lazy decoding`);
  }

  await page.locator("#audio-toggle").click();
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === true &&
        state.audioSource === "fixture" &&
        state.fixtureState === "decoded" &&
        state.fixtureDecoded === true &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.lastFeature?.source ===
          "Web Audio AnalyserNode · assets/sample.wav loop"
      );
    },
    null,
    { timeout: 8_000 },
  );
  await page.waitForFunction(
    () => {
      const feature = window.__audioReactiveInfo?.lastFeature;
      return (
        feature?.source === "Web Audio AnalyserNode · assets/sample.wav loop" &&
        Number.isFinite(feature.rms) &&
        Number.isFinite(feature.bass) &&
        Number.isFinite(feature.mid) &&
        Number.isFinite(feature.treble) &&
        feature.rms > 0.01 &&
        feature.bass > 0.01 &&
        feature.mid > 0.005 &&
        feature.treble > 0.001
      );
    },
    null,
    { timeout: 8_000 },
  );
  const enabledUi = await readAudioUi();
  const enabled = enabledUi.state;
  if (
    enabled.audioMode !== "web-audio" ||
    enabled.contextState !== "running" ||
    enabled.lifecycleHidden !== false ||
    enabled.patternTimerActive !== true ||
    enabled.audioSource !== "fixture" ||
    enabled.fixtureState !== "decoded" ||
    enabled.fixtureDecoded !== true ||
    enabled.fixtureBytes !== expectedFixtureBytes ||
    enabled.contextSampleRate < 8000 ||
    enabled.fixtureSampleRate !== enabled.contextSampleRate ||
    enabled.fixtureChannels !== 1 ||
    Math.abs(enabled.fixtureDuration - 2) > 0.02 ||
    enabled.fixtureLoop !== true ||
    enabled.fixturePlaying !== true ||
    enabled.fixtureFetches !== 1 ||
    enabled.lastFeature?.source !== fixtureSourceLabel ||
    enabled.audioError
  ) {
    fail(
      `${label}: Web Audio fixture path did not start cleanly: ` +
        JSON.stringify(enabled),
    );
  }
  if (
    enabled.analyserCalls < 1 ||
    !Number.isFinite(enabled.lastFeature.rms) ||
    enabled.lastFeature.rms < 0 ||
    enabled.lastFeature.rms > 1 ||
    enabled.lastFeature.rms <= 0.01 ||
    enabled.lastFeature.bass <= 0.01 ||
    enabled.lastFeature.bass > 1 ||
    enabled.lastFeature.mid < 0 ||
    enabled.lastFeature.mid > 1 ||
    enabled.lastFeature.treble < 0 ||
    enabled.lastFeature.treble > 1
  ) {
    fail(
      `${label}: fixture features were not normalized or analysed: ` +
        JSON.stringify(enabled.lastFeature),
    );
  }
  if (enabledUi.audioToggle.pressed !== "true" || enabledUi.audioToggle.text !== "静音") {
    fail(`${label}: audio toggle did not expose the enabled state`);
  }
  if (
    !enabledUi.audioStatus.toLowerCase().includes("assets/sample.wav loop") ||
    !enabledUi.audioStatus.toLowerCase().includes("decoded") ||
    !enabledUi.analysisStatus.includes(fixtureSourceLabel)
  ) {
    fail(
      `${label}: enabled fixture status does not identify decode/loop: ` +
        JSON.stringify({
          audioStatus: enabledUi.audioStatus,
          analysisStatus: enabledUi.analysisStatus,
        }),
    );
  }

  await page.locator("#play-toggle").click();
  await page.waitForFunction(
    () => window.__audioReactiveInfo?.paused === true,
    null,
    { timeout: 5_000 },
  );
  const pausedToggle = await page.evaluate(() => {
    const toggle = document.querySelector("#play-toggle");
    return {
      text: toggle?.textContent?.trim() ?? "",
      pressed: toggle?.getAttribute("aria-pressed"),
    };
  });
  if (pausedToggle.pressed !== "false" || pausedToggle.text !== "播放") {
    fail(`${label}: playback toggle did not expose the paused state`);
  }

  const frozenFrame = await sampleCanvasHash(page);
  await page.locator("#intensity").evaluate(element => {
    element.value = "2";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForFunction(
    () => Math.abs(window.__audioReactiveInfo?.intensity - 2) < 0.0001,
    null,
    { timeout: 5_000 },
  );
  const intensityOutput = await page.locator("#intensity-output").textContent();
  if (intensityOutput?.trim() !== "2.00") {
    fail(`${label}: intensity output did not update to 2.00`);
  }
  const afterIntensity = await sampleCanvasHash(page);
  if (afterIntensity.hash === frozenFrame.hash) {
    fail(`${label}: changing intensity did not redraw the paused canvas`);
  }

  await page.locator("#intensity").evaluate(element => {
    element.value = "1";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForFunction(
    () => Math.abs(window.__audioReactiveInfo?.intensity - 1) < 0.0001,
    null,
    { timeout: 5_000 },
  );
  const beforePalette = await sampleCanvasHash(page);

  await page.locator("#palette").selectOption("2");
  await page.waitForFunction(
    () => window.__audioReactiveInfo?.palette === 2,
    null,
    { timeout: 5_000 },
  );
  const afterPalette = await sampleCanvasHash(page);
  if (afterPalette.hash === beforePalette.hash) {
    fail(`${label}: changing palette did not redraw the paused canvas`);
  }

  await page.locator("#play-toggle").click();
  await page.waitForFunction(
    () => window.__audioReactiveInfo?.paused === false,
    null,
    { timeout: 5_000 },
  );

  await page.locator("#audio-source").selectOption("synth");
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioSource === "synth" &&
        state.fixturePlaying === false &&
        state.fixtureLoop === false &&
        state.lastFeature?.source === "Web Audio AnalyserNode"
      );
    },
    null,
    { timeout: 5_000 },
  );
  const synthSwitchUi = await readAudioUi();
  if (
    synthSwitchUi.state.audioEnabled !== true ||
    synthSwitchUi.state.audioMode !== "web-audio" ||
    synthSwitchUi.state.contextState !== "running" ||
    synthSwitchUi.state.fixtureState !== "decoded" ||
    synthSwitchUi.state.fixtureDecoded !== true ||
    synthSwitchUi.state.fixtureBytes !== expectedFixtureBytes ||
    synthSwitchUi.state.fixtureFetches !== 1 ||
    synthSwitchUi.state.fixturePlaying !== false ||
    synthSwitchUi.state.fixtureLoop !== false ||
    synthSwitchUi.audioSourceControl?.value !== "synth" ||
    !synthSwitchUi.audioStatus.toLowerCase().includes(
      "oscillator + seeded noise",
    )
  ) {
    fail(
      `${label}: switching back to oscillator/noise did not stop the fixture loop: ` +
        JSON.stringify(synthSwitchUi),
    );
  }

  await page.locator("#audio-source").selectOption("fixture");
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioSource === "fixture" &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.lastFeature?.source ===
          "Web Audio AnalyserNode · assets/sample.wav loop"
      );
    },
    null,
    { timeout: 5_000 },
  );
  const fixtureAgainUi = await readAudioUi();
  if (
    fixtureAgainUi.state.fixtureFetches !== 1 ||
    fixtureAgainUi.state.fixtureBytes !== expectedFixtureBytes ||
    fixtureAgainUi.state.fixturePlaying !== true ||
    fixtureAgainUi.state.fixtureLoop !== true ||
    fixtureAgainUi.state.audioEnabled !== true
  ) {
    fail(
      `${label}: cached fixture did not restart its loop cleanly: ` +
        JSON.stringify(fixtureAgainUi.state),
    );
  }

  await page.locator("#audio-toggle").click();
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === false &&
        state.fixturePlaying === false &&
        state.lastFeature?.source === "synthetic fallback"
      );
    },
    null,
    { timeout: 5_000 },
  );
  const mutedUi = await readAudioUi();
  if (
    mutedUi.state.audioMode !== "web-audio-muted" ||
    mutedUi.state.contextState !== "running" ||
    mutedUi.state.audioSource !== "fixture" ||
    mutedUi.state.fixtureState !== "decoded" ||
    mutedUi.state.fixtureDecoded !== true ||
    mutedUi.state.fixtureBytes !== expectedFixtureBytes ||
    mutedUi.state.fixtureFetches !== 1 ||
    mutedUi.state.fixturePlaying !== false ||
    mutedUi.state.fixtureLoop !== false ||
    mutedUi.state.patternTimerActive !== false ||
    mutedUi.state.lastFeature?.source !== "synthetic fallback" ||
    mutedUi.audioToggle?.pressed !== "false" ||
    mutedUi.audioToggle?.text !== "启用声音" ||
    !mutedUi.audioStatus.toLowerCase().includes("synthetic fallback")
  ) {
    fail(
      `${label}: mute did not stop fixture playback or restore fallback: ` +
        JSON.stringify(mutedUi),
    );
  }

  await page.locator("#audio-toggle").click();
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === true &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.lastFeature?.source ===
          "Web Audio AnalyserNode · assets/sample.wav loop"
      );
    },
    null,
    { timeout: 8_000 },
  );
  const resumedUi = await readAudioUi();
  if (
    resumedUi.state.audioMode !== "web-audio" ||
    resumedUi.state.contextState !== "running" ||
    resumedUi.state.patternTimerActive !== true ||
    resumedUi.state.audioSource !== "fixture" ||
    resumedUi.state.fixtureFetches !== 1 ||
    resumedUi.state.fixtureBytes !== expectedFixtureBytes ||
    resumedUi.state.fixtureLoop !== true ||
    resumedUi.state.fixturePlaying !== true ||
    resumedUi.audioToggle?.pressed !== "true" ||
    resumedUi.audioToggle?.text !== "静音" ||
    !resumedUi.audioStatus.toLowerCase().includes("assets/sample.wav loop")
  ) {
    fail(
      `${label}: re-enabling audio did not restart the cached fixture loop: ` +
        JSON.stringify(resumedUi),
    );
  }

  const mockVisibility = hidden =>
    page.evaluate(hiddenValue => {
      window.__audioLifecycleVisibilityDescriptors ??= {
        hidden: Object.getOwnPropertyDescriptor(document, "hidden"),
        visibilityState: Object.getOwnPropertyDescriptor(
          document,
          "visibilityState",
        ),
      };
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => hiddenValue,
      });
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hiddenValue ? "hidden" : "visible"),
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const restoreVisibility = () =>
    page.evaluate(() => {
      const descriptors = window.__audioLifecycleVisibilityDescriptors;
      for (const key of ["hidden", "visibilityState"]) {
        const descriptor = descriptors?.[key];
        if (descriptor) {
          Object.defineProperty(document, key, descriptor);
        } else {
          delete document[key];
        }
      }
      delete window.__audioLifecycleVisibilityDescriptors;
      document.dispatchEvent(new Event("visibilitychange"));
      return {
        hidden: document.hidden,
        visibilityState: document.visibilityState,
      };
    });

  await mockVisibility(true);
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === true &&
        state.audioMode === "web-audio" &&
        state.contextState === "suspended" &&
        state.lifecycleHidden === true &&
        state.patternTimerActive === false &&
        state.fixturePlaying === false &&
        state.fixtureLoop === false &&
        state.fixtureFetches === 1 &&
        state.audioSource === "fixture"
      );
    },
    null,
    { timeout: 8_000 },
  );
  const hiddenUi = await readAudioUi();
  if (
    hiddenUi.state.audioEnabled !== true ||
    hiddenUi.state.audioMode !== "web-audio" ||
    hiddenUi.state.contextState !== "suspended" ||
    hiddenUi.state.lifecycleHidden !== true ||
    hiddenUi.state.patternTimerActive !== false ||
    hiddenUi.state.fixturePlaying !== false ||
    hiddenUi.state.fixtureLoop !== false ||
    hiddenUi.state.fixtureState !== "decoded" ||
    hiddenUi.state.fixtureDecoded !== true ||
    hiddenUi.state.fixtureBytes !== expectedFixtureBytes ||
    hiddenUi.state.fixtureFetches !== 1 ||
    hiddenUi.state.audioError !== "" ||
    hiddenUi.state.lastFeature?.source !== fixtureSourceLabel ||
    hiddenUi.audioToggle?.pressed !== "true" ||
    hiddenUi.audioToggle?.text !== "静音" ||
    !hiddenUi.audioStatus.includes("已挂起") ||
    !hiddenUi.audioStatus.includes("suspended") ||
    hiddenUi.audioStatus.includes("运行中") ||
    !hiddenUi.audioStatus.toLowerCase().includes("assets/sample.wav loop")
  ) {
    fail(
      `${label}: hiding the page did not suspend Web Audio or stop playback: ` +
        JSON.stringify(hiddenUi),
    );
  }
  const hiddenCounts = await page.evaluate(() => ({
    ticks: window.__moCreativeRuntimeTickCount,
    audioPackets: window.__audioReactiveInfo?.audioPackets ?? 0,
    featurePackets: window.__audioReactiveInfo?.featurePackets ?? 0,
    patternStep: window.__audioReactiveInfo?.patternStep ?? 0,
  }));
  await page.waitForTimeout(350);
  const hiddenAfterWaitUi = await readAudioUi();
  const hiddenAfterWaitTicks = await page.evaluate(
    () => window.__moCreativeRuntimeTickCount,
  );
  if (
    hiddenAfterWaitUi.state.patternTimerActive !== false ||
    hiddenAfterWaitUi.state.fixturePlaying !== false ||
    hiddenAfterWaitUi.state.audioPackets !== hiddenCounts.audioPackets ||
    hiddenAfterWaitUi.state.featurePackets !== hiddenCounts.featurePackets ||
    hiddenAfterWaitUi.state.patternStep !== hiddenCounts.patternStep ||
    hiddenAfterWaitTicks !== hiddenCounts.ticks
  ) {
    fail(
      `${label}: hidden audio lifecycle kept ticking: ` +
        JSON.stringify({
          hiddenCounts,
          after: {
            audioPackets: hiddenAfterWaitUi.state.audioPackets,
            featurePackets: hiddenAfterWaitUi.state.featurePackets,
            patternStep: hiddenAfterWaitUi.state.patternStep,
            ticks: hiddenAfterWaitTicks,
          },
        }),
    );
  }

  const restoredVisibility = await restoreVisibility();
  if (
    restoredVisibility.hidden !== false ||
    restoredVisibility.visibilityState !== "visible"
  ) {
    fail(
      `${label}: visibility mock did not restore document state: ` +
        JSON.stringify(restoredVisibility),
    );
  }
  await page.waitForFunction(
    counts => {
      const state = window.__audioReactiveInfo;
      const feature = state?.lastFeature;
      return (
        state?.audioEnabled === true &&
        state.audioMode === "web-audio" &&
        state.contextState === "running" &&
        state.lifecycleHidden === false &&
        state.patternTimerActive === true &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.fixtureFetches === 1 &&
        state.audioPackets > counts.audioPackets &&
        state.featurePackets > counts.featurePackets &&
        state.patternStep > counts.patternStep &&
        feature?.source === "Web Audio AnalyserNode · assets/sample.wav loop" &&
        Number.isFinite(feature.rms) &&
        feature.rms > 0.01 &&
        feature.bass > 0.01 &&
        feature.mid > 0.005 &&
        feature.treble > 0.001
      );
    },
    hiddenCounts,
    { timeout: 8_000 },
  );
  const visibleUi = await readAudioUi();
  const visibleTicks = await page.evaluate(
    () => window.__moCreativeRuntimeTickCount,
  );
  if (
    visibleUi.state.audioEnabled !== true ||
    visibleUi.state.audioMode !== "web-audio" ||
    visibleUi.state.contextState !== "running" ||
    visibleUi.state.lifecycleHidden !== false ||
    visibleUi.state.patternTimerActive !== true ||
    visibleUi.state.fixturePlaying !== true ||
    visibleUi.state.fixtureLoop !== true ||
    visibleUi.state.fixtureState !== "decoded" ||
    visibleUi.state.fixtureBytes !== expectedFixtureBytes ||
    visibleUi.state.fixtureFetches !== 1 ||
    visibleUi.state.audioError !== "" ||
    visibleUi.audioToggle?.pressed !== "true" ||
    visibleUi.audioToggle?.text !== "静音" ||
    visibleUi.state.lastFeature?.source !== fixtureSourceLabel ||
    visibleTicks <= hiddenCounts.ticks ||
    !visibleUi.audioStatus.includes("运行中") ||
    !visibleUi.audioStatus.includes("running") ||
    !visibleUi.audioStatus.toLowerCase().includes("assets/sample.wav loop") ||
    !visibleUi.audioStatus.toLowerCase().includes("decoded")
  ) {
    fail(
      `${label}: showing the page again did not resume audio cleanly: ` +
        JSON.stringify({ visibleUi, visibleTicks, hiddenCounts }),
    );
  }

  const persistedHiddenCounts = await page.evaluate(() => {
    const state = window.__audioReactiveInfo;
    const counts = {
      ticks: window.__moCreativeRuntimeTickCount,
      audioPackets: state?.audioPackets ?? 0,
      featurePackets: state?.featurePackets ?? 0,
      patternStep: state?.patternStep ?? 0,
    };
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    return counts;
  });
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === true &&
        state.contextState === "suspended" &&
        state.lifecycleHidden === true &&
        state.patternTimerActive === false &&
        state.fixturePlaying === false &&
        state.fixtureLoop === false &&
        state.fixtureFetches === 1
      );
    },
    null,
    { timeout: 8_000 },
  );
  const persistedHiddenUi = await readAudioUi();
  await page.waitForTimeout(350);
  const persistedAfterWaitUi = await readAudioUi();
  const persistedAfterWaitTicks = await page.evaluate(
    () => window.__moCreativeRuntimeTickCount,
  );
  if (
    persistedHiddenUi.state.contextState !== "suspended" ||
    persistedHiddenUi.state.lifecycleHidden !== true ||
    persistedHiddenUi.state.patternTimerActive !== false ||
    persistedHiddenUi.state.fixturePlaying !== false ||
    persistedHiddenUi.state.fixtureLoop !== false ||
    !persistedHiddenUi.audioStatus.includes("已挂起") ||
    persistedAfterWaitUi.state.patternTimerActive !== false ||
    persistedAfterWaitUi.state.fixturePlaying !== false ||
    persistedAfterWaitUi.state.audioPackets !== persistedHiddenCounts.audioPackets ||
    persistedAfterWaitUi.state.featurePackets !==
      persistedHiddenCounts.featurePackets ||
    persistedAfterWaitUi.state.patternStep !== persistedHiddenCounts.patternStep ||
    persistedAfterWaitTicks !== persistedHiddenCounts.ticks
  ) {
    fail(
      `${label}: persisted pagehide did not suspend audio or stop ticking: ` +
        JSON.stringify({
          persistedHiddenCounts,
          persistedHiddenUi,
          after: {
            audioPackets: persistedAfterWaitUi.state.audioPackets,
            featurePackets: persistedAfterWaitUi.state.featurePackets,
            patternStep: persistedAfterWaitUi.state.patternStep,
            ticks: persistedAfterWaitTicks,
          },
        }),
    );
  }

  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await page.waitForFunction(
    counts => {
      const state = window.__audioReactiveInfo;
      const feature = state?.lastFeature;
      return (
        state?.audioEnabled === true &&
        state.audioMode === "web-audio" &&
        state.contextState === "running" &&
        state.lifecycleHidden === false &&
        state.patternTimerActive === true &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.fixtureFetches === 1 &&
        state.audioPackets > counts.audioPackets &&
        state.featurePackets > counts.featurePackets &&
        state.patternStep > counts.patternStep &&
        feature?.source === "Web Audio AnalyserNode · assets/sample.wav loop" &&
        Number.isFinite(feature.rms) &&
        feature.rms > 0.01 &&
        feature.bass > 0.01 &&
        feature.mid > 0.005 &&
        feature.treble > 0.001
      );
    },
    persistedHiddenCounts,
    { timeout: 8_000 },
  );
  const persistedVisibleUi = await readAudioUi();
  const persistedVisibleTicks = await page.evaluate(
    () => window.__moCreativeRuntimeTickCount,
  );
  if (
    persistedVisibleUi.state.audioEnabled !== true ||
    persistedVisibleUi.state.audioMode !== "web-audio" ||
    persistedVisibleUi.state.contextState !== "running" ||
    persistedVisibleUi.state.lifecycleHidden !== false ||
    persistedVisibleUi.state.patternTimerActive !== true ||
    persistedVisibleUi.state.fixturePlaying !== true ||
    persistedVisibleUi.state.fixtureLoop !== true ||
    persistedVisibleUi.state.fixtureState !== "decoded" ||
    persistedVisibleUi.state.fixtureBytes !== expectedFixtureBytes ||
    persistedVisibleUi.state.fixtureFetches !== 1 ||
    persistedVisibleUi.state.audioError !== "" ||
    persistedVisibleUi.audioToggle?.pressed !== "true" ||
    persistedVisibleUi.audioToggle?.text !== "静音" ||
    persistedVisibleUi.state.lastFeature?.source !== fixtureSourceLabel ||
    persistedVisibleTicks <= persistedHiddenCounts.ticks ||
    !persistedVisibleUi.audioStatus.includes("运行中") ||
    !persistedVisibleUi.audioStatus.includes("running") ||
    !persistedVisibleUi.audioStatus.toLowerCase().includes("decoded")
  ) {
    fail(
      `${label}: persisted pageshow did not resume cached fixture audio: ` +
        JSON.stringify({
          persistedVisibleUi,
          persistedVisibleTicks,
          persistedHiddenCounts,
        }),
    );
  }

  await page.locator("#audio-toggle").click();
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === false &&
        state.audioMode === "web-audio-muted" &&
        state.contextState === "running" &&
        state.patternTimerActive === false &&
        state.fixturePlaying === false &&
        state.lastFeature?.source === "synthetic fallback"
      );
    },
    null,
    { timeout: 5_000 },
  );
  await mockVisibility(true);
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      return (
        state?.audioEnabled === false &&
        state.audioMode === "web-audio-muted" &&
        state.contextState === "suspended" &&
        state.lifecycleHidden === true &&
        state.patternTimerActive === false &&
        state.fixturePlaying === false &&
        state.fixtureFetches === 1
      );
    },
    null,
    { timeout: 8_000 },
  );
  await restoreVisibility();
  await page.waitForFunction(
    () => window.__audioReactiveInfo?.lifecycleHidden === false,
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(150);
  const mutedVisibleUi = await readAudioUi();
  if (
    mutedVisibleUi.state.audioEnabled !== false ||
    mutedVisibleUi.state.audioMode !== "web-audio-muted" ||
    mutedVisibleUi.state.contextState !== "suspended" ||
    mutedVisibleUi.state.lifecycleHidden !== false ||
    mutedVisibleUi.state.patternTimerActive !== false ||
    mutedVisibleUi.state.fixturePlaying !== false ||
    mutedVisibleUi.state.fixtureLoop !== false ||
    mutedVisibleUi.state.fixtureFetches !== 1 ||
    mutedVisibleUi.state.audioError !== ""
  ) {
    fail(
      `${label}: muted audio resumed on visibility change instead of staying suspended: ` +
        JSON.stringify(mutedVisibleUi),
    );
  }
  await page.locator("#audio-toggle").click();
  await page.waitForFunction(
    () => {
      const state = window.__audioReactiveInfo;
      const feature = state?.lastFeature;
      return (
        state?.audioEnabled === true &&
        state.audioMode === "web-audio" &&
        state.contextState === "running" &&
        state.lifecycleHidden === false &&
        state.patternTimerActive === true &&
        state.fixturePlaying === true &&
        state.fixtureLoop === true &&
        state.fixtureFetches === 1 &&
        feature?.source === "Web Audio AnalyserNode · assets/sample.wav loop" &&
        Number.isFinite(feature.rms) &&
        feature.rms > 0.01 &&
        feature.bass > 0.01
      );
    },
    null,
    { timeout: 8_000 },
  );
  const mutedReenabledUi = await readAudioUi();
  if (
    mutedReenabledUi.state.audioEnabled !== true ||
    mutedReenabledUi.state.audioMode !== "web-audio" ||
    mutedReenabledUi.state.contextState !== "running" ||
    mutedReenabledUi.state.lifecycleHidden !== false ||
    mutedReenabledUi.state.patternTimerActive !== true ||
    mutedReenabledUi.state.fixturePlaying !== true ||
    mutedReenabledUi.state.fixtureLoop !== true ||
    mutedReenabledUi.state.fixtureFetches !== 1 ||
    mutedReenabledUi.state.fixtureBytes !== expectedFixtureBytes ||
    mutedReenabledUi.state.audioError !== "" ||
    mutedReenabledUi.audioToggle?.pressed !== "true" ||
    mutedReenabledUi.audioToggle?.text !== "静音" ||
    !mutedReenabledUi.audioStatus.includes("运行中") ||
    !mutedReenabledUi.audioStatus.includes("running") ||
    !mutedReenabledUi.audioStatus.toLowerCase().includes("assets/sample.wav loop")
  ) {
    fail(
      `${label}: explicit re-enable did not resume muted audio after visibility: ` +
        JSON.stringify(mutedReenabledUi),
    );
  }
  if (pageErrors.length > 0) {
    fail(`${label}: audio visualizer page error: ${pageErrors.join("; ")}`);
  }

  return {
    initial: ui,
    fixtureSelectedBeforeEnable: {
      audioSource: fixtureSelected.state.audioSource,
      fixtureState: fixtureSelected.state.fixtureState,
      fixtureBytes: fixtureSelected.state.fixtureBytes,
      fixtureFetches: fixtureSelected.state.fixtureFetches,
      lastFeatureSource: fixtureSelected.state.lastFeature?.source ?? "",
      audioStatus: fixtureSelected.audioStatus,
    },
    enabled: {
      audioMode: enabled.audioMode,
      contextState: enabled.contextState,
      contextSampleRate: enabled.contextSampleRate,
      audioPackets: enabled.audioPackets,
      featurePackets: enabled.featurePackets,
      fftBins: enabled.fftBins,
      audioSource: enabled.audioSource,
      fixtureState: enabled.fixtureState,
      fixtureDecoded: enabled.fixtureDecoded,
      fixtureBytes: enabled.fixtureBytes,
      fixtureSampleRate: enabled.fixtureSampleRate,
      fixtureChannels: enabled.fixtureChannels,
      fixtureDuration: enabled.fixtureDuration,
      fixtureLoop: enabled.fixtureLoop,
      fixturePlaying: enabled.fixturePlaying,
      fixtureFetches: enabled.fixtureFetches,
      lastFeatureSource: enabled.lastFeature?.source ?? "",
      analysisStatus: enabledUi.analysisStatus,
      audioStatus: enabledUi.audioStatus,
    },
    sourceSwitch: {
      synth: {
        audioSource: synthSwitchUi.state.audioSource,
        fixturePlaying: synthSwitchUi.state.fixturePlaying,
        fixtureLoop: synthSwitchUi.state.fixtureLoop,
        fixtureFetches: synthSwitchUi.state.fixtureFetches,
        lastFeatureSource: synthSwitchUi.state.lastFeature?.source ?? "",
      },
      fixtureAgain: {
        audioSource: fixtureAgainUi.state.audioSource,
        fixturePlaying: fixtureAgainUi.state.fixturePlaying,
        fixtureLoop: fixtureAgainUi.state.fixtureLoop,
        fixtureFetches: fixtureAgainUi.state.fixtureFetches,
        lastFeatureSource: fixtureAgainUi.state.lastFeature?.source ?? "",
      },
    },
    muteAndResume: {
      muted: {
        audioEnabled: mutedUi.state.audioEnabled,
        audioMode: mutedUi.state.audioMode,
        fixturePlaying: mutedUi.state.fixturePlaying,
        fixtureLoop: mutedUi.state.fixtureLoop,
        fixtureFetches: mutedUi.state.fixtureFetches,
        lastFeatureSource: mutedUi.state.lastFeature?.source ?? "",
        audioToggle: mutedUi.audioToggle,
      },
      resumed: {
        audioEnabled: resumedUi.state.audioEnabled,
        audioMode: resumedUi.state.audioMode,
        contextState: resumedUi.state.contextState,
        fixturePlaying: resumedUi.state.fixturePlaying,
        fixtureLoop: resumedUi.state.fixtureLoop,
        fixtureFetches: resumedUi.state.fixtureFetches,
        lastFeatureSource: resumedUi.state.lastFeature?.source ?? "",
        audioToggle: resumedUi.audioToggle,
      },
    },
    lifecycle: {
      hiddenVisibility: {
        contextState: hiddenUi.state.contextState,
        lifecycleHidden: hiddenUi.state.lifecycleHidden,
        patternTimerActive: hiddenUi.state.patternTimerActive,
        fixturePlaying: hiddenUi.state.fixturePlaying,
        patternStep: hiddenUi.state.patternStep,
        audioPackets: hiddenUi.state.audioPackets,
      },
      visibleAfterHide: {
        contextState: visibleUi.state.contextState,
        lifecycleHidden: visibleUi.state.lifecycleHidden,
        patternTimerActive: visibleUi.state.patternTimerActive,
        fixturePlaying: visibleUi.state.fixturePlaying,
        fixtureLoop: visibleUi.state.fixtureLoop,
        fixtureFetches: visibleUi.state.fixtureFetches,
        patternStep: visibleUi.state.patternStep,
        audioPackets: visibleUi.state.audioPackets,
      },
      pagehidePersisted: {
        contextState: persistedHiddenUi.state.contextState,
        lifecycleHidden: persistedHiddenUi.state.lifecycleHidden,
        patternTimerActive: persistedHiddenUi.state.patternTimerActive,
        fixturePlaying: persistedHiddenUi.state.fixturePlaying,
      },
      pageshowPersisted: {
        contextState: persistedVisibleUi.state.contextState,
        lifecycleHidden: persistedVisibleUi.state.lifecycleHidden,
        patternTimerActive: persistedVisibleUi.state.patternTimerActive,
        fixturePlaying: persistedVisibleUi.state.fixturePlaying,
        fixtureLoop: persistedVisibleUi.state.fixtureLoop,
        fixtureFetches: persistedVisibleUi.state.fixtureFetches,
        patternStep: persistedVisibleUi.state.patternStep,
        audioPackets: persistedVisibleUi.state.audioPackets,
      },
      mutedVisibility: {
        audioEnabled: mutedVisibleUi.state.audioEnabled,
        contextState: mutedVisibleUi.state.contextState,
        lifecycleHidden: mutedVisibleUi.state.lifecycleHidden,
        patternTimerActive: mutedVisibleUi.state.patternTimerActive,
        fixturePlaying: mutedVisibleUi.state.fixturePlaying,
      },
      mutedReenabled: {
        audioEnabled: mutedReenabledUi.state.audioEnabled,
        contextState: mutedReenabledUi.state.contextState,
        patternTimerActive: mutedReenabledUi.state.patternTimerActive,
        fixturePlaying: mutedReenabledUi.state.fixturePlaying,
        fixtureFetches: mutedReenabledUi.state.fixtureFetches,
      },
    },
    intensityCanvasChanged: afterIntensity.hash !== frozenFrame.hash,
    paletteCanvasChanged: afterPalette.hash !== beforePalette.hash,
  };
}

async function captureShowcaseScreenshot(context, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    const response = await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase screenshot: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector(".sketch-grid");
    await page.waitForFunction(
      () => {
        const frame = document.querySelector(".hero-demo iframe");
        if (!(frame instanceof HTMLIFrameElement)) {
          return false;
        }
        try {
          return frame.contentWindow?.__generativeOrbitState === "running";
        } catch {
          return false;
        }
      },
      null,
      { timeout: 20_000 },
    );
    const posterState = await page.evaluate(async () => {
      const images = [...document.querySelectorAll("img[data-poster-src]")];
      const loaded = await Promise.all(
        images.map(async image => {
          image.loading = "eager";
          const source = image
            .closest("picture")
            ?.querySelector("source[data-poster-src]");
          if (source && !source.hasAttribute("srcset")) {
            if (source.dataset.posterSrcset) {
              const poster = image.closest(".run-poster");
              const rect = poster?.getBoundingClientRect();
              const intrinsicWidth =
                Number(image.getAttribute("width")) || 1280;
              const intrinsicHeight =
                Number(image.getAttribute("height")) || 720;
              const coverWidth = rect
                ? Math.max(
                    rect.width,
                    rect.height > 0
                      ? (rect.height * intrinsicWidth) / intrinsicHeight
                      : 0,
                  )
                : intrinsicWidth;
              source.sizes = `${Math.ceil(
                coverWidth > 0 ? coverWidth : intrinsicWidth,
              )}px`;
              source.srcset = source.dataset.posterSrcset;
            } else {
              source.srcset = source.dataset.posterSrc;
            }
          }
          if (!image.hasAttribute("src")) {
            image.src = image.dataset.posterSrc;
          }
          let decoded = false;
          try {
            await image.decode();
            decoded = image.complete && image.naturalWidth > 0;
          } catch {
            decoded = false;
          }
          if (!decoded) {
            return false;
          }
          image.classList.add("is-loaded");
          image.closest(".run-poster")?.setAttribute("data-poster-loaded", "");
          return true;
        }),
      );
      return {
        total: images.length,
        loaded: loaded.filter(Boolean).length,
      };
    });
    if (posterState.total !== posterState.loaded) {
      fail(
        `showcase screenshot: loaded ${posterState.loaded}/${posterState.total} deferred posters`,
      );
    }
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    await page.waitForTimeout(450);
    if (pageErrors.length > 0) {
      fail(`showcase screenshot: page error: ${pageErrors.join("; ")}`);
    }
    await page.screenshot({
      path: join(screenshotsDir, "showcase.png"),
      fullPage: true,
    });
    return posterState;
  } finally {
    await page.close();
  }
}

async function inspectResponsiveHome(context, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const layouts = [];
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase responsive: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector(".sketch-grid");
    await page.evaluate(async () => {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
    });
    for (const width of [1440, 1280, 1100, 1000, 960, 760, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        () =>
          new Promise(resolve =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const layout = await page.evaluate(() => {
        const grid = document.querySelector(".sketch-grid");
        if (!(grid instanceof HTMLElement)) {
          return { error: "sketch grid is missing" };
        }
        const gridRect = grid.getBoundingClientRect();
        const cards = [...grid.children].filter(
          child => child instanceof HTMLElement && child.matches(".sketch-card"),
        );
        const rowBounds = [];
        for (const card of cards) {
          const rect = card.getBoundingClientRect();
          let row = rowBounds.find(item => Math.abs(item.top - rect.top) < 2);
          if (!row) {
            row = { top: rect.top, left: rect.left, right: rect.right, count: 0 };
            rowBounds.push(row);
          }
          row.left = Math.min(row.left, rect.left);
          row.right = Math.max(row.right, rect.right);
          row.count += 1;
        }
        const overlaps = cards
          .map(card => {
            const stage = card.querySelector(".sketch-stage");
            const copy = card.querySelector(".sketch-copy");
            if (!stage || !copy) {
              return null;
            }
            const stageRect = stage.getBoundingClientRect();
            const copyRect = copy.getBoundingClientRect();
            const overlapWidth =
              Math.min(stageRect.right, copyRect.right) -
              Math.max(stageRect.left, copyRect.left);
            const overlapHeight =
              Math.min(stageRect.bottom, copyRect.bottom) -
              Math.max(stageRect.top, copyRect.top);
            return overlapWidth > 1 && overlapHeight > 1
              ? Math.round(overlapWidth * overlapHeight)
              : 0;
          })
          .filter(area => area !== null);
        const nav = document.querySelector(".site-nav");
        const navLinks = nav
          ? [...nav.querySelectorAll("a")].map(link => {
              const rect = link.getBoundingClientRect();
              return {
                href: link.getAttribute("href"),
                left: rect.left,
                right: rect.right,
                width: rect.width,
              };
            })
          : [];
        return {
          width: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          scrollHeight: document.documentElement.scrollHeight,
          gridWidth: gridRect.width,
          rows: rowBounds.map(row => ({
            count: row.count,
            coverage:
              Math.round(((row.right - row.left) / gridRect.width) * 1000) /
              1000,
          })),
          cardOverlaps: overlaps,
          navScrollable: nav ? nav.scrollWidth > nav.clientWidth + 1 : true,
          navLinksVisible:
            navLinks.length > 0 &&
            navLinks.every(
              link =>
                link.width > 0 &&
                link.left >= -0.5 &&
                link.right <= window.innerWidth + 0.5,
            ),
        };
      });
      layout.readability = await inspectHomeReadability(
        page,
        `showcase responsive ${width}px`,
      );
      if (layout.error) {
        fail(`showcase responsive: ${layout.error}`);
      }
      if (layout.scrollWidth > width + 1) {
        fail(
          `showcase responsive ${width}px: document is ${layout.scrollWidth}px wide`,
        );
      }
      if (layout.rows.some(row => row.coverage < 0.9)) {
        fail(
          `showcase responsive ${width}px: gallery row leaves a large horizontal gap: ${JSON.stringify(layout.rows)}`,
        );
      }
      const singleCardRows = layout.rows.filter(row => row.count === 1).length;
      if (width > 760 && singleCardRows > 2) {
        fail(
          `showcase responsive ${width}px: too many cards occupy a row alone: ${JSON.stringify(layout.rows)}`,
        );
      }
      if (width >= 1100 && layout.scrollHeight > 6800) {
        fail(
          `showcase responsive ${width}px: compact desktop layout is ${layout.scrollHeight}px tall`,
        );
      }
      if (width === 960 && layout.scrollHeight > 8000) {
        fail(
          `showcase responsive ${width}px: tablet layout is ${layout.scrollHeight}px tall`,
        );
      }
      if (layout.cardOverlaps.some(area => area > 0)) {
        fail(
          `showcase responsive ${width}px: stage and copy overlap in a sketch card`,
        );
      }
      if (layout.navScrollable) {
        fail(
          `showcase responsive ${width}px: top navigation scrolls horizontally`,
        );
      }
      if (!layout.navLinksVisible) {
        fail(
          `showcase responsive ${width}px: top navigation links leave the viewport`,
        );
      }
      layouts.push(layout);
    }
    if (pageErrors.length > 0) {
      fail(`showcase responsive: page error: ${pageErrors.join("; ")}`);
    }
    return layouts;
  } finally {
    await page.close();
  }
}

async function inspectDemoLoadRecovery(context, origin) {
  const page = await context.newPage();
  const urlPattern = /\/sketches\/particle-type\/index\.html(?:\?.*)?$/;
  const linkSelector =
    'a[data-run-iframe="./sketches/particle-type/index.html"]';
  let requests = 0;
  let pendingRoute = null;
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  try {
    await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    await page.waitForSelector(linkSelector);
    await page.route(urlPattern, route => {
      requests += 1;
      if (requests === 1) {
        pendingRoute = route;
        return;
      }
      return route.continue();
    });
    await page.clock.install();
    await page.evaluate(selector => {
      document.querySelector(selector)?.click();
    }, linkSelector);
    await page.clock.fastForward(13_000);
    const errorState = await page.evaluate(selector => {
      const stage = document.querySelector(selector)?.closest("[data-run-stage]");
      const loading = stage?.querySelector(".run-loading");
      const retry = loading?.querySelector(".run-retry");
      const rect = retry?.getBoundingClientRect();
      return {
        text: loading?.textContent?.trim() ?? "",
        role: loading?.getAttribute("role") ?? "",
        errorClass: loading?.classList.contains("is-error") ?? false,
        busy: stage?.hasAttribute("aria-busy") ?? null,
        retryText: retry?.textContent?.trim() ?? "",
        retryWidth: rect ? Math.round(rect.width) : 0,
        retryHeight: rect ? Math.round(rect.height) : 0,
        focusedRetry: document.activeElement === retry,
      };
    }, linkSelector);
    if (
      !errorState.text.includes("演示载入超时") ||
      errorState.role !== "alert" ||
      !errorState.errorClass ||
      errorState.busy ||
      errorState.retryText !== "重试" ||
      errorState.retryWidth < 36 ||
      errorState.retryHeight < 36 ||
      !errorState.focusedRetry
    ) {
      fail(
        `showcase index: load timeout state is incomplete: ${JSON.stringify(errorState)}`,
      );
    }
    await page.evaluate(() => {
      document.querySelector(".run-loading .run-retry")?.click();
    });
    let recovered = null;
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      recovered = await page.evaluate(selector => {
        const stage = document.querySelector(selector)?.closest("[data-run-stage]");
        const iframe = stage?.querySelector("iframe");
        return {
          overlay: Boolean(stage?.querySelector(".run-loading")),
          busy: stage?.hasAttribute("aria-busy") ?? null,
          hasCanvas: Boolean(iframe?.contentDocument?.querySelector("canvas")),
          src: iframe?.getAttribute("src") ?? "",
        };
      }, linkSelector);
      if (recovered.hasCanvas && !recovered.overlay) {
        break;
      }
      await page.waitForTimeout(50);
    }
    if (!recovered?.hasCanvas) {
      fail(
        `showcase index: retrying a timed-out demo did not load its content: ${JSON.stringify(recovered)}`,
      );
    }
    if (recovered.overlay || recovered.busy) {
      fail(
        `showcase index: recovered demo kept its loading state: ${JSON.stringify(recovered)}`,
      );
    }
    if (requests < 2) {
      fail(
        `showcase index: retrying a timed-out demo did not re-request it: ${requests} request(s)`,
      );
    }
    if (pageErrors.length > 0) {
      fail(`showcase index: load recovery page error: ${pageErrors.join("; ")}`);
    }
    return { errorState, recovered, requests };
  } finally {
    if (pendingRoute) {
      await pendingRoute.abort().catch(() => {});
    }
    await page.unroute(urlPattern).catch(() => {});
    await page.close();
  }
}

async function inspectHeroLoadRecovery(context, origin) {
  const urlPattern = /\/sketches\/generative-orbit\/index\.html(?:\?.*)?$/;
  const heroSrc = "./sketches/generative-orbit/index.html";
  const frameSelector = ".hero-demo-frame";

  const readHeroState = page =>
    page.evaluate(selector => {
      const isVisible = element => {
        if (!element) {
          return false;
        }
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          Number.parseFloat(style.opacity) > 0 &&
          rect.width > 0 &&
          rect.height > 0
        );
      };
      const frame = document.querySelector(selector);
      const iframe = frame?.querySelector("iframe");
      const overlay = frame?.querySelector(".run-loading");
      const retry = overlay?.querySelector(".run-retry");
      const message = overlay?.querySelector("span");
      const activate = frame?.querySelector(".hero-activate");
      const deactivate = frame?.querySelector(".hero-deactivate");
      const activateLabel = activate?.querySelector(".hero-activate-label");
      const frameRect = frame?.getBoundingClientRect();
      const overlayRect = overlay?.getBoundingClientRect();
      const retryRect = retry?.getBoundingClientRect();
      const overlayStyle = overlay ? getComputedStyle(overlay) : null;
      const retryStyle = retry ? getComputedStyle(retry) : null;
      const deactivateStyle = deactivate
        ? getComputedStyle(deactivate)
        : null;
      const overlayInset =
        frameRect && overlayRect
          ? {
              left: Math.round((overlayRect.left - frameRect.left) * 10) / 10,
              top: Math.round((overlayRect.top - frameRect.top) * 10) / 10,
              right:
                Math.round((frameRect.right - overlayRect.right) * 10) / 10,
              bottom:
                Math.round((frameRect.bottom - overlayRect.bottom) * 10) / 10,
            }
          : null;
      const overlayVisible = isVisible(overlay);
      const retryVisible = isVisible(retry);
      const visibleControlCount = selector =>
        [...(frame?.querySelectorAll(selector) ?? [])].filter(isVisible).length;
      return {
        viewport: { width: innerWidth, height: innerHeight },
        scrollWidth: document.documentElement.scrollWidth,
        guarded: frame?.classList.contains("is-touch-guarded") ?? false,
        loaded: frame?.classList.contains("is-hero-loaded") ?? false,
        interactive: frame?.classList.contains("is-interactive") ?? false,
        busy: frame?.hasAttribute("aria-busy") ?? null,
        busyValue: frame?.getAttribute("aria-busy") ?? null,
        overlayCount: frame?.querySelectorAll(".run-loading").length ?? -1,
        errorRetryCount:
          frame?.querySelectorAll(".run-loading.is-error .run-retry").length ??
          -1,
        overlayPresent: Boolean(overlay),
        overlayVisible,
        overlayRole: overlay?.getAttribute("role") ?? "",
        overlayText:
          overlay?.textContent?.replace(/\s+/g, " ").trim() ?? "",
        overlayError: overlay?.classList.contains("is-error") ?? false,
        overlayFontSize: overlayStyle
          ? Number.parseFloat(overlayStyle.fontSize)
          : 0,
        messageFontSize: message
          ? Number.parseFloat(getComputedStyle(message).fontSize)
          : overlayStyle
            ? Number.parseFloat(overlayStyle.fontSize)
            : 0,
        overlayBorderRadius: overlayStyle
          ? Number.parseFloat(overlayStyle.borderRadius)
          : 0,
        overlayZIndex: overlayStyle
          ? Number.parseInt(overlayStyle.zIndex, 10) || 0
          : 0,
        deactivateZIndex: deactivateStyle
          ? Number.parseInt(deactivateStyle.zIndex, 10) || 0
          : 0,
        overlayInset,
        overlayFits:
          Boolean(overlay) &&
          overlay.scrollWidth <= overlay.clientWidth + 1 &&
          overlay.scrollHeight <= overlay.clientHeight + 1,
        retryPresent: Boolean(retry),
        retryVisible,
        retryText: retry?.textContent?.trim() ?? "",
        retryAriaLabel: retry?.getAttribute("aria-label") ?? "",
        retryWidth: retryRect
          ? Math.round(retryRect.width * 10) / 10
          : 0,
        retryHeight: retryRect
          ? Math.round(retryRect.height * 10) / 10
          : 0,
        retryFontSize: retryStyle
          ? Number.parseFloat(retryStyle.fontSize)
          : 0,
        retryFocusVisible: retry?.matches(":focus-visible") ?? false,
        retryOutlineWidth: retryStyle
          ? Number.parseFloat(retryStyle.outlineWidth) || 0
          : 0,
        focusedRetry: document.activeElement === retry,
        visibleErrorControls: visibleControlCount(
          ".run-loading.is-error, .run-retry",
        ),
        visibleGuardControls: visibleControlCount(
          ".hero-activate, .hero-deactivate",
        ),
        visibleGuardAndErrorControls: visibleControlCount(
          ".hero-activate, .hero-deactivate, .run-loading.is-error, .run-retry",
        ),
        activateCount: frame?.querySelectorAll(".hero-activate").length ?? -1,
        deactivateCount:
          frame?.querySelectorAll(".hero-deactivate").length ?? -1,
        activateVisible: isVisible(activate),
        deactivateVisible: isVisible(deactivate),
        activateHidden: activate?.hidden ?? null,
        deactivateHidden: deactivate?.hidden ?? null,
        activateText:
          activateLabel?.textContent?.trim() ??
          activate?.textContent?.trim() ??
          "",
        activateAriaLabel: activate?.getAttribute("aria-label") ?? "",
        focusedActivate: document.activeElement === activate,
        iframePresent: Boolean(iframe),
        iframeInert: iframe?.inert ?? null,
        iframeSrc: iframe?.getAttribute("src") ?? null,
        iframeHasSrc: iframe?.hasAttribute("src") ?? null,
        iframePointerEvents: iframe
          ? getComputedStyle(iframe).pointerEvents
          : null,
        iframeFocused: document.activeElement === iframe,
        iframeHasCanvas: Boolean(
          iframe?.contentDocument?.querySelector("canvas"),
        ),
      };
    }, frameSelector);

  const waitForHeroState = async (page, predicate, timeoutMs = 10_000) => {
    const deadline = Date.now() + timeoutMs;
    let state = await readHeroState(page);
    while (!predicate(state) && Date.now() < deadline) {
      await page.waitForTimeout(50);
      state = await readHeroState(page);
    }
    return state;
  };

  const waitForRequests = async (page, requests, count, timeoutMs = 5_000) => {
    const deadline = Date.now() + timeoutMs;
    while (requests.length < count && Date.now() < deadline) {
      await page.waitForTimeout(50);
    }
    return requests.length >= count;
  };

  const routeHero = async (page, holdCount = 0) => {
    const requests = [];
    const heldRoutes = [];
    let remainingHolds = holdCount;
    await page.route(urlPattern, route => {
      requests.push(route.request().url());
      if (remainingHolds > 0) {
        remainingHolds -= 1;
        heldRoutes.push(route);
        return;
      }
      return route.continue();
    });
    const cleanup = async () => {
      for (const route of heldRoutes.splice(0)) {
        await route.abort().catch(() => {});
      }
      await page.unroute(urlPattern).catch(() => {});
    };
    return { requests, heldRoutes, cleanup };
  };

  const assertOverlayGeometry = (state, label, minTarget) => {
    const insetFits =
      Boolean(state.overlayInset) &&
      Object.values(state.overlayInset).every(
        value => value >= 0.5 && value <= 1.5,
      );
    if (
      !state.overlayVisible ||
      !insetFits ||
      !state.overlayFits ||
      state.overlayBorderRadius !== 19 ||
      state.overlayZIndex <= state.deactivateZIndex ||
      state.overlayFontSize < 12 ||
      state.overlayCount !== 1 ||
      state.activateCount !== 1 ||
      state.deactivateCount !== 1 ||
      state.scrollWidth > state.viewport.width + 1
    ) {
      fail(
        `showcase index: ${label} hero overlay geometry is invalid: ${JSON.stringify(state)}`,
      );
    }
    if (state.retryPresent) {
      if (
        state.retryWidth < minTarget ||
        state.retryHeight < minTarget ||
        state.retryFontSize < 12
      ) {
        fail(
          `showcase index: ${label} hero retry target must be at least ${minTarget}x${minTarget}: ${JSON.stringify(state)}`,
        );
      }
    }
  };

  const assertErrorState = (
    state,
    label,
    { minTarget, expectedGuarded, expectedInert },
  ) => {
    assertOverlayGeometry(state, label, minTarget);
    if (
      state.overlayRole !== "alert" ||
      !state.overlayError ||
      !state.overlayText.includes("互动演示载入超时") ||
      state.messageFontSize < 12 ||
      !state.retryVisible ||
      state.retryText !== "重试" ||
      state.retryAriaLabel !== "重试载入互动演示" ||
      !state.focusedRetry ||
      !state.retryFocusVisible ||
      state.retryOutlineWidth < 2 ||
      state.busy !== false ||
      state.loaded ||
      state.interactive ||
      state.guarded !== expectedGuarded ||
      state.iframeInert !== expectedInert ||
      state.errorRetryCount !== 1 ||
      state.visibleErrorControls !== 2
    ) {
      fail(
        `showcase index: ${label} hero timeout state is incomplete: ${JSON.stringify(state)}`,
      );
    }
  };

  const assertLoadingStatus = (state, label, minTarget) => {
    assertOverlayGeometry(state, label, minTarget);
    if (
      state.overlayRole !== "status" ||
      state.overlayError ||
      !state.overlayText.includes("正在载入互动演示…") ||
      state.messageFontSize < 12 ||
      state.retryPresent ||
      state.errorRetryCount !== 0 ||
      state.visibleErrorControls !== 0 ||
      state.busy !== true ||
      state.busyValue !== "true" ||
      state.loaded ||
      state.interactive
    ) {
      fail(
        `showcase index: ${label} hero loading status is incomplete: ${JSON.stringify(state)}`,
      );
    }
  };

  const assertNoPageErrors = (pageErrors, label) => {
    if (pageErrors.length > 0) {
      fail(
        `showcase index: ${label} hero recovery page error: ${pageErrors.join("; ")}`,
      );
    }
  };

  const summary = {};

  {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const routes = await routeHero(page, 1);
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      await page.waitForSelector("h1");
      const initial = await readHeroState(page);
      if (
        !initial.guarded ||
        initial.iframeHasSrc ||
        initial.overlayPresent ||
        !initial.activateVisible ||
        initial.deactivateHidden !== true
      ) {
        fail(
          `showcase index: guarded mobile hero did not start idle: ${JSON.stringify(initial)}`,
        );
      }
      await page.clock.install();
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .hero-activate")?.click();
      });
      const loading = await readHeroState(page);
      assertLoadingStatus(loading, "guarded mobile 390x844", 44);
      await page.clock.fastForward(13_000);
      const mobileError = await readHeroState(page);
      assertErrorState(mobileError, "guarded mobile 390x844", {
        minTarget: 44,
        expectedGuarded: true,
        expectedInert: true,
      });
      if (
        !mobileError.activateVisible ||
        mobileError.deactivateHidden !== true ||
        mobileError.deactivateVisible
      ) {
        fail(
          `showcase index: guarded mobile timeout broke the activation guard: ${JSON.stringify(mobileError)}`,
        );
      }
      const geometryStates = {};
      for (const viewport of [
        { key: "320x667", width: 320, height: 667 },
        { key: "568x320", width: 568, height: 320 },
      ]) {
        await page.setViewportSize({
          width: viewport.width,
          height: viewport.height,
        });
        await page.waitForTimeout(100);
        const state = await readHeroState(page);
        assertErrorState(state, `guarded mobile ${viewport.key}`, {
          minTarget: 44,
          expectedGuarded: true,
          expectedInert: true,
        });
        geometryStates[viewport.key] = {
          overlayInset: state.overlayInset,
          overlayFits: state.overlayFits,
          retryWidth: state.retryWidth,
          retryHeight: state.retryHeight,
          overlayFontSize: state.overlayFontSize,
          frameViewport: state.viewport,
        };
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(100);
      const restoredError = await readHeroState(page);
      assertErrorState(restoredError, "guarded mobile 390x844 after resize", {
        minTarget: 44,
        expectedGuarded: true,
        expectedInert: true,
      });
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .run-retry")?.click();
      });
      const retrying = await readHeroState(page);
      assertLoadingStatus(retrying, "guarded mobile retry", 44);
      if (!retrying.iframeSrc?.includes("retry=1")) {
        fail(
          `showcase index: guarded mobile retry did not use retry=1: ${JSON.stringify(retrying)}`,
        );
      }
      if (!(await waitForRequests(page, routes.requests, 2))) {
        fail(
          `showcase index: guarded mobile retry did not request the hero again: ${routes.requests.length} request(s)`,
        );
      }
      const recovered = await waitForHeroState(
        page,
        state =>
          state.loaded &&
          state.interactive &&
          !state.overlayPresent &&
          state.busy === false &&
          state.iframeFocused,
      );
      if (
        recovered.loaded !== true ||
        recovered.interactive !== true ||
        recovered.overlayPresent ||
        recovered.busy !== false ||
        recovered.guarded !== true ||
        recovered.iframeInert !== false ||
        recovered.iframePointerEvents !== "auto" ||
        recovered.activateHidden !== true ||
        recovered.deactivateHidden !== false ||
        recovered.deactivateVisible !== true ||
        recovered.activateVisible ||
        !recovered.iframeFocused ||
        !recovered.iframeHasCanvas ||
        recovered.activateText !== "点按互动" ||
        !recovered.activateAriaLabel.startsWith("点按互动") ||
        !recovered.iframeSrc?.includes("retry=1") ||
        recovered.visibleErrorControls !== 0
      ) {
        fail(
          `showcase index: guarded mobile retry did not complete activation: ${JSON.stringify(recovered)}`,
        );
      }
      if (
        routes.requests.length < 2 ||
        new URL(routes.requests[0]).searchParams.has("retry") ||
        new URL(routes.requests[1]).searchParams.get("retry") !== "1"
      ) {
        fail(
          `showcase index: guarded mobile hero requests were wrong: ${JSON.stringify(routes.requests)}`,
        );
      }
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .hero-deactivate")?.click();
      });
      const restored = await readHeroState(page);
      if (
        restored.guarded !== true ||
        restored.iframeHasSrc ||
        restored.iframeSrc !== null ||
        restored.overlayPresent ||
        restored.retryPresent ||
        restored.loaded ||
        restored.interactive ||
        restored.busy !== false ||
        restored.iframeInert !== true ||
        restored.iframePointerEvents !== "none" ||
        restored.activateHidden !== false ||
        restored.deactivateHidden !== true ||
        restored.activateVisible !== true ||
        restored.deactivateVisible ||
        !restored.focusedActivate ||
        restored.activateText !== "点按互动" ||
        !restored.activateAriaLabel.startsWith("点按互动") ||
        restored.visibleErrorControls !== 0
      ) {
        fail(
          `showcase index: guarded mobile deactivation did not restore the guard: ${JSON.stringify(restored)}`,
        );
      }
      await page.evaluate(() => {
        document
          .querySelector(".hero-demo-frame iframe")
          ?.dispatchEvent(new Event("load"));
      });
      await page.waitForTimeout(50);
      const ignoredLoad = await readHeroState(page);
      if (
        ignoredLoad.loaded ||
        ignoredLoad.interactive ||
        ignoredLoad.overlayPresent ||
        ignoredLoad.busy !== false ||
        ignoredLoad.iframeHasSrc ||
        ignoredLoad.guarded !== true
      ) {
        fail(
          `showcase index: hero load event without src changed state: ${JSON.stringify(ignoredLoad)}`,
        );
      }
      assertNoPageErrors(pageErrors, "guarded mobile");
      summary.guardedMobile = {
        initial,
        loading,
        mobileError,
        geometry: geometryStates,
        restoredError,
        retrying,
        recovered,
        restored,
        ignoredLoad,
        requests: routes.requests,
      };
    } finally {
      await routes.cleanup();
      await page.close();
    }
  }

  {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const routes = await routeHero(page, 1);
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      await page.waitForSelector("h1");
      await page.clock.install();
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .hero-activate")?.click();
      });
      await page.clock.fastForward(13_000);
      const timedOut = await readHeroState(page);
      assertErrorState(timedOut, "mode-change mobile timeout", {
        minTarget: 44,
        expectedGuarded: true,
        expectedInert: true,
      });
      await page.setViewportSize({ width: 1280, height: 900 });
      if (!(await waitForRequests(page, routes.requests, 2))) {
        fail(
          `showcase index: resizing a timed-out hero to desktop did not request fresh content: ${routes.requests.length} request(s)`,
        );
      }
      const desktopLoaded = await waitForHeroState(
        page,
        state =>
          state.loaded &&
          !state.overlayPresent &&
          state.busy === false &&
          !state.guarded,
      );
      if (
        desktopLoaded.loaded !== true ||
        desktopLoaded.busy !== false ||
        desktopLoaded.guarded ||
        desktopLoaded.interactive ||
        desktopLoaded.overlayPresent ||
        desktopLoaded.retryPresent ||
        desktopLoaded.iframeInert !== false ||
        desktopLoaded.iframePointerEvents !== "auto" ||
        desktopLoaded.activateHidden !== true ||
        desktopLoaded.deactivateHidden !== true ||
        desktopLoaded.activateVisible ||
        desktopLoaded.deactivateVisible ||
        desktopLoaded.visibleGuardAndErrorControls !== 0 ||
        desktopLoaded.iframeSrc !== heroSrc ||
        !desktopLoaded.iframeHasCanvas ||
        desktopLoaded.activateCount !== 1 ||
        desktopLoaded.deactivateCount !== 1
      ) {
        fail(
          `showcase index: desktop mode change did not load the hero cleanly: ${JSON.stringify(desktopLoaded)}`,
        );
      }
      if (
        routes.requests.length < 2 ||
        new URL(routes.requests[0]).searchParams.has("retry") ||
        new URL(routes.requests[1]).searchParams.has("retry")
      ) {
        fail(
          `showcase index: desktop mode change should request the exact hero source: ${JSON.stringify(routes.requests)}`,
        );
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(100);
      const mobileReset = await readHeroState(page);
      if (
        mobileReset.guarded !== true ||
        mobileReset.iframeHasSrc ||
        mobileReset.iframeSrc !== null ||
        mobileReset.overlayPresent ||
        mobileReset.retryPresent ||
        mobileReset.loaded ||
        mobileReset.interactive ||
        mobileReset.busy !== false ||
        mobileReset.iframeInert !== true ||
        mobileReset.iframePointerEvents !== "none" ||
        mobileReset.activateHidden !== false ||
        mobileReset.deactivateHidden !== true ||
        mobileReset.activateVisible !== true ||
        mobileReset.deactivateVisible ||
        mobileReset.visibleGuardControls !== 1 ||
        mobileReset.visibleErrorControls !== 0 ||
        mobileReset.activateText !== "点按互动" ||
        mobileReset.activateCount !== 1 ||
        mobileReset.deactivateCount !== 1
      ) {
        fail(
          `showcase index: returning to guarded mode did not unload the hero: ${JSON.stringify(mobileReset)}`,
        );
      }
      assertNoPageErrors(pageErrors, "mode change");
      summary.modeChange = {
        timedOut,
        desktopLoaded,
        mobileReset,
        requests: routes.requests,
      };
    } finally {
      await routes.cleanup();
      await page.close();
    }
  }

  {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const routes = await routeHero(page, 1);
    try {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.clock.install();
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      if (!(await waitForRequests(page, routes.requests, 1))) {
        fail("showcase index: desktop initial load did not request the hero immediately");
      }
      const initial = await waitForHeroState(
        page,
        state => state.iframeHasSrc && state.busy === true,
      );
      assertLoadingStatus(initial, "desktop initial 1280x720", 24);
      if (
        initial.guarded ||
        initial.iframeInert !== false ||
        initial.overlayError ||
        initial.retryPresent ||
        initial.visibleErrorControls !== 0 ||
        initial.activateVisible ||
        initial.deactivateVisible ||
        initial.iframeSrc !== heroSrc ||
        new URL(routes.requests[0]).searchParams.has("retry")
      ) {
        fail(
          `showcase index: desktop initial hero load was wrong: ${JSON.stringify(initial)}`,
        );
      }
      await page.clock.fastForward(13_000);
      const desktopError = await readHeroState(page);
      assertErrorState(desktopError, "desktop timeout 1280x720", {
        minTarget: 24,
        expectedGuarded: false,
        expectedInert: false,
      });
      if (
        desktopError.activateVisible ||
        desktopError.deactivateVisible ||
        desktopError.activateHidden !== true ||
        desktopError.deactivateHidden !== true
      ) {
        fail(
          `showcase index: desktop timeout exposed guard controls: ${JSON.stringify(desktopError)}`,
        );
      }
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .run-retry")?.click();
      });
      const retrying = await readHeroState(page);
      assertLoadingStatus(retrying, "desktop retry", 24);
      if (!retrying.iframeSrc?.includes("retry=1")) {
        fail(
          `showcase index: desktop retry did not use retry=1: ${JSON.stringify(retrying)}`,
        );
      }
      if (!(await waitForRequests(page, routes.requests, 2))) {
        fail(
          `showcase index: desktop retry did not request the hero again: ${routes.requests.length} request(s)`,
        );
      }
      const recovered = await waitForHeroState(
        page,
        state =>
          state.loaded &&
          !state.overlayPresent &&
          state.busy === false &&
          state.iframeFocused,
      );
      if (
        recovered.loaded !== true ||
        recovered.busy !== false ||
        recovered.guarded ||
        recovered.interactive ||
        recovered.overlayPresent ||
        recovered.retryPresent ||
        recovered.iframeInert !== false ||
        recovered.iframePointerEvents !== "auto" ||
        recovered.activateHidden !== true ||
        recovered.deactivateHidden !== true ||
        recovered.activateVisible ||
        recovered.deactivateVisible ||
        recovered.visibleGuardAndErrorControls !== 0 ||
        !recovered.iframeFocused ||
        !recovered.iframeHasCanvas ||
        !recovered.iframeSrc?.includes("retry=1") ||
        recovered.visibleErrorControls !== 0
      ) {
        fail(
          `showcase index: desktop retry did not reload and focus the hero: ${JSON.stringify(recovered)}`,
        );
      }
      if (
        routes.requests.length < 2 ||
        new URL(routes.requests[0]).searchParams.has("retry") ||
        new URL(routes.requests[1]).searchParams.get("retry") !== "1"
      ) {
        fail(
          `showcase index: desktop hero requests were wrong: ${JSON.stringify(routes.requests)}`,
        );
      }
      assertNoPageErrors(pageErrors, "desktop timeout and retry");
      summary.desktop = {
        initial,
        desktopError,
        retrying,
        recovered,
        requests: routes.requests,
      };
    } finally {
      await routes.cleanup();
      await page.close();
    }
  }

  {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const routes = await routeHero(page, 1);
    try {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.clock.install();
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      if (!(await waitForRequests(page, routes.requests, 1))) {
        fail("showcase index: late-load desktop probe did not request the hero");
      }
      await page.clock.fastForward(13_000);
      const timedOut = await readHeroState(page);
      assertErrorState(timedOut, "late-load desktop timeout", {
        minTarget: 24,
        expectedGuarded: false,
        expectedInert: false,
      });
      const heldRoute = routes.heldRoutes.pop();
      if (!heldRoute) {
        fail("showcase index: late-load desktop probe has no held hero route");
      }
      await heldRoute.continue();
      const lateLoaded = await waitForHeroState(
        page,
        state =>
          state.loaded &&
          !state.overlayPresent &&
          state.busy === false &&
          state.iframeFocused,
      );
      if (
        lateLoaded.loaded !== true ||
        lateLoaded.overlayPresent ||
        lateLoaded.retryPresent ||
        lateLoaded.busy !== false ||
        lateLoaded.interactive ||
        lateLoaded.guarded ||
        lateLoaded.iframeInert !== false ||
        lateLoaded.iframePointerEvents !== "auto" ||
        lateLoaded.activateHidden !== true ||
        lateLoaded.deactivateHidden !== true ||
        lateLoaded.visibleGuardAndErrorControls !== 0 ||
        !lateLoaded.iframeFocused ||
        !lateLoaded.iframeHasCanvas ||
        lateLoaded.iframeSrc !== heroSrc
      ) {
        fail(
          `showcase index: a late hero load did not clear the timeout alert: ${JSON.stringify(lateLoaded)}`,
        );
      }
      assertNoPageErrors(pageErrors, "late-load desktop");
      summary.lateLoad = { timedOut, lateLoaded, requests: routes.requests };
    } finally {
      await routes.cleanup();
      await page.close();
    }
  }

  const browser = context.browser();
  if (browser) {
    const coarseContext = await browser.newContext({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
    });
    const page = await coarseContext.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    const routes = await routeHero(page, 1);
    try {
      await page.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      await page.waitForSelector("h1");
      await page.clock.install();
      await page.evaluate(() => {
        document.querySelector(".hero-demo-frame .hero-activate")?.click();
      });
      await page.clock.fastForward(13_000);
      const landscapeError = await readHeroState(page);
      assertErrorState(landscapeError, "guarded landscape 844x390", {
        minTarget: 44,
        expectedGuarded: true,
        expectedInert: true,
      });
      assertNoPageErrors(pageErrors, "guarded landscape");
      summary.guardedLandscape = {
        landscapeError,
        requests: routes.requests,
      };
    } finally {
      await routes.cleanup();
      await page.close();
      await coarseContext.close();
    }
  }

  return summary;
}

async function inspectResponsivePosters(
  browser,
  origin,
  deviceScaleFactor,
  viewport = { width: 390, height: 844 },
) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
  });
  const page = await context.newPage();
  const pageErrors = [];
  const imageRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("request", request => {
    if (request.resourceType() !== "image") {
      return;
    }
    const pathname = new URL(request.url()).pathname;
    if (pathname.includes("/images/")) {
      imageRequests.push(pathname.split("/").pop() ?? "");
    }
  });
  try {
    const response = await page.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase posters DPR ${deviceScaleFactor}: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForSelector(".run-poster");
    await page.waitForTimeout(150);
    const initial = await page.evaluate(() => {
      const images = [...document.querySelectorAll("img[data-poster-src]")];
      const sources = [
        ...document.querySelectorAll("source[data-poster-src]"),
      ];
      return {
        imagesWithSrc: images.filter(image => image.hasAttribute("src"))
          .length,
        sourcesWithSrcset: sources.filter(source =>
          source.hasAttribute("srcset"),
        ).length,
        sourcesWithSizes: sources.filter(source =>
          source.hasAttribute("sizes"),
        ).length,
      };
    });
    if (
      initial.imagesWithSrc !== 0 ||
      initial.sourcesWithSrcset !== 0 ||
      initial.sourcesWithSizes !== 0 ||
      imageRequests.length !== 0
    ) {
      fail(
        `showcase posters DPR ${deviceScaleFactor}: responsive sources loaded before scroll: ${JSON.stringify({ initial, imageRequests })}`,
      );
    }
    await page.evaluate(async () => {
      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
      const step = Math.max(240, Math.round(window.innerHeight * 0.75));
      const height = document.documentElement.scrollHeight;
      for (let y = 0; y < height; y += step) {
        window.scrollTo(0, y);
        await delay(60);
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".run-poster").length > 0 &&
        document.querySelectorAll(".run-poster[data-poster-loaded]").length ===
          document.querySelectorAll(".run-poster").length,
      null,
      { timeout: 10_000 },
    );
    await page.waitForTimeout(150);
    const selections = await page.evaluate(() =>
      [...document.querySelectorAll(".run-poster img[data-poster-src]")].map(
        image => {
          const poster = image.closest(".run-poster");
          const source = image
            .closest("picture")
            ?.querySelector('source[type="image/webp"][data-poster-src]');
          const rect = poster?.getBoundingClientRect();
          const intrinsicWidth = Number(image.getAttribute("width")) || 1280;
          const intrinsicHeight = Number(image.getAttribute("height")) || 720;
          const coverWidth = rect
            ? Math.max(
                rect.width,
                rect.height > 0
                  ? (rect.height * intrinsicWidth) / intrinsicHeight
                  : 0,
              )
            : intrinsicWidth;
          return {
            currentSrc: image.currentSrc,
            naturalWidth: image.naturalWidth,
            sizes: source?.getAttribute("sizes") ?? "",
            posterWidth: rect ? Math.round(rect.width) : 0,
            expectedSizes: `${Math.max(1, Math.ceil(coverWidth))}px`,
            baseSrc: source?.dataset.posterSrc ?? "",
          };
        },
      ),
    );
    if (selections.length !== 9) {
      fail(
        `showcase posters DPR ${deviceScaleFactor}: expected nine poster images, got ${selections.length}`,
      );
    }
    if (
      imageRequests.length !== selections.length ||
      imageRequests.some(name => !name.endsWith(".webp"))
    ) {
      fail(
        `showcase posters DPR ${deviceScaleFactor}: expected one WebP request per poster, got ${JSON.stringify(imageRequests)}`,
      );
    }
    const expected = selections.map(selection => {
      const cssWidth = Number.parseFloat(selection.expectedSizes);
      const requiredWidth = cssWidth * deviceScaleFactor;
      const expectedWidth =
        requiredWidth <= 640 ? 640 : requiredWidth <= 960 ? 960 : 1280;
      const basePath = selection.baseSrc.replace(/^\.\//, "");
      const expectedPath =
        expectedWidth === 1280
          ? basePath
          : basePath.replace(/\.webp$/, `-${expectedWidth}.webp`);
      return { expectedWidth, expectedPath, requiredWidth };
    });
    for (const [index, selection] of selections.entries()) {
      const target = expected[index];
      if (
        selection.sizes !== selection.expectedSizes ||
        selection.naturalWidth <= 0 ||
        !selection.currentSrc.endsWith(target.expectedPath)
      ) {
        fail(
          `showcase posters DPR ${deviceScaleFactor}: poster ${index} did not pick a sharp responsive candidate: ${JSON.stringify({
            selection,
            target,
          })}`,
        );
      }
    }
    if (pageErrors.length > 0) {
      fail(
        `showcase posters DPR ${deviceScaleFactor}: page error: ${pageErrors.join("; ")}`,
      );
    }
    return {
      viewport,
      deviceScaleFactor,
      posterCount: selections.length,
      requestedImages: imageRequests,
      selections: selections.map((selection, index) => ({
        filename: selection.currentSrc.split("/").pop() ?? "",
        naturalWidth: selection.naturalWidth,
        posterWidth: selection.posterWidth,
        sizes: selection.sizes,
        expectedWidth: expected[index].expectedWidth,
      })),
    };
  } finally {
    await context.close();
  }
}

async function main() {
  if (!existsSync(join(siteDir, "index.html"))) {
    fail("_site/index.html is missing; run node scripts/build-showcase.mjs first");
  }
  const { entries } = readManifestEntries();
  const { server, origin } = await startServer();
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch({
    args: ["--no-sandbox"],
    ...(executablePath ? { executablePath } : {}),
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  await context.route("https://s1.hdslb.com/**", route =>
    route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: `window.__toySafetyCalls = 0;
window.toy = {
  isSupport: async () => true,
  checkInputSafety: async () => {
    window.__toySafetyCalls += 1;
    return { passed: true, status: "ok" };
  },
};`,
    }),
  );
  await context.route("https://www.bilibilitoy.com/toy/mo-creative/**", route => {
    const url = new URL(route.request().url());
    const prefix = "/toy/mo-creative/";
    const relative = decodeURIComponent(
      url.pathname.startsWith(prefix)
        ? url.pathname.slice(prefix.length)
        : url.pathname.replace(/^\//, ""),
    );
    const file = resolve(siteDir, relative || "index.html");
    if (
      (file !== siteDir && !file.startsWith(`${siteDir}${sep}`)) ||
      !existsSync(file) ||
      statSync(file).isDirectory()
    ) {
      route.fulfill({ status: 404, body: "not found" });
      return;
    }
    route.fulfill({
      status: 200,
      contentType:
        mimeTypes[extname(file).toLowerCase()] ?? "application/octet-stream",
      body: readFileSync(file),
    });
  });
  const results = {};
  try {
    const homePage = await context.newPage();
    const homeErrors = [];
    homePage.on("pageerror", error => homeErrors.push(error.message));
    const homeResponse = await homePage.goto(`${origin}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!homeResponse || homeResponse.status() !== 200) {
      fail(`showcase index: expected HTTP 200, got ${homeResponse?.status() ?? "none"}`);
    }
    await homePage.waitForSelector("h1");
    const homeText = await homePage.locator("body").innerText();
    for (const phrase of [
      "Mo Creative",
      "Creative sketches",
      "创意示例",
      "Moon Runner",
      "Host Frame Player",
      "Video Player",
      "13 RUNNABLE EXAMPLES",
      "五个游戏",
    ]) {
      if (!homeText.toLowerCase().includes(phrase.toLowerCase())) {
        fail(`showcase index is missing expected text: ${phrase}`);
      }
    }
    await homePage.waitForTimeout(150);
    const homeStructure = await homePage.evaluate(() => {
      const hero = document.querySelector(".hero-demo iframe");
      const heroRect = hero?.getBoundingClientRect();
      const heroFrame = document.querySelector(".hero-demo-frame");
      const heroActivate = heroFrame?.querySelector(".hero-activate");
      const heroDeactivate = heroFrame?.querySelector(".hero-deactivate");
      const posters = [...document.querySelectorAll("[data-run-iframe]")];
      const posterImages = [
        ...document.querySelectorAll("img[data-poster-src]"),
      ];
      const posterSizes = [...document.querySelectorAll(".run-poster")].map(
        poster => {
          const rect = poster.getBoundingClientRect();
          return {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          };
        },
      );
      return {
        iframes: document.querySelectorAll("iframe").length,
        navLinks: document.querySelectorAll(".site-nav a").length,
        posterRuns: posters.length,
        posterImages: posterImages.length,
        posterImagesWithSrc: posterImages.filter(image =>
          image.hasAttribute("src"),
        ).length,
        posterWebpSources: posterImages.filter(image => {
          const source = image
            .closest("picture")
            ?.querySelector('source[type="image/webp"][data-poster-src]');
          return (
            Boolean(source?.dataset.posterSrcset) &&
            !source.hasAttribute("srcset") &&
            !source.hasAttribute("sizes")
          );
        }).length,
        posterSourceCandidates: posterImages.filter(image => {
          const source = image
            .closest("picture")
            ?.querySelector('source[type="image/webp"][data-poster-src]');
          const parts = (source?.dataset.posterSrcset ?? "")
            .split(",")
            .map(part => part.trim());
          return (
            parts.length === 3 &&
            parts.every(part => /\.webp (?:640|960|1280)w$/.test(part))
          );
        }).length,
        posterImagesLoaded: document.querySelectorAll(
          ".run-poster[data-poster-loaded]",
        ).length,
        posterSizes,
        posterFallbacks: posters.every(
          link =>
            link.tagName === "A" &&
            link.getAttribute("href") === link.dataset.runIframe,
        ),
        cardOverlaps: [...document.querySelectorAll(".sketch-card")]
          .map(card => {
            const stage = card.querySelector(".sketch-stage");
            const copy = card.querySelector(".sketch-copy");
            if (!stage || !copy) {
              return null;
            }
            const stageRect = stage.getBoundingClientRect();
            const copyRect = copy.getBoundingClientRect();
            const width =
              Math.min(stageRect.right, copyRect.right) -
              Math.max(stageRect.left, copyRect.left);
            const height =
              Math.min(stageRect.bottom, copyRect.bottom) -
              Math.max(stageRect.top, copyRect.top);
            return width > 1 && height > 1 ? Math.round(width * height) : 0;
          })
          .filter(area => area !== null),
        hero: hero
          ? {
              src: hero.getAttribute("src"),
              loading: hero.getAttribute("loading"),
              title: hero.getAttribute("title"),
              aboveFold:
                Boolean(heroRect) &&
                heroRect.top >= 0 &&
                heroRect.bottom <= window.innerHeight,
            }
          : null,
        heroGuard: {
          controlsPresent:
            heroActivate instanceof HTMLButtonElement &&
            heroDeactivate instanceof HTMLButtonElement,
          guarded: heroFrame?.classList.contains("is-touch-guarded") ?? true,
          interactive:
            heroFrame?.classList.contains("is-interactive") ?? true,
          activateVisible:
            heroActivate instanceof HTMLElement &&
            heroActivate.getBoundingClientRect().width > 0,
          closeHidden: heroDeactivate?.hidden ?? null,
          iframeInert: hero?.inert ?? null,
        },
        share: {
          ogImage:
            document
              .querySelector('meta[property="og:image"]')
              ?.getAttribute("content") ?? "",
          ogImageWidth:
            document
              .querySelector('meta[property="og:image:width"]')
              ?.getAttribute("content") ?? "",
          ogImageHeight:
            document
              .querySelector('meta[property="og:image:height"]')
              ?.getAttribute("content") ?? "",
          ogImageAlt:
            document
              .querySelector('meta[property="og:image:alt"]')
              ?.getAttribute("content") ?? "",
          twitterCard:
            document
              .querySelector('meta[name="twitter:card"]')
              ?.getAttribute("content") ?? "",
        },
      };
    });
    const homeReadability = await inspectHomeReadability(
      homePage,
      "showcase index desktop 1280x720",
    );
    if (homeStructure.iframes > 1) {
      fail(
        `showcase index: expected at most one iframe before activation, got ${homeStructure.iframes}`,
      );
    }
    if (
      !homeStructure.hero ||
      homeStructure.hero.src !== "./sketches/generative-orbit/index.html"
    ) {
      fail("showcase index: the initial iframe must be the Generative Orbit hero demo");
    }
    if (homeStructure.hero.loading !== "eager") {
      fail("showcase index: the hero demo iframe must use loading=eager");
    }
    if (!homeStructure.hero.title) {
      fail("showcase index: the hero demo iframe needs a descriptive title");
    }
    if (!homeStructure.hero.aboveFold) {
      fail("showcase index: the hero demo iframe must be visible above the fold");
    }
    if (
      !homeStructure.heroGuard.controlsPresent ||
      homeStructure.heroGuard.guarded ||
      homeStructure.heroGuard.interactive ||
      homeStructure.heroGuard.activateVisible ||
      homeStructure.heroGuard.closeHidden !== true ||
      homeStructure.heroGuard.iframeInert !== false
    ) {
      fail(
        `showcase index: the desktop hero must stay directly interactive without a touch guard: ${JSON.stringify(homeStructure.heroGuard)}`,
      );
    }
    if (homeStructure.navLinks > 5) {
      fail(
        `showcase index: expected at most 5 top-level nav links, got ${homeStructure.navLinks}`,
      );
    }
    if (homeStructure.posterRuns < 1) {
      fail("showcase index: expected at least one poster-run control");
    }
    if (!homeStructure.posterFallbacks) {
      fail("showcase index: poster controls must link to the full-screen route");
    }
    if (
      !homeStructure.share.ogImage.endsWith("/images/generative-orbit.png") ||
      homeStructure.share.ogImageWidth !== "1280" ||
      homeStructure.share.ogImageHeight !== "720" ||
      !homeStructure.share.ogImageAlt ||
      homeStructure.share.twitterCard !== "summary_large_image"
    ) {
      fail(
        `showcase index: share-image metadata is incomplete: ${JSON.stringify(homeStructure.share)}`,
      );
    }
    if (homeStructure.cardOverlaps.some(area => area > 0)) {
      fail(
        "showcase index: stage and copy must not overlap in any sketch card",
      );
    }
    if (homeStructure.posterImages !== homeStructure.posterRuns) {
      fail("showcase index: every poster control needs a deferred poster image");
    }
    if (
      homeStructure.posterSizes.some(
        size => size.width < 280 || size.height < 150,
      )
    ) {
      fail(
        `showcase index: every desktop poster stage must remain visible: ${JSON.stringify(homeStructure.posterSizes)}`,
      );
    }
    if (
      homeStructure.posterImagesWithSrc !== 0 ||
      homeStructure.posterWebpSources !== homeStructure.posterImages ||
      homeStructure.posterSourceCandidates !== homeStructure.posterImages ||
      homeStructure.posterImagesLoaded !== 0
    ) {
      fail(
        "showcase index: poster images must not load before the stage approaches the viewport",
      );
    }
    const modifierClicks = await homePage.evaluate(() => {
      const original = document.querySelector("a[data-run-iframe]");
      const stage = original.closest("[data-run-stage]");
      const results = {};
      for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
        const probe = document.createElement("a");
        probe.href = "#modifier-probe";
        probe.dataset.runIframe = original.dataset.runIframe;
        stage.append(probe);
        const event = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          button: 0,
          [key]: true,
        });
        results[key] = probe.dispatchEvent(event);
        probe.remove();
      }
      return results;
    });
    if (Object.values(modifierClicks).some(notPrevented => !notPrevented)) {
      fail("showcase index: modified poster clicks must not be intercepted");
    }
    const posterRun = homePage.locator("[data-run-iframe]").first();
    const posterHref = await posterRun.getAttribute("href");
    await posterRun.scrollIntoViewIfNeeded();
    await homePage.waitForFunction(
      () => {
        const image = document.querySelector(".run-poster img[data-poster-src]");
        const source = image
          ?.closest("picture")
          ?.querySelector('source[type="image/webp"][data-poster-src]');
        return (
          image?.hasAttribute("src") &&
          source?.hasAttribute("srcset") &&
          source?.hasAttribute("sizes") &&
          image.currentSrc.endsWith(".webp")
        );
      },
      null,
      { timeout: 5_000 },
    );
    const posterFormat = await homePage.evaluate(() => {
      const image = document.querySelector(".run-poster img[data-poster-src]");
      const poster = image?.closest(".run-poster");
      const source = image
        ?.closest("picture")
        ?.querySelector('source[type="image/webp"][data-poster-src]');
      const rect = poster?.getBoundingClientRect();
      const intrinsicWidth = Number(image?.getAttribute("width")) || 1280;
      const intrinsicHeight = Number(image?.getAttribute("height")) || 720;
      const coverWidth = rect
        ? Math.max(
            rect.width,
            rect.height > 0
              ? (rect.height * intrinsicWidth) / intrinsicHeight
              : 0,
          )
        : intrinsicWidth;
      return {
        currentSrc: image?.currentSrc ?? "",
        sourceSrcset: source?.getAttribute("srcset") ?? "",
        sizes: source?.getAttribute("sizes") ?? "",
        naturalWidth: image?.naturalWidth ?? 0,
        posterWidth: rect ? Math.round(rect.width) : 0,
        posterHeight: rect ? Math.round(rect.height) : 0,
        expectedSizes: `${Math.max(1, Math.ceil(coverWidth))}px`,
        baseSrc: source?.dataset.posterSrc ?? "",
      };
    });
    const candidateParts = posterFormat.sourceSrcset
      .split(",")
      .map(part => part.trim().split(/\s+/));
    const candidateDescriptors = candidateParts.map(part => part[1]);
    const candidateWidth = Number.parseFloat(posterFormat.expectedSizes);
    const expectedCandidateWidth =
      candidateWidth <= 640 ? 640 : candidateWidth <= 960 ? 960 : 1280;
    const basePath = posterFormat.baseSrc.replace(/^\.\//, "");
    const expectedCandidatePath =
      expectedCandidateWidth === 1280
        ? basePath
        : basePath.replace(
            /\.webp$/,
            `-${expectedCandidateWidth}.webp`,
          );
    const expectedSrcsetEntry =
      expectedCandidateWidth === 1280
        ? `${posterFormat.baseSrc} 1280w`
        : `${posterFormat.baseSrc.replace(
            /\.webp$/,
            `-${expectedCandidateWidth}.webp`,
          )} ${expectedCandidateWidth}w`;
    if (
      !posterFormat.currentSrc.endsWith(".webp") ||
      candidateParts.length !== 3 ||
      candidateDescriptors.join(",") !== "640w,960w,1280w" ||
      candidateParts.some(
        part => part.length !== 2 || !part[0].endsWith(".webp"),
      ) ||
      candidateParts[2][0] !== posterFormat.baseSrc ||
      !posterFormat.sourceSrcset.includes(expectedSrcsetEntry) ||
      posterFormat.sizes !== posterFormat.expectedSizes ||
      posterFormat.naturalWidth <= 0 ||
      !posterFormat.currentSrc.endsWith(expectedCandidatePath)
    ) {
      fail(
        `showcase index: poster did not select its responsive WebP candidate: ${JSON.stringify({
          ...posterFormat,
          candidateParts,
          expectedCandidateWidth,
          expectedCandidatePath,
        })}`,
      );
    }
    await homePage.evaluate(() => {
      window.__runLoadingEvidence = null;
      window.__runLoadingObserver = new MutationObserver(records => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof Element && node.classList.contains("run-loading")) {
              const stage = node.closest("[data-run-stage]");
              window.__runLoadingEvidence = {
                text: node.textContent?.trim() ?? "",
                role: node.getAttribute("role") ?? "",
                busy: stage?.getAttribute("aria-busy") ?? "",
              };
            }
          }
        }
      });
      window.__runLoadingObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });
    });
    await posterRun.click();
    await homePage.waitForFunction(
      () => document.querySelectorAll("[data-run-stage] iframe").length > 0,
      { timeout: 10_000 },
    );
    await homePage.waitForFunction(
      () => window.__runLoadingEvidence,
      null,
      { timeout: 5_000 },
    );
    const loadingEvidence = await homePage.evaluate(
      () => window.__runLoadingEvidence,
    );
    if (
      loadingEvidence.text !== "正在载入演示…" ||
      loadingEvidence.role !== "status" ||
      loadingEvidence.busy !== "true"
    ) {
      fail(
        `showcase index: loading state is missing its text, status role, or aria-busy stage: ${JSON.stringify(loadingEvidence)}`,
      );
    }
    await homePage.waitForFunction(
      () => !document.querySelector("[data-run-stage] .run-loading"),
      null,
      { timeout: 10_000 },
    );
    const clearedLoading = await homePage.evaluate(() => {
      const stage = document.querySelector("[data-run-stage]");
      return {
        overlay: Boolean(stage?.querySelector(".run-loading")),
        busy: stage?.hasAttribute("aria-busy") ?? null,
      };
    });
    if (clearedLoading.overlay || clearedLoading.busy) {
      fail(
        `showcase index: loaded demo kept its loading state: ${JSON.stringify(clearedLoading)}`,
      );
    }
    const runIframe = await homePage.evaluate(() => {
      const iframe = document.querySelector("[data-run-stage] iframe");
      return iframe
        ? {
            src: iframe.getAttribute("src"),
            title: iframe.getAttribute("title"),
            allow: iframe.getAttribute("allow"),
            referrerpolicy: iframe.getAttribute("referrerpolicy"),
            tabIndex: iframe.tabIndex,
            focused: document.activeElement === iframe,
          }
        : null;
    });
    if (!runIframe) {
      fail("showcase index: activating a poster control did not create an iframe");
    }
    if (posterHref && runIframe.src !== posterHref) {
      fail(
        `showcase index: poster control created ${runIframe.src}, expected ${posterHref}`,
      );
    }
    if (!runIframe.title || !runIframe.allow || !runIframe.referrerpolicy) {
      fail(
        "showcase index: activated iframe is missing title, allow, or referrerpolicy",
      );
    }
    if (runIframe.tabIndex !== 0 || !runIframe.focused) {
      fail(
        "showcase index: activated iframe must receive keyboard focus with tabIndex=0",
      );
    }
    const runClose = await homePage.evaluate(() => {
      const button = document.querySelector("[data-run-stage] .run-close");
      if (!(button instanceof HTMLButtonElement)) {
        return null;
      }
      const rect = button.getBoundingClientRect();
      return {
        text: button.textContent?.trim() ?? "",
        ariaLabel: button.getAttribute("aria-label") ?? "",
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });
    if (!runClose) {
      fail("showcase index: activated iframe is missing its close control");
    }
    if (runClose.text !== "关闭演示" || !runClose.ariaLabel) {
      fail(
        `showcase index: close control needs visible and accessible labels: ${JSON.stringify(runClose)}`,
      );
    }
    if (runClose.width < 36 || runClose.height < 36) {
      fail(
        `showcase index: close control target is too small: ${runClose.width}x${runClose.height}`,
      );
    }
    await homePage.locator("[data-run-stage] .run-close").click();
    await homePage.waitForFunction(
      () => {
        const stage = document.querySelector("[data-run-stage]");
        const link = stage?.querySelector("a[data-run-iframe]");
        return (
          !stage?.querySelector("iframe") &&
          link &&
          !link.hidden &&
          document.activeElement === link
        );
      },
      null,
      { timeout: 5_000 },
    );
    const restoredPoster = await homePage.evaluate(() => {
      const stage = document.querySelector("[data-run-stage]");
      const link = stage?.querySelector("a[data-run-iframe]");
      return {
        iframes: stage?.querySelectorAll("iframe").length ?? -1,
        closeControls: stage?.querySelectorAll(".run-close").length ?? -1,
        loadingOverlays: stage?.querySelectorAll(".run-loading").length ?? -1,
        stageBusy: stage?.hasAttribute("aria-busy") ?? null,
        linkHidden: link?.hidden ?? null,
        linkFocused: document.activeElement === link,
      };
    });
    if (
      restoredPoster.iframes !== 0 ||
      restoredPoster.closeControls !== 0 ||
      restoredPoster.loadingOverlays !== 0 ||
      restoredPoster.stageBusy !== false ||
      restoredPoster.linkHidden !== false ||
      !restoredPoster.linkFocused
    ) {
      fail(
        `showcase index: close control did not restore the poster control: ${JSON.stringify(restoredPoster)}`,
      );
    }
    const secondPoster = homePage.locator("a[data-run-iframe]").nth(1);
    const secondHref = await secondPoster.getAttribute("href");
    await secondPoster.scrollIntoViewIfNeeded();
    await secondPoster.click();
    await homePage.waitForFunction(
      href => {
        const frames = [
          ...document.querySelectorAll("[data-run-stage] iframe"),
        ];
        return frames.length === 1 && frames[0].getAttribute("src") === href;
      },
      secondHref,
      { timeout: 10_000 },
    );
    await posterRun.scrollIntoViewIfNeeded();
    await posterRun.click();
    await homePage.waitForFunction(
      href => {
        const frames = [
          ...document.querySelectorAll("[data-run-stage] iframe"),
        ];
        return frames.length === 1 && frames[0].getAttribute("src") === href;
      },
      posterHref,
      { timeout: 10_000 },
    );
    const singleRun = await homePage.evaluate(() => {
      const stages = [...document.querySelectorAll("[data-run-stage]")];
      const frames = stages.map(stage => stage.querySelectorAll("iframe").length);
      const closes = stages.map(stage => stage.querySelectorAll(".run-close").length);
      const links = [...document.querySelectorAll("a[data-run-iframe]")];
      return {
        frames,
        closes,
        activeStages: frames.filter(count => count === 1).length,
        linkCount: links.length,
        visibleLinks: links.filter(link => !link.hidden).length,
      };
    });
    if (
      singleRun.activeStages !== 1 ||
      singleRun.frames.reduce((sum, count) => sum + count, 0) !== 1 ||
      singleRun.closes.reduce((sum, count) => sum + count, 0) !== 1 ||
      singleRun.visibleLinks !== singleRun.linkCount - 1
    ) {
      fail(
        `showcase index: activating another demo did not dismiss the previous one: ${JSON.stringify(singleRun)}`,
      );
    }
    await homePage.locator("[data-run-stage] .run-close").click();
    await homePage.waitForFunction(
      () => !document.querySelector("[data-run-stage] iframe"),
      null,
      { timeout: 5_000 },
    );
    await homePage.evaluate(() => window.__runLoadingObserver?.disconnect());
    if (homeErrors.length > 0) {
      fail(`showcase index: uncaught page error: ${homeErrors.join("; ")}`);
    }
    results.home = {
      status: 200,
      title: await homePage.title(),
      iframes: homeStructure.iframes,
      navLinks: homeStructure.navLinks,
      posterRuns: homeStructure.posterRuns,
      posterImages: homeStructure.posterImages,
      posterImagesWithSrc: homeStructure.posterImagesWithSrc,
      posterImagesLoaded: homeStructure.posterImagesLoaded,
      hero: homeStructure.hero,
      heroGuard: homeStructure.heroGuard,
      runIframe,
      runClose,
      loading: loadingEvidence,
      clearedLoading,
      restoredPoster,
      singleRun,
      readability: homeReadability,
      errors: homeErrors,
    };
    results.home.responsive = await inspectResponsiveHome(context, origin);
    results.home.copyIntegrity = await inspectHomeCopyIntegrity(context, origin);
    if (withScreenshots) {
      mkdirSync(screenshotsDir, { recursive: true });
      results.home.screenshot = await captureShowcaseScreenshot(
        context,
        origin,
      );
    }
    await homePage.close();
    results.home.loadRecovery = await inspectDemoLoadRecovery(context, origin);
    results.home.heroRecovery = await inspectHeroLoadRecovery(context, origin);
    results.home.landscape = await inspectLandscapeHome(browser, origin);

    const mobilePage = await context.newPage();
    const mobileErrors = [];
    mobilePage.on("pageerror", error => mobileErrors.push(error.message));
    try {
      await mobilePage.setViewportSize({ width: 390, height: 844 });
      await mobilePage.goto(`${origin}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      await mobilePage.waitForSelector("h1");
      await mobilePage.waitForTimeout(150);
      const mobileHero = await mobilePage.evaluate(() => {
        const h1 = document.querySelector(".hero h1").getBoundingClientRect();
        const demo = document.querySelector(".hero-demo").getBoundingClientRect();
        const frame = document
          .querySelector(".hero-demo iframe")
          .getBoundingClientRect();
        const nav = document.querySelector(".site-nav");
        const headerPosition = getComputedStyle(
          document.querySelector(".site-header"),
        ).position;
        const navLinkWidth = href =>
          [...nav.querySelectorAll("a")]
            .find(link => link.getAttribute("href") === href)
            ?.getBoundingClientRect().width ?? 0;
        const navLinks = [...nav.querySelectorAll("a")].map(link => {
          const rect = link.getBoundingClientRect();
          return {
            href: link.getAttribute("href"),
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height,
          };
        });
        const heightOf = selector =>
          Math.round(
            (document.querySelector(selector)?.getBoundingClientRect().height ??
              0) * 10,
          ) / 10;
        const heroGuard = (() => {
          const frame = document.querySelector(".hero-demo-frame");
          const iframe = frame?.querySelector("iframe");
          const overlay = frame?.querySelector(".hero-activate");
          const close = frame?.querySelector(".hero-deactivate");
          const iframeRect = iframe?.getBoundingClientRect();
          const hit = iframeRect
            ? document.elementFromPoint(
                iframeRect.left + iframeRect.width / 2,
                iframeRect.top + iframeRect.height / 2,
              )
            : null;
          return {
            controlsPresent:
              overlay instanceof HTMLButtonElement &&
              close instanceof HTMLButtonElement,
            guarded: frame?.classList.contains("is-touch-guarded") ?? false,
            overlayVisible:
              overlay instanceof HTMLElement &&
              overlay.getBoundingClientRect().width > 0,
            closeHidden: close?.hidden ?? null,
            iframePointerEvents: iframe
              ? getComputedStyle(iframe).pointerEvents
              : null,
            iframeInert: iframe?.inert ?? null,
            iframeSrc: iframe?.getAttribute("src") ?? null,
            activateText: overlay?.innerText.trim() ?? "",
            activateAriaLabel: overlay?.getAttribute("aria-label") ?? "",
            centerHitsOverlay: hit === overlay || overlay?.contains(hit),
          };
        })();
        return {
          viewport: { width: innerWidth, height: innerHeight },
          h1Top: Math.round(h1.top),
          demoTop: Math.round(demo.top),
          frameTop: Math.round(frame.top),
          frameBottom: Math.round(frame.bottom),
          visibleFramePx: Math.round(
            Math.max(0, Math.min(innerHeight, frame.bottom) - Math.max(0, frame.top)),
          ),
          h1BeforeDemo: h1.top < demo.top,
          headerSticky: headerPosition === "sticky",
          navScrollable: nav.scrollWidth > nav.clientWidth,
          navLinkCount: navLinks.length,
          allNavLinksVisible: navLinks.every(
            link =>
              link.width > 0 &&
              link.left >= -0.5 &&
              link.right <= window.innerWidth + 0.5,
          ),
          targets: {
            brand: heightOf(".site-header .brand"),
            nav: Math.min(...navLinks.map(link => link.height)),
            heroSecondary: heightOf(".hero-secondary"),
            frameFullscreen: heightOf(".frame-fullscreen"),
            frameNote: heightOf(".frame-note a"),
            textLink: Math.round(
              Math.min(
                ...[...document.querySelectorAll(".text-link")].map(
                  link => link.getBoundingClientRect().height,
                ),
              ) * 10,
            ) / 10,
          },
          heroGuard,
          playLinkVisible: navLinkWidth("#play") > 0,
          gamesLinkVisible: navLinkWidth("#games") > 0,
          posterImagesWithSrc: document.querySelectorAll(
            "img[data-poster-src][src]",
          ).length,
          posterSourcesWithSrcset: document.querySelectorAll(
            "source[data-poster-src][srcset]",
          ).length,
          posterImagesLoaded: document.querySelectorAll(
            ".run-poster[data-poster-loaded]",
          ).length,
          posterSizes: [...document.querySelectorAll(".run-poster")].map(
            poster => {
              const rect = poster.getBoundingClientRect();
              return {
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              };
            },
          ),
        };
      });
      mobileHero.readability = await inspectHomeReadability(
        mobilePage,
        "showcase index mobile 390x844",
      );
      if (!mobileHero.h1BeforeDemo) {
        fail("showcase index: mobile hero h1 must come before the demo");
      }
      if (mobileHero.headerSticky) {
        fail(
          "showcase index: the wrapped mobile header must scroll away instead of covering content",
        );
      }
      if (mobileHero.visibleFramePx < 180) {
        fail(
          `showcase index: mobile hero demo needs at least 180px above the fold, got ${mobileHero.visibleFramePx}px`,
        );
      }
      if (!mobileHero.playLinkVisible || !mobileHero.gamesLinkVisible) {
        fail("showcase index: mobile nav must keep #play and #games visible");
      }
      if (mobileHero.navScrollable) {
        fail("showcase index: mobile nav must wrap instead of scrolling horizontally");
      }
      if (mobileHero.navLinkCount !== 5 || !mobileHero.allNavLinksVisible) {
        fail(
          `showcase index: all five mobile nav links must stay inside the viewport: ${JSON.stringify(mobileHero)}`,
        );
      }
      if (Object.values(mobileHero.targets).some(height => height < 44)) {
        fail(
          `showcase index: mobile touch targets must be at least 44px high: ${JSON.stringify(mobileHero.targets)}`,
        );
      }
      if (
        mobileHero.posterSizes.some(
          size => size.width < 280 || size.height < 150,
        )
      ) {
        fail(
          `showcase index: every mobile poster stage must remain visible: ${JSON.stringify(mobileHero.posterSizes)}`,
        );
      }
      if (
        !mobileHero.heroGuard.controlsPresent ||
        !mobileHero.heroGuard.guarded ||
        !mobileHero.heroGuard.overlayVisible ||
        mobileHero.heroGuard.closeHidden !== true ||
        mobileHero.heroGuard.iframePointerEvents !== "none" ||
        mobileHero.heroGuard.iframeInert !== true ||
        mobileHero.heroGuard.iframeSrc !== null ||
        mobileHero.heroGuard.activateText !== "点按互动" ||
        !mobileHero.heroGuard.activateAriaLabel.startsWith("点按互动") ||
        !mobileHero.heroGuard.centerHitsOverlay
      ) {
        fail(
          `showcase index: mobile hero must start behind a scroll-safe activation guard: ${JSON.stringify(mobileHero.heroGuard)}`,
        );
      }
      const mobileCdp = await context.newCDPSession(mobilePage);
      const swipePoint = async () =>
        mobilePage.evaluate(() => {
          const frame = document.querySelector(".hero-demo-frame");
          const rect = frame?.getBoundingClientRect();
          return rect
            ? {
                x: rect.left + rect.width / 2,
                y: Math.min(rect.bottom, window.innerHeight) - 28,
              }
            : null;
        });
      const resetScroll = async () => {
        await mobilePage.evaluate(() => {
          document.documentElement.style.scrollBehavior = "auto";
          window.scrollTo(0, 0);
        });
        await mobilePage.waitForTimeout(50);
      };
      let point = await swipePoint();
      if (!point) {
        fail("showcase index: mobile hero frame is missing for the touch test");
      }
      await resetScroll();
      await touchSwipe(mobileCdp, point);
      const scrollBeforeInteraction = await mobilePage.evaluate(() =>
        Math.round(window.scrollY),
      );
      if (scrollBeforeInteraction < 200) {
        fail(
          `showcase index: swiping over the guarded mobile hero must scroll the page, got ${scrollBeforeInteraction}px`,
        );
      }
      await resetScroll();
      await mobilePage.locator(".hero-activate").click();
      await mobilePage.waitForFunction(
        () => {
          const frame = document.querySelector(".hero-demo-frame");
          return (
            frame?.classList.contains("is-hero-loaded") === true &&
            frame.classList.contains("is-interactive") === true
          );
        },
        null,
        { timeout: 20_000 },
      );
      const heroActive = await mobilePage.evaluate(() => {
        const frame = document.querySelector(".hero-demo-frame");
        const iframe = frame?.querySelector("iframe");
        const close = frame?.querySelector(".hero-deactivate");
        return {
          interactive: frame?.classList.contains("is-interactive") ?? false,
          iframePointerEvents: iframe
            ? getComputedStyle(iframe).pointerEvents
            : null,
          closeVisible: close ? !close.hidden : false,
          iframeFocused: document.activeElement === iframe,
          iframeInert: iframe?.inert ?? null,
          iframeSrc: iframe?.getAttribute("src") ?? null,
          placeholderLoaded:
            frame?.classList.contains("is-hero-loaded") ?? false,
          ariaBusy: frame?.getAttribute("aria-busy") ?? null,
        };
      });
      if (
        !heroActive.interactive ||
        heroActive.iframePointerEvents !== "auto" ||
        !heroActive.closeVisible ||
        !heroActive.iframeFocused ||
        heroActive.iframeInert !== false ||
        heroActive.iframeSrc !== "./sketches/generative-orbit/index.html" ||
        !heroActive.placeholderLoaded ||
        heroActive.ariaBusy !== null
      ) {
        fail(
          `showcase index: mobile hero activation did not enable interaction: ${JSON.stringify(heroActive)}`,
        );
      }
      point = await swipePoint();
      await touchSwipe(mobileCdp, point);
      const scrollWhileInteractive = await mobilePage.evaluate(() =>
        Math.round(window.scrollY),
      );
      if (scrollWhileInteractive > 20) {
        fail(
          `showcase index: the activated mobile hero must keep intentional touch capture, got ${scrollWhileInteractive}px page scroll`,
        );
      }
      await mobilePage.locator(".hero-deactivate").click();
      const heroRestored = await mobilePage.evaluate(() => {
        const frame = document.querySelector(".hero-demo-frame");
        const iframe = frame?.querySelector("iframe");
        const overlay = frame?.querySelector(".hero-activate");
        return {
          interactive: frame?.classList.contains("is-interactive") ?? true,
          iframePointerEvents: iframe
            ? getComputedStyle(iframe).pointerEvents
            : null,
          overlayVisible:
            overlay instanceof HTMLElement &&
            overlay.getBoundingClientRect().width > 0,
          overlayFocused: document.activeElement === overlay,
          iframeInert: iframe?.inert ?? null,
          iframeSrc: iframe?.getAttribute("src") ?? null,
          overlayAriaLabel: overlay?.getAttribute("aria-label") ?? "",
          placeholderLoaded:
            frame?.classList.contains("is-hero-loaded") ?? true,
        };
      });
      if (
        heroRestored.interactive ||
        heroRestored.iframePointerEvents !== "none" ||
        !heroRestored.overlayVisible ||
        !heroRestored.overlayFocused ||
        heroRestored.iframeInert !== true ||
        heroRestored.iframeSrc !== null ||
        !heroRestored.overlayAriaLabel.startsWith("点按互动") ||
        heroRestored.placeholderLoaded
      ) {
        fail(
          `showcase index: mobile hero did not restore the activation guard: ${JSON.stringify(heroRestored)}`,
        );
      }
      await resetScroll();
      point = await swipePoint();
      await touchSwipe(mobileCdp, point);
      const scrollAfterInteraction = await mobilePage.evaluate(() =>
        Math.round(window.scrollY),
      );
      if (scrollAfterInteraction < 200) {
        fail(
          `showcase index: swiping must scroll again after closing the mobile hero, got ${scrollAfterInteraction}px`,
        );
      }
      mobileHero.touchScroll = {
        beforeInteraction: scrollBeforeInteraction,
        whileInteractive: scrollWhileInteractive,
        afterInteraction: scrollAfterInteraction,
      };
      await resetScroll();
      if (
        mobileHero.posterImagesWithSrc !== 0 ||
        mobileHero.posterSourcesWithSrcset !== 0 ||
        mobileHero.posterImagesLoaded !== 0
      ) {
        fail("showcase index: mobile posters must not load before scroll");
      }
      await mobilePage.setViewportSize({ width: 1280, height: 900 });
      await mobilePage.waitForTimeout(100);
      const desktopResizeGuard = await mobilePage.evaluate(() => {
        const frame = document.querySelector(".hero-demo-frame");
        const iframe = frame?.querySelector("iframe");
        const activate = frame?.querySelector(".hero-activate");
        const close = frame?.querySelector(".hero-deactivate");
        return {
          controls: frame?.querySelectorAll(".hero-activate").length ?? -1,
          guarded: frame?.classList.contains("is-touch-guarded") ?? true,
          interactive: frame?.classList.contains("is-interactive") ?? true,
          activateHidden: activate?.hidden ?? null,
          closeHidden: close?.hidden ?? null,
          activateVisible:
            activate instanceof HTMLElement &&
            activate.getBoundingClientRect().width > 0,
          iframePointerEvents: iframe
            ? getComputedStyle(iframe).pointerEvents
            : null,
          iframeInert: iframe?.inert ?? null,
        };
      });
      if (
        desktopResizeGuard.controls !== 1 ||
        desktopResizeGuard.guarded ||
        desktopResizeGuard.interactive ||
        desktopResizeGuard.activateHidden !== true ||
        desktopResizeGuard.closeHidden !== true ||
        desktopResizeGuard.activateVisible ||
        desktopResizeGuard.iframePointerEvents !== "auto" ||
        desktopResizeGuard.iframeInert !== false
      ) {
        fail(
          `showcase index: resizing the guarded hero to desktop must restore direct interaction: ${JSON.stringify(desktopResizeGuard)}`,
        );
      }
      await mobilePage.setViewportSize({ width: 390, height: 844 });
      await mobilePage.waitForTimeout(100);
      const mobileResizeGuard = await mobilePage.evaluate(() => {
        const frame = document.querySelector(".hero-demo-frame");
        const iframe = frame?.querySelector("iframe");
        const activate = frame?.querySelector(".hero-activate");
        const close = frame?.querySelector(".hero-deactivate");
        const iframeRect = iframe?.getBoundingClientRect();
        const hit = iframeRect
          ? document.elementFromPoint(
              iframeRect.left + iframeRect.width / 2,
              iframeRect.top + iframeRect.height / 2,
            )
          : null;
        return {
          controls: frame?.querySelectorAll(".hero-activate").length ?? -1,
          guarded: frame?.classList.contains("is-touch-guarded") ?? false,
          interactive: frame?.classList.contains("is-interactive") ?? true,
          activateHidden: activate?.hidden ?? true,
          closeHidden: close?.hidden ?? false,
          overlayVisible:
            activate instanceof HTMLElement &&
            activate.getBoundingClientRect().width > 0,
          centerHitsOverlay: hit === activate || activate?.contains(hit),
          iframePointerEvents: iframe
            ? getComputedStyle(iframe).pointerEvents
            : null,
          iframeInert: iframe?.inert ?? null,
          iframeSrc: iframe?.getAttribute("src") ?? null,
          iframeHasSrc: iframe?.hasAttribute("src") ?? null,
          heroLoaded: frame?.classList.contains("is-hero-loaded") ?? false,
          ariaBusy: frame?.getAttribute("aria-busy"),
        };
      });
      if (
        mobileResizeGuard.controls !== 1 ||
        !mobileResizeGuard.guarded ||
        mobileResizeGuard.interactive ||
        mobileResizeGuard.activateHidden !== false ||
        mobileResizeGuard.closeHidden !== true ||
        !mobileResizeGuard.overlayVisible ||
        !mobileResizeGuard.centerHitsOverlay ||
        mobileResizeGuard.iframePointerEvents !== "none" ||
        mobileResizeGuard.iframeInert !== true ||
        mobileResizeGuard.iframeSrc !== null ||
        mobileResizeGuard.iframeHasSrc !== false ||
        mobileResizeGuard.heroLoaded !== false ||
        mobileResizeGuard.ariaBusy !== null
      ) {
        fail(
          `showcase index: resizing the hero back to mobile must restore the touch guard and unload the iframe: ${JSON.stringify(mobileResizeGuard)}`,
        );
      }
      await resetScroll();
      point = await swipePoint();
      await touchSwipe(mobileCdp, point);
      const scrollAfterResize = await mobilePage.evaluate(() =>
        Math.round(window.scrollY),
      );
      if (scrollAfterResize < 200) {
        fail(
          `showcase index: swiping must scroll after the guard returns on resize, got ${scrollAfterResize}px`,
        );
      }
      mobileHero.touchScroll.afterResize = scrollAfterResize;
      mobileHero.resizeGuard = {
        desktop: desktopResizeGuard,
        mobile: mobileResizeGuard,
      };
      await resetScroll();
      await mobilePage.setViewportSize({ width: 320, height: 667 });
      await mobilePage.waitForTimeout(100);
      const compactHero = await mobilePage.evaluate(() => {
        const navLinks = [...document.querySelectorAll(".site-nav a")];
        const navRows = new Set(
          navLinks.map(link =>
            Math.round(link.getBoundingClientRect().top),
          ),
        ).size;
        const frameEl = document.querySelector(".hero-demo-frame");
        const iframe = frameEl?.querySelector("iframe");
        const frame = iframe?.getBoundingClientRect();
        return {
          viewport: { width: innerWidth, height: innerHeight },
          navRows,
          navLinkCount: navLinks.length,
          navTargetMinHeight: Math.min(
            ...navLinks.map(link => link.getBoundingClientRect().height),
          ),
          allNavLinksVisible: navLinks.every(link => {
            const rect = link.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.left >= -0.5 &&
              rect.right <= innerWidth + 0.5
            );
          }),
          frameVisiblePx: frame
            ? Math.round(
                Math.max(
                  0,
                  Math.min(innerHeight, frame.bottom) - Math.max(0, frame.top),
                ),
              )
            : 0,
          frameHeightPx: frame ? Math.round(frame.height) : 0,
          posterSizes: [...document.querySelectorAll(".run-poster")].map(
            poster => {
              const rect = poster.getBoundingClientRect();
              return {
                width: Math.round(rect.width),
                height: Math.round(rect.height),
              };
            },
          ),
          scrollWidth: document.documentElement.scrollWidth,
          guarded: frameEl?.classList.contains("is-touch-guarded") ?? false,
          iframeInert: iframe?.inert ?? null,
        };
      });
      compactHero.readability = await inspectHomeReadability(
        mobilePage,
        "showcase index compact 320x667",
      );
      if (
        compactHero.navLinkCount !== 5 ||
        compactHero.navRows > 2 ||
        compactHero.navTargetMinHeight < 44 ||
        !compactHero.allNavLinksVisible ||
        compactHero.scrollWidth > compactHero.viewport.width + 1 ||
        compactHero.frameVisiblePx < 64 ||
        compactHero.posterSizes.some(
          size => size.width < 260 || size.height < 140,
        ) ||
        !compactHero.guarded ||
        compactHero.iframeInert !== true
      ) {
        fail(
          `showcase index: 320x667 home must keep two nav rows and expose the guarded hero above the fold: ${JSON.stringify(compactHero)}`,
        );
      }
      mobileHero.compact = compactHero;
      if (mobileErrors.length > 0) {
        fail(`showcase index: mobile page error: ${mobileErrors.join("; ")}`);
      }
      results.home.mobile = mobileHero;
    } finally {
      await mobilePage.close();
    }
    results.home.posterResponsive = {
      desktop: await inspectResponsivePosters(browser, origin, 1, {
        width: 1280,
        height: 720,
      }),
      dpr2: await inspectResponsivePosters(browser, origin, 2),
      dpr3: await inspectResponsivePosters(browser, origin, 3),
    };

    for (const entry of entries) {
      const page = await context.newPage();
      try {
        console.log(`Smoke: ${entry.title}`);
        const pageUrl =
          entry.id === "typography-playground"
            ? `${origin}/${entry.path}?toy-host=1`
            : `${origin}/${entry.path}`;
        const metrics = await inspectPage(
          page,
          pageUrl,
          entry.title,
          entry.stateKey,
          {
            logicalWidth: entry.logicalWidth,
            logicalHeight: entry.logicalHeight,
          },
        );
        const frameUi =
          entry.id === "frame-player" ? await inspectFramePlayer(page, entry.title) : undefined;
        const exportTools =
          entry.id === "frame-player"
            ? await inspectExportTools(page, entry.title)
            : undefined;
        const runtimeHostInputs =
          entry.id === "frame-player"
            ? await inspectRuntimeHostInputs(page, entry.title)
            : undefined;
        const canvasHostBoundary =
          entry.id === "frame-player"
            ? await inspectCanvasHostBoundary(page, entry.title)
            : undefined;
        const frameExportLifecycle =
          entry.id === "frame-player"
            ? await inspectFrameExportLifecycle(context, origin, entry)
            : undefined;
        const frameVisibilityLifecycle =
          entry.id === "frame-player"
            ? await inspectFrameVisibilityLifecycle(context, origin, entry)
            : undefined;
        const frameHostFrameOnDemand =
          entry.id === "frame-player"
            ? await inspectFrameHostFrameOnDemand(context, origin, entry)
            : undefined;
        const videoUi =
          entry.id === "video-player" ? await inspectVideoPlayer(page, entry.title) : undefined;
        const videoReducedMotion =
          entry.id === "video-player"
            ? await inspectVideoReducedMotion(context, origin, entry)
            : undefined;
        const videoHostFrameOnDemand =
          entry.id === "video-player"
            ? await inspectVideoHostFrameOnDemand(context, origin, entry)
            : undefined;
        const sharedMotionRecovery =
          entry.id !== "video-player"
            ? await inspectSharedMotionRecovery(context, origin, entry)
            : undefined;
        const imageUi =
          entry.id === "image-playground"
            ? await inspectImagePlayground(page, entry.title)
            : undefined;
        const imageHostAbi =
          entry.id === "image-playground"
            ? await inspectImageHostAbi(page, entry.title)
            : undefined;
        const assetLoader =
          entry.id === "image-playground"
            ? await inspectAssetLoader(page, entry.title)
            : undefined;
        const imageChunkUpload =
          entry.id === "image-playground"
            ? await inspectToyChunkUploadOnFreshPage(context, origin, entry)
            : undefined;
        const imageWordViewUpload =
          entry.id === "image-playground"
            ? await inspectImageWordViewUpload(context, origin, entry)
            : undefined;
        const imageIdleRedraw =
          entry.id === "image-playground"
            ? await inspectImageIdleRedraw(context, origin, entry)
            : undefined;
        const typographyUi =
          entry.id === "typography-playground"
            ? await inspectTypographyPlayground(page, entry.title)
            : undefined;
        const p5Ui =
          entry.id === "p5-playground"
            ? await inspectP5Playground(page, entry.title)
            : undefined;
        const audioUi =
          entry.id === "audio-reactive-visualizer"
            ? await inspectAudioVisualizer(page, entry.title)
            : undefined;
        const lifecycle = await inspectRuntimeLifecycle(page, entry.title);
        results[entry.id] = {
          status: 200,
          creative: entry.creative,
          ...metrics,
          lifecycle,
          ...(frameUi ? { framePlayer: frameUi } : {}),
          ...(exportTools ? { exportTools } : {}),
          ...(runtimeHostInputs ? { runtimeHostInputs } : {}),
          ...(canvasHostBoundary ? { canvasHostBoundary } : {}),
          ...(frameExportLifecycle ? { frameExportLifecycle } : {}),
          ...(frameVisibilityLifecycle ? { frameVisibilityLifecycle } : {}),
          ...(frameHostFrameOnDemand ? { hostFrameOnDemand: frameHostFrameOnDemand } : {}),
          ...(videoUi ? { videoPlayer: videoUi } : {}),
          ...(videoReducedMotion ? { videoReducedMotion } : {}),
          ...(videoHostFrameOnDemand ? { hostFrameOnDemand: videoHostFrameOnDemand } : {}),
          ...(sharedMotionRecovery ? { sharedMotionRecovery } : {}),
          ...(imageUi ? { imagePlayground: imageUi } : {}),
          ...(imageHostAbi ? { imageHostAbi } : {}),
          ...(assetLoader ? { assetLoader } : {}),
          ...(imageChunkUpload ? { chunkUpload: imageChunkUpload } : {}),
          ...(imageWordViewUpload
            ? { imageWordViewUpload }
            : {}),
          ...(imageIdleRedraw ? { idleRedraw: imageIdleRedraw } : {}),
          ...(typographyUi ? { typographyPlayground: typographyUi } : {}),
          ...(p5Ui ? { p5Playground: p5Ui } : {}),
          ...(audioUi ? { audioReactiveVisualizer: audioUi } : {}),
        };
        if (withScreenshots) {
          mkdirSync(screenshotsDir, { recursive: true });
          await page.screenshot({
            path: join(screenshotsDir, `${entry.id}.png`),
          });
        }
        results[entry.id].entryChrome = await inspectEntryChrome(
          page,
          entry.title,
          {
            expectPanel: entryPanelIds.has(entry.id),
            expectHint: entryHintIds.has(entry.id),
            isGame: entry.category === "games",
            expectedTitle: entry.title,
            expectedFooterToken: entry.title,
          },
        );
        if (gameHintEntryIds.has(entry.id)) {
          results[entry.id].mobileHint = await inspectMobileGameHint(
            page,
            entry.title,
          );
        }
        results[entry.id].mobileCompact = await inspectCompactEntry(
          page,
          entry.title,
          gameHintEntryIds.has(entry.id),
        );
        if (hintCopyIntegritySpecs[entry.id]) {
          results[entry.id].copyIntegrity = await inspectHintCopyIntegrity(
            context,
            origin,
            entry,
          );
        }
        if (entry.id === "p5-playground") {
          results[entry.id].p5CopyIntegrity = await inspectP5CopyIntegrity(
            context,
            origin,
            entry,
          );
        }
        if (entry.id === "typography-playground") {
          results[entry.id].typographyTextarea =
            await inspectTypographyTextarea(context, origin, entry);
        }
      } finally {
        await page.close();
      }
    }

    results["audio-fixture-failure"] = await inspectAudioFixtureFailure(
      context,
      origin,
    );

    const coarseContext = await browser.newContext({
      viewport: { width: 1024, height: 768 },
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
    });
    try {
      console.log("Smoke: coarse-pointer 1024x768 entry targets");
      for (const entry of entries) {
        results[entry.id].coarseTouch = await inspectEntryCoarseTouch(
          coarseContext,
          origin,
          entry,
        );
      }
    } finally {
      await coarseContext.close();
    }

    const localDateEntry = entries.find(item => item.id === "moon-runner");
    if (!localDateEntry) {
      fail("manifest is missing the Canvas2D moon-runner entry for local date smoke");
    }
    console.log("Smoke: Moon Runner (local date key)");
    results[localDateEntry.id].localDateKey = await inspectLocalDateKey(
      context,
      origin,
      localDateEntry,
    );

    console.log("Smoke: Moon Runner (shared ambient score lifecycle)");
    results[localDateEntry.id].sharedScoreLifecycle =
      await inspectSharedScoreLifecycle(context, origin, localDateEntry);

    console.log("Smoke: Moon Runner (shared host ABI)");
    results[localDateEntry.id].sharedHostAbi = await inspectSharedHostAbi(
      context,
      origin,
      localDateEntry,
    );

    console.log("Smoke: Moon Runner (shared page tools)");
    results[localDateEntry.id].sharedPageTools = await inspectSharedPageTools(
      context,
      origin,
      localDateEntry,
    );

    const toyHostPage = await context.newPage();
    try {
      console.log("Smoke: Typography Playground (bilibilitoy host)");
      await toyHostPage.goto(
        "https://www.bilibilitoy.com/toy/mo-creative/demos/typography-playground/index.html",
        { waitUntil: "domcontentloaded", timeout: 30_000 },
      );
      await toyHostPage.waitForFunction(
        () => window.__typographyPlaygroundState?.ready === true,
        null,
        { timeout: 10_000 },
      );
      const realHost = await toyHostPage.evaluate(() => ({
        hostname: location.hostname,
        hasToy: Boolean(window.toy?.checkInputSafety),
      }));
      if (realHost.hostname !== "www.bilibilitoy.com") {
        fail(`real Toy host: unexpected hostname ${realHost.hostname}`);
      }
      if (!realHost.hasToy) {
        fail("real Toy host: the official SDK did not expose checkInputSafety");
      }
      await toyHostPage.locator("#text-input").fill("real toy host text");
      await toyHostPage.locator("#apply-text").click();
      await toyHostPage.waitForFunction(
        () => window.__typographyPlaygroundState?.inputSafety === "ok",
        null,
        { timeout: 5_000 },
      );
      const approved = await toyHostPage.evaluate(() => ({
        inputSafety: window.__typographyPlaygroundState?.inputSafety,
        text: window.__typographyPlaygroundState?.text,
        sdkCalls: Number(window.__toySafetyCalls ?? 0),
      }));
      if (approved.sdkCalls !== 1 || approved.text !== "real toy host text") {
        fail(
          `real Toy host: expected one SDK call and approved text, got ${JSON.stringify(approved)}`,
        );
      }
      results["typography-real-host"] = {
        hostname: realHost.hostname,
        hasToy: realHost.hasToy,
        inputSafety: approved.inputSafety,
        sdkCalls: approved.sdkCalls,
      };
    } finally {
      await toyHostPage.close();
    }
  } finally {
    await context.close();
    await browser.close();
    server.close();
  }
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(
    reportPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        origin,
        screenshots: withScreenshots,
        entries: results,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Browser smoke passed for ${entries.length} entries.`);
  console.log(`Report: ${reportPath}`);
  if (withScreenshots) {
    console.log(`Screenshots: ${screenshotsDir}`);
  }
}

main().catch(error => {
  console.error(`browser smoke failed: ${error.message}`);
  process.exit(1);
});
