#!/usr/bin/env node

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import {
  fail,
  readManifestEntries,
  repoRoot,
  startServer,
} from "./showcase-harness.mjs";

const reportPath = join(repoRoot, "artifacts", "link-smoke.json");

async function inspectPageLinks(page, origin) {
  return page.evaluate(async origin => {
    const issues = [];
    const localUrls = new Set();
    let external = 0;
    const statusCache = new Map();

    const checkStatus = async url => {
      const key = `${url.pathname}${url.search}`;
      if (statusCache.has(key)) {
        return statusCache.get(key);
      }
      const response = await fetch(url.href);
      const result = {
        ok: response.ok,
        status: response.status,
        type: response.headers.get("content-type") ?? "",
        body: response.ok && response.headers.get("content-type")?.includes("text/html")
          ? await response.text()
          : null,
      };
      statusCache.set(key, result);
      return result;
    };

    for (const anchor of document.querySelectorAll("a[href]")) {
      const raw = anchor.getAttribute("href")?.trim();
      if (!raw || raw.startsWith("mailto:") || raw.startsWith("javascript:")) {
        continue;
      }
      const text = (anchor.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
      if (raw === "#") {
        continue;
      }
      if (raw.startsWith("#")) {
        const id = decodeURIComponent(raw.slice(1));
        if (!document.getElementById(id)) {
          issues.push({ kind: "missing-anchor", href: raw, text });
        }
        continue;
      }
      const url = new URL(raw, window.location.href);
      if (url.origin !== origin) {
        external += 1;
        continue;
      }
      localUrls.add(`${url.pathname}${url.search}`);
      const result = await checkStatus(url);
      if (!result.ok) {
        issues.push({
          kind: "http-status",
          href: `${url.pathname}${url.search}`,
          status: result.status,
          text,
        });
        continue;
      }
      if (url.hash && result.body !== null) {
        const target = decodeURIComponent(url.hash.slice(1));
        const document = new DOMParser().parseFromString(result.body, "text/html");
        if (!document.getElementById(target)) {
          issues.push({
            kind: "missing-anchor",
            href: `${url.pathname}${url.hash}`,
            text,
          });
        }
      }
    }

    return {
      issues,
      localLinks: localUrls.size,
      externalLinks: external,
    };
  }, origin);
}

async function main() {
  const { entries } = readManifestEntries();
  const { server, origin } = await startServer();
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pages = ["index.html", ...entries.map(entry => entry.path)];
  const results = [];
  const failures = [];
  try {
    for (const path of pages) {
      const url = `${origin}/${path}`;
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 30_000,
      });
      if (!response || response.status() !== 200) {
        failures.push(`${path}: expected HTTP 200, got ${response?.status() ?? "none"}`);
        continue;
      }
      const result = await inspectPageLinks(page, origin);
      results.push({ path, ...result });
      if (result.issues.length > 0) {
        failures.push(`${path}: ${JSON.stringify(result.issues)}`);
      }
    }
  } finally {
    await page.close();
    await browser.close();
    server.close();
  }

  const report = {
    generatedAt: new Date().toISOString(),
    origin,
    pages: results,
  };
  mkdirSync(join(repoRoot, "artifacts"), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  if (failures.length > 0) {
    fail(`Local link smoke failed:\n${failures.join("\n")}`);
  }
  const localLinks = results.reduce((sum, item) => sum + item.localLinks, 0);
  console.log(
    `Link smoke passed for ${results.length} pages and ${localLinks} local links.`,
  );
  console.log(`Report: ${reportPath}`);
}

await main();
