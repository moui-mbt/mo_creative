#!/usr/bin/env node

import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const showcaseDir = join(repoRoot, "showcase");
const siteDir = join(repoRoot, "_site");
const gamesDir = join(siteDir, "games");
const toyDir = join(repoRoot, "artifacts/moon-runner-toy");
const toyZip = join(repoRoot, "artifacts/moon-runner-toy.zip");
const toyReportPath = join(repoRoot, "artifacts/moon-runner-toy-package.json");
const reportPath = join(repoRoot, "artifacts/showcase-build.json");

const megaByte = 1024 * 1024;
const maxEntryBytes = megaByte;
const maxPackageBytes = 50 * megaByte;
const toyFiles = ["index.html", "style.css", "toy.js", "favicon.svg", "app.wasm"];
const allowedExtensions = new Set([
  ".html",
  ".css",
  ".js",
  ".json",
  ".wasm",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".mp3",
  ".ogg",
  ".wav",
  ".m4a",
  ".aac",
]);
const forbiddenSegments = new Set([".git", "node_modules"]);

function fail(message) {
  throw new Error(message);
}

function runPackager() {
  const result = spawnSync(
    process.execPath,
    [join(repoRoot, "examples/moon_runner/package-toy.mjs")],
    { cwd: repoRoot, stdio: "inherit" },
  );
  if (result.error) {
    fail(`Moon Runner packager failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`Moon Runner packager exited with status ${result.status}`);
  }
}

function copyShowcase() {
  if (!existsSync(join(showcaseDir, "index.html"))) {
    fail("showcase/index.html is missing");
  }
  rmSync(siteDir, { recursive: true, force: true });
  mkdirSync(siteDir, { recursive: true });
  for (const entry of readdirSync(showcaseDir)) {
    cpSync(join(showcaseDir, entry), join(siteDir, entry), {
      recursive: true,
      force: true,
    });
  }
}

function copyMoonRunner() {
  const gameDir = join(gamesDir, "moon-runner");
  mkdirSync(gameDir, { recursive: true });
  for (const name of toyFiles) {
    const source = join(toyDir, name);
    if (!existsSync(source)) {
      fail(`packaged Toy is missing ${name}: ${source}`);
    }
    cpSync(source, join(gameDir, name));
  }
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function walk(dir) {
  const files = [];
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return files;
}

function totalBytes(files) {
  return files.reduce((sum, file) => sum + statSync(file).size, 0);
}

function localTargetExists(reference, baseDir, file) {
  const clean = reference.split(/[?#]/, 1)[0];
  const target = resolve(baseDir, clean);
  if (!existsSync(target)) {
    fail(`${file}: referenced local asset is missing: ${reference}`);
  }
}

function checkAssetReference(reference, file, baseDir, allowExternal) {
  if (
    reference.length === 0 ||
    reference.startsWith("#") ||
    /^(?:data|mailto|tel|javascript):/i.test(reference)
  ) {
    return;
  }
  if (/^(?:https?:)?\/\//i.test(reference)) {
    if (!allowExternal) {
      fail(`${file}: external runtime dependency is not allowed: ${reference}`);
    }
    return;
  }
  if (reference.startsWith("/")) {
    fail(`${file}: absolute asset path is not allowed: ${reference}`);
  }
  localTargetExists(reference, baseDir, file);
}

function validateHtml(file, allowExternal) {
  const text = readFileSync(file, "utf8");
  const baseDir = dirname(file);
  for (const match of text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    checkAssetReference(match[1], file, baseDir, allowExternal);
  }
}

function validateCss(file) {
  const text = readFileSync(file, "utf8");
  const baseDir = dirname(file);
  for (const match of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    checkAssetReference(match[1], file, baseDir, false);
  }
}

function validateJs(file) {
  const text = readFileSync(file, "utf8");
  if (/https?:\/\//i.test(text)) {
    fail(`${file}: external runtime dependency is not allowed`);
  }
  for (const match of text.matchAll(/fetch\(\s*["']([^"']+)["']/gi)) {
    checkAssetReference(match[1], file, dirname(file), false);
  }
}

function validateAssets(dir, allowExternal) {
  for (const file of walk(dir)) {
    const relativePath = relative(repoRoot, file);
    const segments = relativePath.split(/[\\/]/);
    if (segments.some(segment => forbiddenSegments.has(segment))) {
      fail(`forbidden file in site: ${relativePath}`);
    }
    const extension = extname(file).toLowerCase();
    if (!allowedExtensions.has(extension) || extension === ".map") {
      fail(`extension is not allowed in site: ${relativePath}`);
    }
    if (extension === ".html") {
      validateHtml(file, allowExternal);
    } else if (extension === ".css") {
      validateCss(file);
    } else if (extension === ".js") {
      validateJs(file);
    }
  }
}

function validateGames() {
  const gameDirectories = readdirSync(gamesDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => join(gamesDir, entry.name))
    .sort();
  if (gameDirectories.length === 0) {
    fail("_site/games contains no game pages");
  }
  for (const gameDir of gameDirectories) {
    const name = relative(gamesDir, gameDir);
    const entry = join(gameDir, "index.html");
    if (!existsSync(entry)) {
      fail(`game ${name} is missing index.html`);
    }
    const files = walk(gameDir);
    const entryBytes = statSync(entry).size;
    const gameBytes = totalBytes(files);
    if (entryBytes > maxEntryBytes) {
      fail(
        `game ${name} entry is ${entryBytes} B; the limit is ${maxEntryBytes} B`,
      );
    }
    if (gameBytes > maxPackageBytes) {
      fail(
        `game ${name} is ${gameBytes} B; the limit is ${maxPackageBytes} B`,
      );
    }
    validateAssets(gameDir, false);
  }
}

function validateSite() {
  const index = join(siteDir, "index.html");
  if (!existsSync(index)) {
    fail("_site/index.html is missing");
  }
  const indexBytes = statSync(index).size;
  if (indexBytes > maxEntryBytes) {
    fail(`_site/index.html is ${indexBytes} B; the limit is ${maxEntryBytes} B`);
  }
  validateAssets(siteDir, true);
  const siteBytes = totalBytes(walk(siteDir));
  if (siteBytes > maxPackageBytes) {
    fail(`_site is ${siteBytes} B; the limit is ${maxPackageBytes} B`);
  }
  return { indexBytes, siteBytes };
}

function writeManifest(packageReport) {
  const manifest = {
    schemaVersion: 1,
    site: "https://moui-mbt.github.io/moui_game/",
    stage: 1,
    games: [
      {
        id: "moon-runner",
        title: "Moon Runner",
        status: "playable",
        entry: "./games/moon-runner/index.html",
        source:
          "https://github.com/moui-mbt/moui_game/tree/main/examples/moon_runner",
        tags: ["跑酷", "wasm-gc", "Canvas2D", "MoonBit"],
        toySha256: packageReport.sha256,
      },
    ],
    planned: [
      {
        id: "star-merge",
        title: "Star Merge",
        status: "planned",
        stage: 2,
      },
      {
        id: "meteor-break",
        title: "Meteor Break",
        status: "planned",
        stage: 2,
      },
      {
        id: "moon-snake",
        title: "Moon Snake",
        status: "planned",
        stage: 2,
      },
    ],
  };
  const manifestPath = join(siteDir, "games.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  JSON.parse(readFileSync(manifestPath, "utf8"));
  return manifestPath;
}

function main() {
  runPackager();
  if (!existsSync(toyReportPath)) {
    fail("Moon Runner package report was not written");
  }
  const packageReport = JSON.parse(readFileSync(toyReportPath, "utf8"));
  copyShowcase();
  copyMoonRunner();
  const manifestPath = writeManifest(packageReport);
  const siteSizes = validateSite();
  validateGames();

  const runnerDir = join(gamesDir, "moon-runner");
  const runnerFiles = walk(runnerDir);
  const runnerBytes = totalBytes(runnerFiles);
  const runnerEntryBytes = statSync(join(runnerDir, "index.html")).size;
  const report = {
    generatedAt: new Date().toISOString(),
    site: "https://moui-mbt.github.io/moui_game/",
    output: relative(repoRoot, siteDir),
    manifest: relative(repoRoot, manifestPath),
    showcaseIndexBytes: siteSizes.indexBytes,
    siteBytes: siteSizes.siteBytes,
    games: {
      "moon-runner": {
        directory: relative(repoRoot, runnerDir),
        entryBytes: runnerEntryBytes,
        totalBytes: runnerBytes,
        files: runnerFiles.map(file => relative(runnerDir, file)).sort(),
        toySha256: packageReport.sha256,
      },
    },
    toyZip: {
      path: relative(repoRoot, toyZip),
      bytes: statSync(toyZip).size,
      sha256: sha256(toyZip),
    },
    limits: {
      entryBytes: maxEntryBytes,
      packageBytes: maxPackageBytes,
    },
  };
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

  console.log(`Showcase site: ${siteDir}`);
  console.log(`Games manifest: ${manifestPath}`);
  console.log(
    `Sizes: showcase index ${siteSizes.indexBytes} B, Moon Runner entry ${runnerEntryBytes} B, Moon Runner total ${runnerBytes} B, site total ${siteSizes.siteBytes} B`,
  );
  console.log(
    `Toy zip: ${toyZip} (${report.toyZip.bytes} B, SHA-256 ${report.toyZip.sha256})`,
  );
  console.log(`Build report: ${reportPath}`);
}

try {
  main();
} catch (error) {
  console.error(`showcase build failed: ${error.message}`);
  process.exitCode = 1;
}
