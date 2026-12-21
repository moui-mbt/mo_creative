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

function readU32Leb(bytes, state) {
  let result = 0;
  let shift = 0;
  for (let count = 0; count < 5; count += 1) {
    if (state.offset >= bytes.length) {
      fail("truncated wasm LEB128 value");
    }
    const byte = bytes[state.offset];
    state.offset += 1;
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return result >>> 0;
    }
    shift += 7;
  }
  fail("invalid wasm LEB128 value");
}

function encodeU32Leb(value) {
  let remaining = value >>> 0;
  const bytes = [];
  do {
    let byte = remaining & 0x7f;
    remaining >>>= 7;
    if (remaining !== 0) {
      byte |= 0x80;
    }
    bytes.push(byte);
  } while (remaining !== 0);
  return Buffer.from(bytes);
}

function splitWasmSections(bytes) {
  const header = Buffer.from([
    0x00,
    0x61,
    0x73,
    0x6d,
    0x01,
    0x00,
    0x00,
    0x00,
  ]);
  if (bytes.length < header.length || !bytes.subarray(0, 8).equals(header)) {
    fail("wasm module has an invalid header");
  }
  const sections = [];
  let offset = 8;
  while (offset < bytes.length) {
    const id = bytes[offset];
    offset += 1;
    const state = { offset };
    const size = readU32Leb(bytes, state);
    const payloadStart = state.offset;
    const payloadEnd = payloadStart + size;
    if (payloadEnd > bytes.length) {
      fail("wasm module has a truncated section");
    }
    sections.push({
      id,
      payload: bytes.subarray(payloadStart, payloadEnd),
    });
    offset = payloadEnd;
  }
  return sections;
}

/**
 * MoonBit wasm-gc output declares one internal linear memory but does not
 * expose a handle for it. Add the standard `memory` export so browser probes
 * can measure real linear-memory growth without changing the Toy ABI.
 */
export function addWasmMemoryExport(bytes) {
  const sections = splitWasmSections(bytes);
  const originalModule = new WebAssembly.Module(bytes);
  const originalExports = WebAssembly.Module.exports(originalModule);
  const importedMemoryCount = WebAssembly.Module.imports(originalModule).filter(
    item => item.kind === "memory",
  ).length;
  if (originalExports.some(item => item.name === "memory")) {
    fail("wasm module already has an export named memory");
  }
  const memorySections = sections.filter(section => section.id === 5);
  if (memorySections.length !== 1) {
    fail(
      `wasm module has ${memorySections.length} memory sections; expected one`,
    );
  }
  const memoryState = { offset: 0 };
  const declaredMemories = readU32Leb(memorySections[0].payload, memoryState);
  if (declaredMemories !== 1) {
    fail(
      `wasm memory section declares ${declaredMemories} memories; expected one`,
    );
  }

  const exportEntry = Buffer.concat([
    Buffer.from([6]),
    Buffer.from("memory"),
    Buffer.from([0x02]),
    encodeU32Leb(importedMemoryCount),
  ]);
  const exportSections = sections.filter(section => section.id === 7);
  if (exportSections.length > 1) {
    fail("wasm module has multiple export sections");
  }
  if (exportSections.length === 1) {
    const exportSection = exportSections[0];
    const exportState = { offset: 0 };
    const exportCount = readU32Leb(exportSection.payload, exportState);
    const countLength = exportState.offset;
    exportSection.payload = Buffer.concat([
      encodeU32Leb(exportCount + 1),
      exportSection.payload.subarray(countLength),
      exportEntry,
    ]);
  } else {
    const exportSection = {
      id: 7,
      payload: Buffer.concat([encodeU32Leb(1), exportEntry]),
    };
    const insertAt = sections.findIndex(
      section => section.id !== 0 && section.id > 7,
    );
    if (insertAt === -1) {
      sections.push(exportSection);
    } else {
      sections.splice(insertAt, 0, exportSection);
    }
  }

  const chunks = [Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00])];
  for (const section of sections) {
    chunks.push(
      Buffer.from([section.id]),
      encodeU32Leb(section.payload.length),
      section.payload,
    );
  }
  const rewritten = Buffer.concat(chunks);
  const module = new WebAssembly.Module(rewritten);
  const memoryExports = WebAssembly.Module.exports(module).filter(
    item => item.kind === "memory" && item.name === "memory",
  );
  if (memoryExports.length !== 1) {
    fail("rewritten wasm module did not expose a memory export named memory");
  }
  return rewritten;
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
  const appWasmBytes = addWasmMemoryExport(readFileSync(wasmCandidates[0]));

  rmSync(artifactBase, { recursive: true, force: true });
  rmSync(`${artifactBase}.zip`, { force: true });
  mkdirSync(artifactBase, { recursive: true });
  for (const [name, source] of files) {
    if (!existsSync(source)) {
      fail(`missing package input: ${source}`);
    }
    const target = join(artifactBase, name);
    mkdirSync(dirname(target), { recursive: true });
    if (name === "app.wasm") {
      writeFileSync(target, appWasmBytes);
    } else {
      copyFileSync(source, target);
    }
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
      wasmMemoryExport: true,
    },
    wasmModule: {
      memoryExportName: "memory",
      bytes: appWasmBytes.length,
      sha256: createHash("sha256").update(appWasmBytes).digest("hex"),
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
