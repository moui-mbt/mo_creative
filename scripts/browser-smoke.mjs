#!/usr/bin/env node

import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = join(repoRoot, "_site");
const reportPath = join(repoRoot, "artifacts", "browser-smoke.json");
const screenshotsDir = join(repoRoot, "docs", "images");
const withScreenshots = process.argv.includes("--screenshots");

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
      entries.push({
        id: item.id,
        title: item.title,
        path: htmlPath,
        stateKey,
        category,
        creative,
      });
    }
  }
  if (entries.length !== 7) {
    fail(`manifest exposes ${entries.length} entries; expected 7`);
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
  ".ico": "image/x-icon",
};

function fail(message) {
  throw new Error(message);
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
      response.writeHead(200, {
        "content-type": mimeTypes[extname(file).toLowerCase()] ?? "application/octet-stream",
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

async function inspectPage(page, url, label, stateKey) {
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
  await page.waitForTimeout(750);
  const metrics = await page.evaluate(() => {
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
      distinctColors: colors.size,
      lumaMean: mean,
      lumaVariance: variance,
    };
  });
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
  return metrics;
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
  const before = ui.playPressed;
  await page.locator("#play-toggle").click();
  await page.waitForTimeout(150);
  const after = await page.locator("#play-toggle").getAttribute("aria-pressed");
  if (after === before) {
    fail(`${label}: play/pause control did not toggle`);
  }
  await page.locator("#play-toggle").click();
  await page.waitForTimeout(80);
  return ui;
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
    ]) {
      if (!homeText.toLowerCase().includes(phrase.toLowerCase())) {
        fail(`showcase index is missing expected text: ${phrase}`);
      }
    }
    if (homeErrors.length > 0) {
      fail(`showcase index: uncaught page error: ${homeErrors.join("; ")}`);
    }
    results.home = {
      status: 200,
      title: await homePage.title(),
      errors: homeErrors,
    };
    if (withScreenshots) {
      mkdirSync(screenshotsDir, { recursive: true });
      await homePage.screenshot({
        path: join(screenshotsDir, "showcase.png"),
        fullPage: true,
      });
    }
    await homePage.close();

    for (const entry of entries) {
      const page = await context.newPage();
      try {
        console.log(`Smoke: ${entry.title}`);
        const metrics = await inspectPage(
          page,
          `${origin}/${entry.path}`,
          entry.title,
          entry.stateKey,
        );
        const frameUi =
          entry.id === "frame-player" ? await inspectFramePlayer(page, entry.title) : undefined;
        results[entry.id] = {
          status: 200,
          creative: entry.creative,
          ...metrics,
          ...(frameUi ? { framePlayer: frameUi } : {}),
        };
        if (withScreenshots) {
          mkdirSync(screenshotsDir, { recursive: true });
          await page.screenshot({
            path: join(screenshotsDir, `${entry.id}.png`),
          });
        }
      } finally {
        await page.close();
      }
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
