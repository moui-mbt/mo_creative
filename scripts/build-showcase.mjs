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
import { ASSET_BUDGETS, assetContractForPath } from "./asset-contract.mjs";
import {
  ASSET_BUDGETS as BROWSER_ASSET_BUDGETS,
} from "../examples/creative_canvas/asset-loader.js";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const showcaseDir = join(repoRoot, "showcase");
const siteDir = join(repoRoot, "_site");
const gamesDir = join(siteDir, "games");
const sketchesDir = join(siteDir, "sketches");
const demosDir = join(siteDir, "demos");
const artifactsDir = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR)
  : join(repoRoot, "artifacts");
const reportPath = join(artifactsDir, "showcase-build.json");

const megaByte = 1024 * 1024;
const maxEntryBytes = megaByte;
const maxPackageBytes = 50 * megaByte;
const toyFiles = [
  "index.html",
  "style.css",
  "toy.js",
  "runtime.js",
  "favicon.svg",
  "app.wasm",
];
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
  {
    id: "platformer-lab",
    title: "Platformer Lab",
    example: "platformer_lab",
    packageScript: "examples/platformer_lab/package-toy.mjs",
    report: "platformer-lab-toy-package.json",
    tags: ["motion kernel", "coyote time", "wasm-gc", "Canvas2D"],
  },
  {
    id: "yiren-autochess",
    title: "Yiren Autochess",
    example: "yiren_autochess",
    packageScript: "examples/yiren_autochess/package-toy.mjs",
    report: "yiren-autochess-toy-package.json",
    tags: ["自走棋", "12 回合", "羁绊", "wasm-gc", "Canvas2D", "MoonBit"],
  },
];
const sketches = [
  {
    id: "generative-orbit",
    title: "Generative Orbit",
    example: "generative_orbit",
    packageScript: "examples/generative_orbit/package-toy.mjs",
    report: "generative-orbit-toy-package.json",
    tags: ["生成式", "noise", "HSB", "逐帧动画"],
  },
  {
    id: "particle-type",
    title: "Particle Type",
    example: "particle_type",
    packageScript: "examples/particle_type/package-toy.mjs",
    report: "particle-type-toy-package.json",
    tags: ["粒子文字", "指针输入", "spring", "生命周期"],
  },
  {
    id: "p5-playground",
    title: "P5 Playground",
    example: "p5_playground",
    packageScript: "examples/p5_playground/package-toy.mjs",
    report: "p5-playground-toy-package.json",
    tags: ["p5-style", "create_graphics", "create_image", "四个 sketch"],
  },
];
const demos = [
  {
    id: "frame-player",
    title: "Host Frame Player",
    example: "frame_player",
    packageScript: "examples/frame_player/package-toy.mjs",
    report: "frame-player-toy-package.json",
    tags: ["host frames", "p5.Image", "PNG / WebM", "无解码器"],
    extraFiles: ["export-tools.js"],
  },
  {
    id: "video-player",
    title: "Video Player",
    example: "video_player",
    packageScript: "examples/video_player/package-toy.mjs",
    report: "video-player-toy-package.json",
    tags: ["<video> decode", "p5.Image", "VP9 WebM", "PNG / WebM"],
    extraFiles: ["export-tools.js", "assets/sample.webm"],
  },
  {
    id: "image-playground",
    title: "Image Playground",
    example: "image_playground",
    packageScript: "examples/image_playground/package-toy.mjs",
    report: "image-playground-toy-package.json",
    tags: ["host PNG decode", "p5.Image", "filters", "PNG export"],
    extraFiles: [
      "export-tools.js",
      "asset-loader.js",
      "image-loader.js",
      "assets/sample.png",
    ],
  },
  {
    id: "typography-playground",
    title: "Typography Playground",
    example: "typography_playground",
    packageScript: "examples/typography_playground/package-toy.mjs",
    report: "typography-playground-toy-package.json",
    tags: ["host measureText", "text layout", "system fonts", "PNG export"],
    extraFiles: ["export-tools.js"],
  },
  {
    id: "audio-reactive-visualizer",
    title: "Audio Reactive Visualizer",
    example: "audio_reactive",
    packageScript: "examples/audio_reactive/package-toy.mjs",
    report: "audio-reactive-visualizer-toy-package.json",
    tags: [
      "Web Audio",
      "decodeAudioData",
      "WAV fixture",
      "FFT32",
      "feature ABI",
      "no MoonBit decoder",
    ],
    extraFiles: ["asset-loader.js", "assets/sample.wav"],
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
  ".webm",
]);
const officialToySdkUrls = new Set([
  "//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js",
  "https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js",
]);

function isOfficialToySdkUrl(reference) {
  return officialToySdkUrls.has(reference);
}
const forbiddenSegments = new Set([".git", "node_modules"]);

function fail(message) {
  throw new Error(message);
}

function validateAssetBudgetParity() {
  for (const [kind, expected] of Object.entries(ASSET_BUDGETS)) {
    if (BROWSER_ASSET_BUDGETS[kind] !== expected) {
      fail(
        `asset budget mismatch for ${kind}: package contract ${expected}, browser loader ${BROWSER_ASSET_BUDGETS[kind]}`,
      );
    }
  }
  for (const kind of Object.keys(BROWSER_ASSET_BUDGETS)) {
    if (!(kind in ASSET_BUDGETS)) {
      fail(`browser asset loader defines unexpected budget kind ${kind}`);
    }
  }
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

function copyPosterImages() {
  const html = readFileSync(join(showcaseDir, "index.html"), "utf8");
  const names = new Set();
  for (const match of html.matchAll(
    /\.\/images\/([A-Za-z0-9._-]+\.(?:png|jpe?g|webp|gif|avif|svg))/gi,
  )) {
    names.add(match[1]);
  }
  if (names.size === 0) {
    return;
  }
  const sourceDir = join(repoRoot, "docs", "images");
  const targetDir = join(siteDir, "images");
  mkdirSync(targetDir, { recursive: true });
  for (const name of [...names].sort()) {
    const source = join(sourceDir, name);
    if (!existsSync(source)) {
      fail(`showcase poster image is missing: docs/images/${name}`);
    }
    cpSync(source, join(targetDir, name));
  }
}

function copyToy(entry, targetDir) {
  const toyDir = join(artifactsDir, `${entry.id}-toy`);
  mkdirSync(targetDir, { recursive: true });
  for (const name of [...toyFiles, ...(entry.extraFiles ?? [])]) {
    const source = join(toyDir, name);
    if (!existsSync(source)) {
      fail(`${entry.title} Toy is missing ${name}: ${source}`);
    }
    const target = join(targetDir, name);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(source, target);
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
    if (isOfficialToySdkUrl(reference)) {
      return;
    }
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
  for (const match of text.matchAll(/https?:\/\/[^\s"'<>]+/gi)) {
    if (!isOfficialToySdkUrl(match[0])) {
      fail(
        `${file}: external runtime dependency is not allowed: ${match[0]}`,
      );
    }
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
    const contract = assetContractForPath(file);
    if (contract) {
      const bytes = statSync(file).size;
      if (bytes > contract.maxBytes) {
        fail(
          `${relativePath} is ${bytes} B; the ${contract.kind} asset limit is ${contract.maxBytes} B`,
        );
      }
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

function validateEntries(dir, expected, label) {
  const directories = readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => join(dir, entry.name))
    .sort();
  if (directories.length !== expected.length) {
    fail(
      `expected ${expected.length} ${label} directories in _site/${label}, found ${directories.length}`,
    );
  }
  for (const entryDir of directories) {
    const name = relative(dir, entryDir);
    const entry = join(entryDir, "index.html");
    if (!existsSync(entry)) {
      fail(`${label} ${name} is missing index.html`);
    }
    const files = walk(entryDir);
    const entryBytes = statSync(entry).size;
    const packageBytes = totalBytes(files);
    if (entryBytes > maxEntryBytes) {
      fail(
        `${label} ${name} entry is ${entryBytes} B; the limit is ${maxEntryBytes} B`,
      );
    }
    if (packageBytes > maxPackageBytes) {
      fail(
        `${label} ${name} is ${packageBytes} B; the limit is ${maxPackageBytes} B`,
      );
    }
    validateAssets(entryDir, false);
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

function writeManifest(gameReports, sketchReports, demoReports) {
  const manifest = {
    schemaVersion: 4,
    site: "https://moui-mbt.github.io/mo_creative/",
    stage: 2,
    games: games.map(game => ({
      id: game.id,
      title: game.title,
      status: "playable",
      entry: `./games/${game.id}/index.html`,
      source: `https://github.com/moui-mbt/mo_creative/tree/main/examples/${game.example}`,
      tags: game.tags,
      toySha256: gameReports[game.id].sha256,
    })),
    sketches: sketches.map(sketch => ({
      id: sketch.id,
      title: sketch.title,
      status: "runnable",
      entry: `./sketches/${sketch.id}/index.html`,
      source: `https://github.com/moui-mbt/mo_creative/tree/main/examples/${sketch.example}`,
      tags: sketch.tags,
      toySha256: sketchReports[sketch.id].sha256,
    })),
    demos: demos.map(demo => ({
      id: demo.id,
      title: demo.title,
      status: "runnable",
      entry: `./demos/${demo.id}/index.html`,
      source: `https://github.com/moui-mbt/mo_creative/tree/main/examples/${demo.example}`,
      tags: demo.tags,
      toySha256: demoReports[demo.id].sha256,
    })),
    planned: [],
  };
  const manifestPath = join(siteDir, "games.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  JSON.parse(readFileSync(manifestPath, "utf8"));
  return manifestPath;
}

function readPackageReport(reportPath, title) {
  if (!existsSync(reportPath)) {
    fail(`${title} package report was not written`);
  }
  const packageReport = JSON.parse(readFileSync(reportPath, "utf8"));
  if (!Array.isArray(packageReport.assets)) {
    fail(`${title} package report is missing asset metadata`);
  }
  if (packageReport.verified?.assetBudgets !== true) {
    fail(`${title} package report did not verify asset budgets`);
  }
  if (packageReport.verified?.zipContentsMatchStagedFiles !== true) {
    fail(`${title} package report did not verify zip contents against staged files`);
  }
  if (packageReport.verified?.deterministicZipTimestamp !== true) {
    fail(`${title} package report did not verify the fixed zip timestamp`);
  }
  if (packageReport.verified?.wasmMemoryExport !== true) {
    fail(`${title} package report did not verify the wasm memory export`);
  }
  return packageReport;
}

function main() {
  validateAssetBudgetParity();
  const gameReports = {};
  for (const game of games) {
    runNode(game.packageScript, `${game.title} packager`);
    const reportPath = join(artifactsDir, game.report);
    const packageReport = readPackageReport(reportPath, game.title);
    gameReports[game.id] = packageReport;
  }
  const sketchReports = {};
  for (const sketch of sketches) {
    runNode(sketch.packageScript, `${sketch.title} packager`);
    const reportPath = join(artifactsDir, sketch.report);
    const packageReport = readPackageReport(reportPath, sketch.title);
    sketchReports[sketch.id] = packageReport;
  }
  const demoReports = {};
  for (const demo of demos) {
    runNode(demo.packageScript, `${demo.title} packager`);
    const packageReportPath = join(artifactsDir, demo.report);
    demoReports[demo.id] = readPackageReport(packageReportPath, demo.title);
  }

  copyShowcase();
  copyPosterImages();
  for (const game of games) {
    copyToy(game, join(gamesDir, game.id));
  }
  mkdirSync(sketchesDir, { recursive: true });
  for (const sketch of sketches) {
    copyToy(sketch, join(sketchesDir, sketch.id));
  }
  mkdirSync(demosDir, { recursive: true });
  for (const demo of demos) {
    copyToy(demo, join(demosDir, demo.id));
  }
  const manifestPath = writeManifest(gameReports, sketchReports, demoReports);
  const siteSizes = validateSite();
  validateEntries(gamesDir, games, "games");
  validateEntries(sketchesDir, sketches, "sketches");
  validateEntries(demosDir, demos, "demos");

  const collectEvidence = (entries, baseDir, kind, reports) => {
    const evidence = {};
    for (const item of entries) {
      const entryDir = join(baseDir, item.id);
      const files = walk(entryDir);
      const zipPath = join(artifactsDir, `${item.id}-toy.zip`);
      const packageReport = reports[item.id];
      const assets = packageReport.assets ?? [];
      for (const asset of assets) {
        if (!existsSync(join(entryDir, asset.path))) {
          fail(`${item.title} staged entry is missing reported asset ${asset.path}`);
        }
      }
      evidence[item.id] = {
        directory: relative(repoRoot, entryDir),
        entry: `https://moui-mbt.github.io/mo_creative/${kind}/${item.id}/index.html`,
        entryBytes: statSync(join(entryDir, "index.html")).size,
        totalBytes: totalBytes(files),
        files: files.map(file => relative(entryDir, file)).sort(),
        assets,
        zip: relative(repoRoot, zipPath),
        zipBytes: statSync(zipPath).size,
        zipSha256: sha256(zipPath),
        unpackedToyBytes: packageReport.unpackedBytes,
      };
    }
    return evidence;
  };
  const gameEvidence = collectEvidence(games, gamesDir, "games", gameReports);
  const sketchEvidence = collectEvidence(
    sketches,
    sketchesDir,
    "sketches",
    sketchReports,
  );
  const demoEvidence = collectEvidence(demos, demosDir, "demos", demoReports);

  const report = {
    generatedAt: new Date().toISOString(),
    site: "https://moui-mbt.github.io/mo_creative/",
    stage: 2,
    output: relative(repoRoot, siteDir),
    manifest: relative(repoRoot, manifestPath),
    showcaseIndexBytes: siteSizes.indexBytes,
    siteBytes: siteSizes.siteBytes,
    games: gameEvidence,
    sketches: sketchEvidence,
    demos: demoEvidence,
    limits: {
      entryBytes: maxEntryBytes,
      packageBytes: maxPackageBytes,
      assetBudgets: ASSET_BUDGETS,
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
  for (const sketch of sketches) {
    const evidence = sketchEvidence[sketch.id];
    console.log(
      `${sketch.title}: entry ${evidence.entryBytes} B, unpacked ${evidence.totalBytes} B, ` +
        `zip ${evidence.zipBytes} B, SHA-256 ${evidence.zipSha256}`,
    );
  }
  for (const demo of demos) {
    const evidence = demoEvidence[demo.id];
    console.log(
      `${demo.title}: entry ${evidence.entryBytes} B, unpacked ${evidence.totalBytes} B, ` +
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
