#!/usr/bin/env node

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const siteDir = join(repoRoot, "_site");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".webm": "video/webm",
};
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
  ["yiren-autochess", "./games/yiren-autochess/index.html"],
];

export function fail(message) {
  throw new Error(message);
}

export function readManifestEntries() {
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

export async function startServer({ port = 0, host = "127.0.0.1" } = {}) {
  if (!existsSync(join(siteDir, "index.html"))) {
    fail("_site/index.html is missing; run node scripts/build-showcase.mjs first");
  }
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
    server.listen(port, host, () => {
      resolvePromise({
        server,
        origin: `http://${host}:${server.address().port}`,
      });
    });
  });
}

export async function waitForRunning(page, entry, origin) {
  const response = await page.goto(`${origin}/${entry.path}`, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  if (!response || response.status() !== 200) {
    fail(`${entry.title}: expected HTTP 200, got ${response?.status() ?? "none"}`);
  }
  await page.waitForSelector("#game", { state: "attached", timeout: 20_000 });
  await page.waitForFunction(
    key => window[key] === "running",
    entry.stateKey,
    { timeout: 30_000 },
  );
}
