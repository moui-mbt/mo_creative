#!/usr/bin/env node

import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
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
  ".ico": "image/x-icon",
};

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
  if (entries.length !== 7) {
    fail(`manifest exposes ${entries.length} entries; expected 7`);
  }
  return { manifest, entries };
}

export async function startServer() {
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
