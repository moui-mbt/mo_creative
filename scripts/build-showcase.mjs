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
const artifactsDir = join(repoRoot, "artifacts");
const reportPath = join(artifactsDir, "showcase-build.json");

const megaByte = 1024 * 1024;
const maxEntryBytes = megaByte;
const maxPackageBytes = 50 * megaByte;
const toyFiles = ["index.html", "style.css", "toy.js", "favicon.svg", "app.wasm"];
const games = [
  {
    id: "moon-runner",
    title: "Moon Runner",
    example: "moon_runner",
    packageScript: "examples/moon_runner/package-toy.mjs",
    report: "moon-runner-toy-package.json",
    tags: ["跑酷", "wasm-gc", "Canvas2D", "MoonBit"],
  },
  {
    id: "star-merge",
    title: "Star Merge",
    example: "star_merge",
    packageScript: "examples/star_merge/package-toy.mjs",
    report: "star-merge-toy-package.json",
    tags: ["2048", "wasm-gc", "Canvas2D", "MoonBit"],
  },
  {
    id: "meteor-break",
    title: "Meteor Break",
    example: "meteor_break",
    packageScript: "examples/meteor_break/package-toy.mjs",
    report: "meteor-break-toy-package.json",
    tags: ["打砖块", "wasm-gc", "Canvas2D", "MoonBit"],
  },
  {
    id: "moon-snake",
    title: "Moon Snake",
    example: "moon_snake",
    packageScript: "examples/moon_snake/package-toy.mjs",
    report: "moon-snake-toy-package.json",
    tags: ["贪吃蛇", "wasm-gc", "Canvas2D", "MoonBit"],
  },
];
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

function runNode(script, label) {
  const result = spawnSync(process.execPath, [join(repoRoot, script)], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (result.error) {
    fail(`${label} failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${label} exited with status ${result.status}`);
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

function copyToy(game, packageReport) {
  const toyDir = join(artifactsDir, `${game.id}-toy`);
  const gameDir = join(gamesDir, game.id);
  mkdirSync(gameDir, { recursive: true });
  for (const name of toyFiles) {
    const source = join(toyDir, name);
    if (!existsSync(source)) {
      fail(`${game.title} Toy is missing ${name}: ${source}`);
    }
    cpSync(source, join(gameDir, name));
  }
  return packageReport;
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
  for (const match of text.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    checkAssetReference(match[1], file, dirname(file), allowExternal);
  }
}

function validateCss(file) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    checkAssetReference(match[1], file, dirname(file), false);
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
    const relativePath = relative(siteDir, file);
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
  if (gameDirectories.length !== games.length) {
    fail(
      `expected ${games.length} game directories in _site/games, found ${gameDirectories.length}`,
    );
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

function writeManifest(packageReports) {
  const manifest = {
    schemaVersion: 2,
    site: "https://moui-mbt.github.io/mo_creative/",
    stage: 2,
    games: games.map(game => ({
      id: game.id,
      title: game.title,
      status: "playable",
      entry: `./games/${game.id}/index.html`,
      source: `https://github.com/moui-mbt/mo_creative/tree/main/examples/${game.example}`,
      tags: game.tags,
      toySha256: packageReports[game.id].sha256,
    })),
    planned: [],
  };
  const manifestPath = join(siteDir, "games.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  JSON.parse(readFileSync(manifestPath, "utf8"));
  return manifestPath;
}

function main() {
  const packageReports = {};
  for (const game of games) {
    runNode(game.packageScript, `${game.title} packager`);
    const reportPath = join(artifactsDir, game.report);
    if (!existsSync(reportPath)) {
      fail(`${game.title} package report was not written`);
    }
    const packageReport = JSON.parse(readFileSync(reportPath, "utf8"));
    packageReports[game.id] = packageReport;
  }

  copyShowcase();
  for (const game of games) {
    copyToy(game, packageReports[game.id]);
  }
  const manifestPath = writeManifest(packageReports);
  const siteSizes = validateSite();
  validateGames();

  const gameEvidence = {};
  for (const game of games) {
    const gameDir = join(gamesDir, game.id);
    const files = walk(gameDir);
    const zipPath = join(artifactsDir, `${game.id}-toy.zip`);
    const packageReport = packageReports[game.id];
    gameEvidence[game.id] = {
      directory: relative(repoRoot, gameDir),
      entry: `https://moui-mbt.github.io/mo_creative/games/${game.id}/index.html`,
      entryBytes: statSync(join(gameDir, "index.html")).size,
      totalBytes: totalBytes(files),
      files: files.map(file => relative(gameDir, file)).sort(),
      zip: relative(repoRoot, zipPath),
      zipBytes: statSync(zipPath).size,
      zipSha256: sha256(zipPath),
      unpackedToyBytes: packageReport.unpackedBytes,
    };
  }

  const report = {
    generatedAt: new Date().toISOString(),
    site: "https://moui-mbt.github.io/mo_creative/",
    stage: 2,
    output: relative(repoRoot, siteDir),
    manifest: relative(repoRoot, manifestPath),
    showcaseIndexBytes: siteSizes.indexBytes,
    siteBytes: siteSizes.siteBytes,
    games: gameEvidence,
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
    `Site sizes: showcase index ${siteSizes.indexBytes} B, total ${siteSizes.siteBytes} B`,
  );
  for (const game of games) {
    const evidence = gameEvidence[game.id];
    console.log(
      `${game.title}: entry ${evidence.entryBytes} B, unpacked ${evidence.totalBytes} B, ` +
        `zip ${evidence.zipBytes} B, SHA-256 ${evidence.zipSha256}`,
    );
  }
  console.log(`Build report: ${reportPath}`);
}

try {
  main();
} catch (error) {
  console.error(`showcase build failed: ${error.message}`);
  process.exitCode = 1;
}
