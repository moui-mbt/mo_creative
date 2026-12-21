#!/usr/bin/env node

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { chromium } from "playwright";
import {
  fail,
  readManifestEntries,
  repoRoot,
  siteDir,
  startServer,
  waitForRunning,
} from "./showcase-harness.mjs";

const reportPath = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? join(resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR), "perf-smoke.json")
  : join(repoRoot, "artifacts", "perf-smoke.json");
const WARMUP_FRAMES = 45;
const MEASURE_FRAMES = 120;
const SOAK_FRAMES = 600;
const LONG_RUN_IDS = new Set([
  "frame-player",
  "particle-type",
  "yiren-autochess",
]);
const INTERACTION_IDS = new Set(["image-playground", "typography-playground"]);
const THRESHOLDS = {
  avgFpsMin: 20,
  p95FrameMsMax: 100,
  maxFrameMsMax: 500,
  soakMemoryGrowthBytesMax: 24 * 1024 * 1024,
  wasmLinearMemoryGrowthBytesMax: 8 * 1024 * 1024,
  homeInitialBytesMax: 240 * 1024,
  homePosterBytesMax: 160 * 1024,
};
const WASM_PAGE_BYTES = 65_536;

function writeReport(report) {
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}

function quantile(sorted, q) {
  if (sorted.length === 0) {
    return 0;
  }
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil(q * sorted.length) - 1),
  );
  return sorted[index];
}

function summarizeFrames(samples) {
  if (samples.length < 2) {
    fail("not enough animation frames were observed");
  }
  const intervals = [];
  for (let index = 1; index < samples.length; index += 1) {
    intervals.push(samples[index] - samples[index - 1]);
  }
  const sorted = intervals.slice().sort((a, b) => a - b);
  const durationMs = samples[samples.length - 1] - samples[0];
  const meanFrameMs = durationMs / intervals.length;
  const avgFps = meanFrameMs > 0 ? 1000 / meanFrameMs : 0;
  const mean = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
  return {
    sampledFrames: samples.length,
    intervals: intervals.length,
    durationMs: Number(durationMs.toFixed(3)),
    avgFps: Number(avgFps.toFixed(2)),
    meanFrameMs: Number(mean.toFixed(3)),
    p50FrameMs: Number(quantile(sorted, 0.5).toFixed(3)),
    p95FrameMs: Number(quantile(sorted, 0.95).toFixed(3)),
    maxFrameMs: Number(sorted[sorted.length - 1].toFixed(3)),
    minFrameMs: Number(sorted[0].toFixed(3)),
  };
}

async function startRecording(page) {
  await page.evaluate(() => {
    const perf = window.__moPerf;
    if (!perf) {
      throw new Error("frame recorder was not installed");
    }
    perf.samples = [];
    perf.recording = true;
  });
}

async function waitForFrames(page, count, timeoutMs) {
  await page.waitForFunction(
    expected => window.__moPerf?.samples.length >= expected,
    count,
    { timeout: timeoutMs, polling: "raf" },
  );
}

async function stopRecording(page) {
  return page.evaluate(() => {
    const perf = window.__moPerf;
    perf.recording = false;
    return perf.samples.slice();
  });
}

async function startInteractions(page, entryId) {
  if (!INTERACTION_IDS.has(entryId)) {
    return null;
  }
  if (entryId === "typography-playground") {
    await page.evaluate(() => {
      const text = document.querySelector("#text-input");
      const fontSize = document.querySelector("#font-size");
      const align = document.querySelector("#align");
      const spacing = document.querySelector("#letter-spacing");
      const apply = document.querySelector("#apply-text");
      if (
        !(text instanceof HTMLTextAreaElement) ||
        !(fontSize instanceof HTMLInputElement) ||
        !(align instanceof HTMLSelectElement) ||
        !(spacing instanceof HTMLInputElement) ||
        !(apply instanceof HTMLButtonElement)
      ) {
        throw new Error("typography playground controls are missing");
      }
      const samples = [
        {
          text: "Alpha beta gamma delta.\nSecond line wraps by host width.",
          size: "48",
          align: "0",
          spacing: "0",
        },
        {
          text: "Host measureText drives honest line breaks.",
          size: "64",
          align: "1",
          spacing: "1.5",
        },
        {
          text: "浏览器 metrics 与 MoonBit 布局协同工作。",
          size: "36",
          align: "2",
          spacing: "-0.5",
        },
      ];
      let index = 0;
      window.__moPerfInteractionCount = 0;
      window.__moPerfInteractionTimer = setInterval(() => {
        index = (index + 1) % samples.length;
        const sample = samples[index];
        text.value = sample.text;
        fontSize.value = sample.size;
        align.value = sample.align;
        spacing.value = sample.spacing;
        text.dispatchEvent(new Event("input", { bubbles: true }));
        fontSize.dispatchEvent(new Event("input", { bubbles: true }));
        align.dispatchEvent(new Event("change", { bubbles: true }));
        spacing.dispatchEvent(new Event("input", { bubbles: true }));
        apply.click();
        window.__moPerfInteractionCount += 1;
      }, 120);
    });
    return { kind: "typography-text-size-align-cycle", intervalMs: 120 };
  }
  await page.evaluate(() => {
    const filter = document.querySelector("#filter");
    const strength = document.querySelector("#strength");
    if (!(filter instanceof HTMLSelectElement) || !(strength instanceof HTMLInputElement)) {
      throw new Error("image playground filter controls are missing");
    }
    const selections = [
      ["2", "1"],
      ["3", "0.5"],
      ["4", "0.5"],
      ["1", "1"],
    ];
    let index = 0;
    window.__moPerfInteractionCount = 0;
    window.__moPerfInteractionTimer = setInterval(() => {
      index = (index + 1) % selections.length;
      const [kind, value] = selections[index];
      filter.value = kind;
      strength.value = value;
      filter.dispatchEvent(new Event("change", { bubbles: true }));
      window.__moPerfInteractionCount += 1;
    }, 120);
  });
  return { kind: "filter-strength-cycle", intervalMs: 120 };
}

async function stopInteractions(page, entryId) {
  if (!INTERACTION_IDS.has(entryId)) {
    return null;
  }
  return page.evaluate(() => {
    clearInterval(window.__moPerfInteractionTimer);
    delete window.__moPerfInteractionTimer;
    return {
      count: window.__moPerfInteractionCount ?? 0,
    };
  });
}

async function collectGarbage(cdp) {
  await cdp.send("HeapProfiler.collectGarbage");
  const usage = await cdp.send("Runtime.getHeapUsage");
  const performanceMemory = await cdp.send("Performance.getMetrics").catch(() => null);
  const metrics = performanceMemory?.metrics ?? [];
  const metric = name => {
    const entry = metrics.find(item => item.name === name);
    return entry ? Math.round(entry.value) : null;
  };
  return {
    available: true,
    source: "cdp-runtime-heap-after-gc",
    usedBytes: Math.round(usage.usedSize),
    totalBytes: Math.round(usage.totalSize),
    jsHeapUsedBytes: metric("JSHeapUsedSize"),
    jsHeapTotalBytes: metric("JSHeapTotalSize"),
  };
}

async function collectWasmLinearMemory(page) {
  return page.evaluate(() => {
    const runtime = window.__moCreativeRuntime;
    const memory = runtime?.instance?.exports?.memory;
    if (!memory || typeof memory.buffer?.byteLength !== "number") {
      return {
        available: false,
        reason: "built wasm-gc module does not export its internal linear memory",
      };
    }
    return {
      available: true,
      source: "instance.exports.memory.buffer",
      byteLength: memory.buffer.byteLength ?? null,
    };
  });
}

async function collectMemory(cdp, page) {
  const cdpMemory = await collectGarbage(cdp);
  const performanceMemory = await page.evaluate(() => {
    if (!performance.memory) {
      return {
        available: false,
        reason: "performance.memory is not exposed in this browser context",
      };
    }
    return {
      available: true,
      usedBytes: performance.memory.usedJSHeapSize ?? null,
      totalBytes: performance.memory.totalJSHeapSize ?? null,
      limitBytes: performance.memory.jsHeapSizeLimit ?? null,
    };
  });
  const wasmLinearMemory = await collectWasmLinearMemory(page);
  return {
    ...cdpMemory,
    performanceMemory,
    wasmLinearMemory,
  };
}

function validateEntry(entry, result) {
  const failures = [];
  if (entry.pageErrors.length > 0) {
    failures.push(`page errors: ${entry.pageErrors.join("; ")}`);
  }
  if (entry.failedRequests.length > 0) {
    failures.push(`failed requests: ${entry.failedRequests.join("; ")}`);
  }
  if (!result.stats) {
    failures.push("missing frame statistics");
    return failures;
  }
  if (result.stats.avgFps < THRESHOLDS.avgFpsMin) {
    failures.push(
      `average FPS ${result.stats.avgFps} is below ${THRESHOLDS.avgFpsMin}`,
    );
  }
  if (result.stats.p95FrameMs > THRESHOLDS.p95FrameMsMax) {
    failures.push(
      `p95 frame interval ${result.stats.p95FrameMs}ms exceeds ${THRESHOLDS.p95FrameMsMax}ms`,
    );
  }
  if (result.stats.maxFrameMs > THRESHOLDS.maxFrameMsMax) {
    failures.push(
      `longest frame interval ${result.stats.maxFrameMs}ms exceeds ${THRESHOLDS.maxFrameMsMax}ms`,
    );
  }
  if (result.longRun && result.memory?.available) {
    const growth = result.memory.after.usedBytes - result.memory.before.usedBytes;
    result.memory.growthBytes = growth;
    if (growth > THRESHOLDS.soakMemoryGrowthBytesMax) {
      failures.push(
        `JS heap grew by ${growth} bytes, above the ${THRESHOLDS.soakMemoryGrowthBytesMax} byte soak limit`,
      );
    }
  }
  const wasmMemory = result.memory?.wasmLinearMemory;
  if (!wasmMemory || !wasmMemory.available) {
    failures.push(
      `wasm linear memory handle unavailable${
        wasmMemory?.reason ? `: ${wasmMemory.reason}` : ""
      }`,
    );
  } else if (wasmMemory.growthBytes > THRESHOLDS.wasmLinearMemoryGrowthBytesMax) {
    failures.push(
      `wasm linear memory grew by ${wasmMemory.growthBytes} bytes (${wasmMemory.growthPages} pages), ` +
        `above the ${THRESHOLDS.wasmLinearMemoryGrowthBytesMax} byte limit`,
    );
  }
  return failures;
}

function validateHome(home) {
  const failures = [];
  if (home.pageErrors.length > 0) {
    failures.push(`page errors: ${home.pageErrors.join("; ")}`);
  }
  if (home.failedRequests.length > 0) {
    failures.push(`failed requests: ${home.failedRequests.join("; ")}`);
  }
  if (home.nonOkResponses > 0) {
    failures.push(
      `initial home payload received ${home.nonOkResponses} non-200 response(s)`,
    );
  }
  if (home.totalBytes > THRESHOLDS.homeInitialBytesMax) {
    failures.push(
      `initial home payload is ${home.totalBytes} B, above the ${THRESHOLDS.homeInitialBytesMax} B budget`,
    );
  }
  if (home.posterImages !== 0) {
    failures.push(
      `initial home payload loaded ${home.posterImages} deferred poster image(s)`,
    );
  }
  if (home.heroRequests !== 0) {
    failures.push(
      `guarded mobile hero loaded ${home.heroRequests} resource(s) before activation`,
    );
  }
  if (
    !home.posterPayload ||
    home.posterPayload.count === 0 ||
    home.posterPayload.webpRequests !== home.posterPayload.count
  ) {
    failures.push(
      `scrolled home did not load every poster through WebP: ${JSON.stringify(home.posterPayload)}`,
    );
  } else if (home.posterPayload.pngRequests !== 0) {
    failures.push(
      `scrolled home loaded ${home.posterPayload.pngRequests} PNG poster(s) alongside WebP`,
    );
  }
  const selections = home.posterSelections ?? [];
  if (
    selections.length === 0 ||
    selections.length !== home.posterPayload?.count
  ) {
    failures.push(
      `scrolled home poster selections (${selections.length}) do not match image requests (${home.posterPayload?.count})`,
    );
  }
  for (const selection of selections) {
    const pathname = selection.currentSrc
      ? new URL(selection.currentSrc).pathname
      : "";
    const sizesWidth = Number.parseFloat(selection.sizes);
    const requiredWidth = sizesWidth * selection.devicePixelRatio;
    const expectedCandidateWidth =
      requiredWidth <= 640 ? 640 : requiredWidth <= 960 ? 960 : 1280;
    const basePath = selection.baseSrc.replace(/^\.\//, "");
    const expectedCandidatePath =
      expectedCandidateWidth === 1280
        ? basePath
        : basePath.replace(/\.webp$/, `-${expectedCandidateWidth}.webp`);
    if (
      !selection.loaded ||
      !pathname.endsWith(".webp") ||
      !Number.isFinite(sizesWidth) ||
      !Number.isFinite(selection.devicePixelRatio) ||
      selection.naturalWidth <= 0 ||
      !pathname.endsWith(expectedCandidatePath)
    ) {
      failures.push(
        `scrolled home poster did not pick a sharp responsive WebP candidate: ${JSON.stringify({
          ...selection,
          expectedCandidateWidth,
          expectedCandidatePath,
        })}`,
      );
      break;
    }
  }
  if (
    home.posterPayload &&
    home.posterPayload.bytes > THRESHOLDS.homePosterBytesMax
  ) {
    failures.push(
      `scrolled home poster payload is ${home.posterPayload.bytes} B, above the ${THRESHOLDS.homePosterBytesMax} B budget`,
    );
  }
  return failures;
}

async function measureHomePayload(context, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  const resources = [];
  const pending = [];
  const seen = new Set();
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  page.on("response", response => {
    const url = response.url();
    if (seen.has(url)) {
      return;
    }
    seen.add(url);
    pending.push(
      response
        .body()
        .then(body => {
          resources.push({
            url,
            type: response.request().resourceType(),
            status: response.status(),
            bytes: body.length,
          });
        })
        .catch(error => {
          failedRequests.push(`${url}: ${error.message}`);
        }),
    );
  });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto(`${origin}/`, {
      waitUntil: "networkidle",
      timeout: 30_000,
    });
    if (!response || response.status() !== 200) {
      fail(
        `showcase home payload: expected HTTP 200, got ${response?.status() ?? "none"}`,
      );
    }
    await page.waitForTimeout(500);
    await Promise.all(pending);
    const initialResources = resources.slice();
    const byType = {};
    for (const resource of initialResources) {
      byType[resource.type] =
        (byType[resource.type] ?? 0) + resource.bytes;
    }
    const totalBytes = initialResources.reduce(
      (sum, resource) => sum + resource.bytes,
      0,
    );
    const posterImages = initialResources.filter(
      resource =>
        resource.type === "image" &&
        new URL(resource.url).pathname.includes("/images/"),
    ).length;
    const heroRequests = initialResources.filter(resource =>
      new URL(resource.url).pathname.includes("/sketches/generative-orbit/"),
    ).length;
    const nonOkResponses = initialResources.filter(
      resource => resource.status !== 200 && resource.status !== 206,
    ).length;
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
    await page.waitForTimeout(300);
    await Promise.all(pending);
    const posterResources = resources.filter(
      resource =>
        resource.type === "image" &&
        new URL(resource.url).pathname.includes("/images/"),
    );
    const posterPayload = {
      count: posterResources.length,
      bytes: posterResources.reduce((sum, resource) => sum + resource.bytes, 0),
      webpRequests: posterResources.filter(resource =>
        new URL(resource.url).pathname.endsWith(".webp"),
      ).length,
      pngRequests: posterResources.filter(resource =>
        new URL(resource.url).pathname.endsWith(".png"),
      ).length,
    };
    const posterSelections = await page.evaluate(() =>
      [...document.querySelectorAll(".run-poster img[data-poster-src]")].map(
        image => {
          const poster = image.closest(".run-poster");
          const source = image
            .closest("picture")
            ?.querySelector('source[type="image/webp"][data-poster-src]');
          return {
            filename: image.currentSrc.split("/").pop() ?? "",
            currentSrc: image.currentSrc,
            naturalWidth: image.naturalWidth,
            sizes: source?.getAttribute("sizes") ?? "",
            baseSrc: source?.dataset.posterSrc ?? "",
            devicePixelRatio: window.devicePixelRatio,
            posterWidth: poster
              ? Math.round(poster.getBoundingClientRect().width)
              : 0,
            loaded: poster?.hasAttribute("data-poster-loaded") ?? false,
          };
        },
      ),
    );
    const result = {
      viewport: { width: 390, height: 844 },
      totalBytes,
      byType,
      posterImages,
      heroRequests,
      nonOkResponses,
      posterPayload,
      posterSelections,
      requestCount: initialResources.length,
      resources: initialResources,
      pageErrors,
      failedRequests,
    };
    result.failures = validateHome(result);
    result.passed = result.failures.length === 0;
    return result;
  } finally {
    await page.close();
  }
}

async function measureEntry(context, entry, origin) {
  const page = await context.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText ?? "failed"}`);
  });
  await page.addInitScript(() => {
    const original = window.requestAnimationFrame.bind(window);
    const perf = { recording: false, samples: [] };
    window.__moPerf = perf;
    window.requestAnimationFrame = callback =>
      original(time => {
        if (perf.recording) {
          const previous = perf.samples[perf.samples.length - 1];
          if (previous === undefined || time !== previous) {
            perf.samples.push(time);
          }
        }
        callback(time);
      });
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Runtime.enable");
  await cdp.send("Performance.enable");
  const result = {
    title: entry.title,
    path: entry.path,
    category: entry.category,
    creative: entry.creative,
    longRun: LONG_RUN_IDS.has(entry.id),
    targetFrames: LONG_RUN_IDS.has(entry.id) ? SOAK_FRAMES : MEASURE_FRAMES,
    pageErrors,
    failedRequests,
  };
  try {
    await waitForRunning(page, entry, origin);
    await startRecording(page);
    await waitForFrames(page, WARMUP_FRAMES, 45_000);
    await stopRecording(page);
    const memoryBefore = await collectMemory(cdp, page);

    const interactions = await startInteractions(page, entry.id);
    await startRecording(page);
    await waitForFrames(page, result.targetFrames, result.longRun ? 60_000 : 45_000);
    const samples = await stopRecording(page);
    const interactionResult = await stopInteractions(page, entry.id);
    const memoryAfter = await collectMemory(cdp, page);
    result.stats = summarizeFrames(samples);
    result.interactions = interactions
      ? { ...interactions, ...interactionResult }
      : null;
    result.memory = {
      available: memoryBefore.available && memoryAfter.available,
      source: memoryBefore.source,
      before: memoryBefore,
      after: memoryAfter,
    };
    result.memory.growthBytes =
      memoryAfter.usedBytes - memoryBefore.usedBytes;
    result.memory.performanceMemory = {
      before: memoryBefore.performanceMemory,
      after: memoryAfter.performanceMemory,
    };
    const wasmBefore = memoryBefore.wasmLinearMemory;
    const wasmAfter = memoryAfter.wasmLinearMemory;
    const wasmGrowthBytes =
      wasmBefore.available && wasmAfter.available
        ? wasmAfter.byteLength - wasmBefore.byteLength
        : null;
    result.memory.wasmLinearMemory = {
      available: wasmBefore.available && wasmAfter.available,
      source: "instance.exports.memory.buffer",
      pageBytes: WASM_PAGE_BYTES,
      before: wasmBefore,
      after: wasmAfter,
      growthBytes: wasmGrowthBytes,
      growthPages:
        wasmGrowthBytes === null ? null : wasmGrowthBytes / WASM_PAGE_BYTES,
      reason: !wasmBefore.available
        ? wasmBefore.reason
        : !wasmAfter.available
          ? wasmAfter.reason
          : null,
    };
    result.failures = validateEntry({ pageErrors, failedRequests }, result);
    result.passed = result.failures.length === 0;
  } catch (error) {
    result.error = error.message;
    result.failures = [`measurement failed: ${error.message}`];
    result.passed = false;
  } finally {
    await page.close();
  }
  return result;
}

async function main() {
  if (!existsSync(join(siteDir, "index.html"))) {
    fail("_site/index.html is missing; run node scripts/build-showcase.mjs first");
  }
  const { entries } = readManifestEntries();
  const { server, origin } = await startServer();
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--enable-precise-memory-info"],
    ...(executablePath ? { executablePath } : {}),
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    reducedMotion: "no-preference",
  });
  await context.route("https://s1.hdslb.com/**", route =>
    route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: "",
    }),
  );
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    origin,
    warmupFrames: WARMUP_FRAMES,
    measureFrames: MEASURE_FRAMES,
    soakFrames: SOAK_FRAMES,
    soakEntries: [...LONG_RUN_IDS],
    thresholds: {
      ...THRESHOLDS,
      note:
        "CI floor for headless Chromium; not a 60fps target. Memory is the V8 heap after forced GC, which includes wasm-gc GC objects. Every packaged module exports a standard memory handle, so real linear-memory growth is sampled from instance.exports.memory.buffer and gated by wasmLinearMemoryGrowthBytesMax.",
    },
    entries: {},
    home: null,
    failures: [],
  };
  try {
    console.log("Perf: Home initial payload");
    report.home = await measureHomePayload(context, origin);
    if (!report.home.passed) {
      report.failures.push(
        `Showcase home: ${report.home.failures.join("; ")}`,
      );
      console.error(`  FAIL: ${report.home.failures.join("; ")}`);
    } else {
      const variants = report.home.posterSelections.reduce((counts, item) => {
        const label = item.filename.endsWith("-640.webp")
          ? "640w"
          : item.filename.endsWith("-960.webp")
            ? "960w"
            : "1280w";
        counts[label] = (counts[label] ?? 0) + 1;
        return counts;
      }, {});
      console.log(
        `  ${report.home.totalBytes} B decoded across ${report.home.requestCount} requests, ` +
          `posters=${report.home.posterImages}, ` +
          `scrolled posters=${report.home.posterPayload.bytes} B ` +
            `(${report.home.posterPayload.webpRequests} WebP: ` +
            `${Object.entries(variants)
              .map(([label, count]) => `${label} x${count}`)
              .join(", ")})`,
      );
    }
    for (const entry of entries) {
      console.log(`Perf: ${entry.title}`);
      const result = await measureEntry(context, entry, origin);
      report.entries[entry.id] = result;
      if (!result.passed) {
        report.failures.push(`${entry.title}: ${result.failures.join("; ")}`);
        console.error(`  FAIL: ${result.failures.join("; ")}`);
      } else {
        console.log(
          `  avg ${result.stats.avgFps} fps, p95 ${result.stats.p95FrameMs}ms, ` +
            `max ${result.stats.maxFrameMs}ms, heap growth ${result.memory.growthBytes} B, ` +
            (result.memory.wasmLinearMemory.available
              ? `wasm linear memory growth ${result.memory.wasmLinearMemory.growthBytes} B ` +
                `(${result.memory.wasmLinearMemory.growthPages} pages)`
              : "wasm linear memory unavailable"),
        );
      }
    }
  } finally {
    await context.close();
    await browser.close();
    server.close();
  }
  report.passed = report.failures.length === 0;
  writeReport(report);
  console.log(`Performance report: ${reportPath}`);
  if (!report.passed) {
    fail(report.failures.join("\n"));
  }
  console.log(`Performance smoke passed for ${entries.length} entries.`);
}

main().catch(error => {
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    thresholds: THRESHOLDS,
    passed: false,
    failures: [error.message],
    entries: {},
  };
  writeReport(report);
  console.error(`performance smoke failed: ${error.message}`);
  process.exit(1);
});
