#!/usr/bin/env node

import { createHash } from "node:crypto";
import {
  copyFileSync,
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
import { unzipSync, zipSync } from "fflate";
import { ASSET_BUDGETS, assetContractForPath } from "./asset-contract.mjs";

export const repoRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const artifactsDir = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR)
  : join(repoRoot, "artifacts");

const megaByte = 1024 * 1024;
const zipEntryMtime = new Date(1980, 0, 1, 0, 0, 0);
const allowedExtensions = new Set([
  ".html",
  ".css",
  ".js",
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
const forbiddenSegments = new Set([
  ".git",
  "node_modules",
  "source-map",
  ".map",
]);
const officialToySdkUrls = new Set([
  "//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js",
  "https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js",
]);

function isOfficialToySdkUrl(reference) {
  return officialToySdkUrls.has(reference);
}

function fail(message) {
  throw new Error(message);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repoRoot,
    encoding: "utf8",
    stdio: options.capture ? "pipe" : "inherit",
  });
  if (result.error) {
    fail(`${command} failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    const detail = result.stderr?.trim() || result.stdout?.trim() || "no output";
    fail(`${command} ${args.join(" ")} failed: ${detail}`);
  }
  return result.stdout ?? "";
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function findBuiltWasm(dir, fileName) {
  if (!existsSync(dir)) {
    return [];
  }
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...findBuiltWasm(path, fileName));
    } else if (entry.name === fileName) {
      found.push(path);
    }
  }
  return found;
}

function validateHtml(fileName, text, packageDir) {
  if (/<iframe\b/i.test(text)) {
    fail(`${fileName}: iframe embedding is not allowed`);
  }
  for (const match of text.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/gi)) {
    const target = match[1];
    if (
      target.startsWith("#") ||
      target.startsWith("data:") ||
      target.startsWith("mailto:") ||
      target.startsWith("tel:")
    ) {
      continue;
    }
    if (/^(?:https?:)?\/\//i.test(target)) {
      if (isOfficialToySdkUrl(target)) {
        continue;
      }
      fail(`${fileName}: external URL is not allowed: ${target}`);
    }
    if (target.startsWith("/")) {
      fail(`${fileName}: absolute asset path is not allowed: ${target}`);
    }
    const local = target.replace(/^\.\//, "");
    if (!existsSync(join(packageDir, local))) {
      fail(`${fileName}: referenced asset is missing: ${target}`);
    }
  }
}

function validateJsImports(fileName, text, packageDir) {
  for (const match of text.matchAll(
    /(?:from\s+|import\s*\()\s*["']([^"']+)["']/g,
  )) {
    const target = match[1];
    if (
      target.startsWith("#") ||
      /^(?:data|mailto|tel|javascript):/i.test(target)
    ) {
      continue;
    }
    if (/^(?:https?:)?\/\//i.test(target) || target.startsWith("/")) {
      fail(`${fileName}: non-local module import is not allowed: ${target}`);
    }
    const local = target.replace(/^\.\//, "");
    if (!existsSync(join(packageDir, local))) {
      fail(`${fileName}: referenced module is missing: ${target}`);
    }
  }
}

function validateTextAssets(packageDir, names) {
  for (const name of names) {
    if (!/\.(?:html|css|js)$/i.test(name)) {
      continue;
    }
    const text = readFileSync(join(packageDir, name), "utf8");
    if (name.endsWith(".html")) {
      validateHtml(name, text, packageDir);
    }
    if (name.endsWith(".js")) {
      validateJsImports(name, text, packageDir);
    }
    if (/(?:src|href)\s*=\s*["']\//i.test(text) || /url\(\s*["']?\//i.test(text)) {
      fail(`${name}: absolute asset path is not allowed`);
    }
    if (/\bfetch\(\s*["']\//.test(text)) {
      fail(`${name}: absolute fetch path is not allowed`);
    }
    for (const match of text.matchAll(/https?:\/\/[^\s"'<>]+/gi)) {
      if (!isOfficialToySdkUrl(match[0])) {
        fail(
          `${name}: external runtime dependency is not allowed: ${match[0]}`,
        );
      }
    }
  }
}

function validateZip(packageDir, packageZip, names) {
  const entries = [];
  const unzipped = unzipSync(readFileSync(packageZip), {
    filter(file) {
      if (file.mtime?.getTime() !== zipEntryMtime.getTime()) {
        fail(
          `${file.name}: zip entry timestamp is not fixed at 1980-01-01 00:00:00`,
        );
      }
      entries.push({ name: file.name.trim(), rawName: file.name });
      return true;
    },
  });
  const listing = entries.map(entry => entry.name);
  const expected = [...names].sort();
  const actual = [...listing].sort();
  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    fail(
      `zip entries do not match the staged files: expected ${expected.join(", ")}, got ${actual.join(", ")}`,
    );
  }
  if (
    listing.some(
      name =>
        name.startsWith("/") ||
        name.includes("\\") ||
        name.split("/").includes(".."),
    )
  ) {
    fail("zip entries must be relative paths without traversal");
  }
  if (!listing.includes("index.html")) {
    fail("index.html must be at the zip root");
  }
  const assets = [];
  for (const entry of entries) {
    const name = entry.name;
    const packaged = Buffer.from(unzipped[entry.rawName]);
    const staged = readFileSync(join(packageDir, name));
    if (!packaged.equals(staged)) {
      fail(`${name}: zip contents do not match the staged file`);
    }
    const segments = name.split(/[\\/]/);
    if (segments.some(segment => forbiddenSegments.has(segment))) {
      fail(`forbidden file in package: ${name}`);
    }
    const extension = extname(name).toLowerCase();
    if (!allowedExtensions.has(extension) || extension === ".map") {
      fail(`extension is not whitelisted: ${name}`);
    }
    const contract = assetContractForPath(name);
    if (contract) {
      const path = join(packageDir, name);
      const bytes = statSync(path).size;
      if (bytes > contract.maxBytes) {
        fail(
          `asset ${name} is ${bytes} bytes; the ${contract.kind} limit is ${contract.maxBytes} bytes`,
        );
      }
      assets.push({
        path: name,
        bytes,
        sha256: sha256(path),
        kind: contract.kind,
        mediaType: contract.mediaType,
        maxBytes: contract.maxBytes,
      });
    }
  }
  const indexPath = join(packageDir, "index.html");
  const indexSize = statSync(indexPath).size;
  if (indexSize > megaByte) {
    fail(`index.html is ${indexSize} bytes; the limit is ${megaByte}`);
  }
  const unpackedBytes = names.reduce(
    (total, name) => total + statSync(join(packageDir, name)).size,
    0,
  );
  if (unpackedBytes > 50 * megaByte) {
    fail(`package contents are ${unpackedBytes} bytes; the limit is 50 MiB`);
  }
  const zipBytes = statSync(packageZip).size;
  if (zipBytes > 50 * megaByte) {
    fail(`zip is ${zipBytes} bytes; the limit is 50 MiB`);
  }
  assets.sort((left, right) => left.path.localeCompare(right.path));
  return { indexSize, unpackedBytes, zipBytes, assets };
}

/**
 * Build, stage, validate, and zip one example Toy.
 *
 * Every example exposes a `toy_wasm` foreign library package, so the wasm
 * output is scoped under its example directory. Keeping the lookup scoped is
 * important once more than one Toy exists in the repository.
 */
export function packageToy({
  example,
  slug,
  title,
  extraSourceFiles = [],
  styleSheet = "",
}) {
  const moduleDir = join(repoRoot, "examples", example);
  const sourceDir = join(moduleDir, "toy_source");
  const wasmPackage = `examples/${example}/toy_wasm`;
  const artifactBase = join(artifactsDir, `${slug}-toy`);
  const artifactReport = join(
    artifactsDir,
    `${slug}-toy-package.json`,
  );
  const buildDir = join(
    repoRoot,
    "_build/wasm-gc/release/build",
    wasmPackage,
  );

  run("moon", ["build", wasmPackage, "--target", "wasm-gc", "--release"]);

  const wasmCandidates = findBuiltWasm(buildDir, "toy_wasm.wasm");
  if (wasmCandidates.length !== 1) {
    fail(
      wasmCandidates.length === 0
        ? `wasm build did not produce toy_wasm.wasm under ${buildDir}`
        : `wasm build produced multiple toy_wasm.wasm candidates: ${wasmCandidates.join(", ")}`,
    );
  }

  const files = [
    ["index.html", join(sourceDir, "index.html")],
    [
      "style.css",
      styleSheet ? join(repoRoot, styleSheet) : join(sourceDir, "style.css"),
    ],
    ["toy.js", join(sourceDir, "toy.js")],
    ["runtime.js", join(repoRoot, "examples/browser_canvas/runtime.js")],
    ["favicon.svg", join(sourceDir, "favicon.svg")],
    ...extraSourceFiles.map(([name, source]) => [name, join(repoRoot, source)]),
    ["app.wasm", wasmCandidates[0]],
  ];
  const names = files.map(([name]) => name);

  rmSync(artifactBase, { recursive: true, force: true });
  rmSync(`${artifactBase}.zip`, { force: true });
  mkdirSync(artifactBase, { recursive: true });
  for (const [name, source] of files) {
    if (!existsSync(source)) {
      fail(`missing package input: ${source}`);
    }
    const target = join(artifactBase, name);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
  }

  validateTextAssets(artifactBase, names);
  const archive = {};
  for (const name of names) {
    archive[name] = readFileSync(join(artifactBase, name));
  }
  writeFileSync(
    `${artifactBase}.zip`,
    Buffer.from(zipSync(archive, { level: 6, mtime: zipEntryMtime })),
  );
  const sizes = validateZip(artifactBase, `${artifactBase}.zip`, names);
  const report = {
    product: "Mo Creative",
    game: title,
    package: relative(repoRoot, `${artifactBase}.zip`),
    entries: names,
    assets: sizes.assets,
    indexBytes: sizes.indexSize,
    unpackedBytes: sizes.unpackedBytes,
    zipBytes: sizes.zipBytes,
    sha256: sha256(`${artifactBase}.zip`),
    limits: {
      indexBytes: megaByte,
      packageBytes: 50 * megaByte,
      assetBudgets: ASSET_BUDGETS,
    },
    verified: {
      indexAtZipRoot: true,
      relativeAssetPaths: true,
      externalRuntimeDependencies: "official-toy-sdk-only",
      officialToySdk: true,
      iframeEmbedding: false,
      whitelistedExtensions: true,
      sourceMaps: false,
      byteLimits: true,
      assetBudgets: true,
      zipContentsMatchStagedFiles: true,
      deterministicZipTimestamp: true,
    },
  };
  writeFileSync(artifactReport, `${JSON.stringify(report, null, 2)}\n`);

  console.log(`Toy package: ${artifactBase}.zip`);
  console.log(`Entries: ${names.join(", ")}`);
  console.log(
    `Sizes: index ${sizes.indexSize} B, unpacked ${sizes.unpackedBytes} B, zip ${sizes.zipBytes} B`,
  );
  console.log(`Report: ${artifactReport}`);
  console.log(`SHA-256: ${report.sha256}`);
  return report;
}
