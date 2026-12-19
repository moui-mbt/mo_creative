#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import {
  fail,
  readManifestEntries,
  repoRoot,
  startServer,
} from "./showcase-harness.mjs";

const reportPath = join(repoRoot, "artifacts", "link-smoke.json");

function inspectReadmeImages() {
  const galleryPngs = readdirSync(join(repoRoot, "docs", "images"))
    .filter(name => name.endsWith(".png"))
    .sort()
    .map(name => `docs/images/${name}`);
  const github = readFileSync(join(repoRoot, "README.md"), "utf8");
  const mooncakes = readFileSync(join(repoRoot, "README.mbt.md"), "utf8");
  const issues = [];

  const githubPictures = [...github.matchAll(/<picture>([\s\S]*?)<\/picture>/g)];
  const githubFallbacks = [];
  for (const picture of githubPictures) {
    const source = picture[1].match(/<source\b[^>]*>/)?.[0] ?? "";
    const image = picture[1].match(/<img\b[^>]*>/)?.[0] ?? "";
    const webp = source.match(/\bsrcset="(docs\/images\/[^"]+\.webp)"/)?.[1];
    const png = image.match(/\bsrc="(docs\/images\/[^"]+\.png)"/)?.[1];
    if (!/type="image\/webp"/.test(source) || webp === undefined) {
      issues.push("README.md: <picture> is missing a WebP <source>");
    } else if (png !== undefined && webp !== png.replace(/\.png$/, ".webp")) {
      issues.push(`README.md: WebP source does not match ${png}: ${webp}`);
    } else if (!existsSync(join(repoRoot, webp))) {
      issues.push(`README.md: WebP source is missing: ${webp}`);
    }
    if (png === undefined) {
      issues.push("README.md: <picture> is missing a PNG fallback <img>");
    } else {
      githubFallbacks.push(png);
      if (!existsSync(join(repoRoot, png))) {
        issues.push(`README.md: PNG fallback is missing: ${png}`);
      }
    }
    if (!/\balt="[^"]+"/.test(image)) {
      issues.push("README.md: <picture> image is missing alt text");
    }
  }

  const mooncakesImages = [
    ...mooncakes.matchAll(/!\[([^\]]*)\]\((docs\/images\/[^)\s]+)\)/g),
  ];
  if (/<picture\b|<source\b/.test(mooncakes)) {
    issues.push("README.mbt.md: Mooncakes rejects raw <picture> HTML");
  }
  for (const image of mooncakesImages) {
    const alt = image[1].trim();
    const path = image[2];
    if (alt === "") {
      issues.push(`README.mbt.md: image is missing alt text: ${path}`);
    }
    if (!existsSync(join(repoRoot, path))) {
      issues.push(`README.mbt.md: image is missing: ${path}`);
    }
  }

  for (const png of galleryPngs) {
    const webp = png.replace(/\.png$/, ".webp");
    if (!existsSync(join(repoRoot, webp))) {
      issues.push(`README.md: WebP sibling is missing: ${webp}`);
    }
    const githubCount = githubFallbacks.filter(path => path === png).length;
    const mooncakesCount = mooncakesImages.filter(image => image[2] === png).length;
    if (githubCount !== 1) {
      issues.push(`README.md: expected one picture for ${png}, found ${githubCount}`);
    }
    if (mooncakesCount !== 1) {
      issues.push(
        `README.mbt.md: expected one Markdown image for ${png}, found ${mooncakesCount}`,
      );
    }
  }

  return {
    files: 2,
    images: galleryPngs.length,
    githubPictures: githubPictures.length,
    mooncakesImages: mooncakesImages.length,
    issues,
  };
}

function webpDimensions(path) {
  const data = readFileSync(path);
  if (
    data.length < 30 ||
    data.toString("ascii", 0, 4) !== "RIFF" ||
    data.toString("ascii", 8, 12) !== "WEBP"
  ) {
    return null;
  }
  const chunk = data.toString("ascii", 12, 16);
  if (chunk === "VP8 ") {
    if (
      data[23] !== 0x9d ||
      data[24] !== 0x01 ||
      data[25] !== 0x2a
    ) {
      return null;
    }
    return {
      width: data.readUInt16LE(26) & 0x3fff,
      height: data.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L") {
    if (data[20] !== 0x2f) {
      return null;
    }
    const bits = data.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >>> 14) & 0x3fff) + 1,
    };
  }
  if (chunk === "VP8X") {
    return {
      width: data.readUIntLE(21, 3) + 1,
      height: data.readUIntLE(24, 3) + 1,
    };
  }
  return null;
}

function inspectPosterSources() {
  const showcase = readFileSync(join(repoRoot, "showcase", "index.html"), "utf8");
  const bases = [
    ...showcase.matchAll(
      /data-poster-src="(\.\/images\/[^"]+\.webp)"/g,
    ),
  ].map(match => match[1]);
  const srcsets = [
    ...showcase.matchAll(/data-poster-srcset="([^"]+)"/g),
  ].map(match => match[1]);
  const issues = [];
  if (bases.length === 0 || bases.length !== srcsets.length) {
    issues.push(
      `showcase/index.html: ${bases.length} poster bases and ${srcsets.length} srcsets do not match`,
    );
  }
  for (const [index, srcset] of srcsets.entries()) {
    const candidates = srcset
      .split(",")
      .map(part => part.trim())
      .map(part => {
        const [path, descriptor] = part.split(/\s+/);
        return { path, descriptor };
      });
    if (
      candidates.length !== 3 ||
      candidates.map(candidate => candidate.descriptor).join(",") !==
        "640w,960w,1280w"
    ) {
      issues.push(
        `showcase/index.html: poster srcset ${index} needs 640w,960w,1280w candidates: ${srcset}`,
      );
      continue;
    }
    for (const [candidateIndex, candidate] of candidates.entries()) {
      const width = Number.parseInt(candidate.descriptor, 10);
      const expectedSuffix = width === 1280 ? ".webp" : `-${width}.webp`;
      if (
        candidate.path === undefined ||
        !candidate.path.startsWith("./images/") ||
        !candidate.path.endsWith(expectedSuffix)
      ) {
        issues.push(
          `showcase/index.html: poster candidate ${candidateIndex} does not match its descriptor: ${JSON.stringify(candidate)}`,
        );
        continue;
      }
      const assetPath = join(
        repoRoot,
        "docs",
        candidate.path.replace(/^\.\//, ""),
      );
      if (!existsSync(assetPath)) {
        issues.push(
          `showcase/index.html: poster candidate is missing: ${candidate.path}`,
        );
        continue;
      }
      const dimensions = webpDimensions(assetPath);
      if (!dimensions) {
        issues.push(
          `showcase/index.html: poster candidate is not a readable WebP: ${candidate.path}`,
        );
      } else if (dimensions.width !== width) {
        issues.push(
          `showcase/index.html: poster candidate ${candidate.path} is ${dimensions.width}px wide, expected ${width}px`,
        );
      }
    }
    if (bases[index] && candidates[2].path !== bases[index]) {
      issues.push(
        `showcase/index.html: poster srcset base ${candidates[2].path} does not match ${bases[index]}`,
      );
    }
  }
  return {
    sources: srcsets.length,
    candidates: srcsets.length * 3,
    issues,
  };
}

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
  const readme = inspectReadmeImages();
  failures.push(...readme.issues);
  const posters = inspectPosterSources();
  failures.push(...posters.issues);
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
    readme,
    posters,
    pages: results,
  };
  mkdirSync(join(repoRoot, "artifacts"), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  if (failures.length > 0) {
    fail(`Local link smoke failed:\n${failures.join("\n")}`);
  }
  const localLinks = results.reduce((sum, item) => sum + item.localLinks, 0);
  console.log(
    `Link smoke passed for ${results.length} pages, ${localLinks} local links, ` +
      `${readme.githubPictures} GitHub README pictures, ` +
      `${readme.mooncakesImages} Mooncakes README images, and ` +
      `${posters.candidates} responsive poster candidates.`,
  );
  console.log(`Report: ${reportPath}`);
}

await main();
