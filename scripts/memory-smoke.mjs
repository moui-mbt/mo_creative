#!/usr/bin/env node

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readManifestEntries, siteDir } from "./showcase-harness.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifactsDir = process.env.MO_CREATIVE_ARTIFACTS_DIR
  ? resolve(process.env.MO_CREATIVE_ARTIFACTS_DIR)
  : join(repoRoot, "artifacts");
const reportPath = join(artifactsDir, "memory-smoke.json");
const nativeOnly = process.argv.includes("--native-only");
const MEBIBYTE = 1024 * 1024;
const WASM_PAGE_BYTES = 65_536;
const TIME_BINARY = "/usr/bin/time";
const NATIVE_TEST_DIR = join(repoRoot, "_build", "native", "debug", "test");
const SOURCE_FILE = "soak_test.mbt";
const NATIVE_PACKAGES = [
  {
    id: "root",
    executableDir: NATIVE_TEST_DIR,
    executableBase: "mo_creative.blackbox_test",
    testInfo: join(NATIVE_TEST_DIR, "__blackbox_test_info.json"),
  },
  {
    id: "p5",
    executableDir: join(NATIVE_TEST_DIR, "p5"),
    executableBase: "p5.blackbox_test",
    testInfo: join(NATIVE_TEST_DIR, "p5", "__blackbox_test_info.json"),
  },
];

function fail(message) {
  throw new Error(message);
}

function writeReport(report) {
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}

function describeBytes(bytes) {
  if (bytes >= MEBIBYTE) {
    return `${(bytes / MEBIBYTE).toFixed(2)} MiB`;
  }
  return `${(bytes / 1024).toFixed(0)} KiB`;
}

function formatSpawnFailure(label, result) {
  if (result.error) {
    return `${label} failed to start: ${result.error.message}`;
  }
  const detail =
    result.stderr?.trim() || result.stdout?.trim() || "no output";
  return `${label} exited with status ${result.status}: ${detail}`;
}

function buildNativeTests() {
  for (const [label, args] of [
    ["native root test build", ["test", "--target", "native", "--build-only"]],
    [
      "native p5 test build",
      ["test", "p5", "--target", "native", "--build-only"],
    ],
  ]) {
    const result = spawnSync("moon", args, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: "pipe",
      timeout: 120_000,
    });
    if (result.error || result.status !== 0 || result.signal) {
      fail(formatSpawnFailure(label, result));
    }
  }
}

function resolveNativeExecutable(pkg) {
  for (const candidate of [
    join(pkg.executableDir, `${pkg.executableBase}.exe`),
    join(pkg.executableDir, pkg.executableBase),
  ]) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  fail(
    `native test executable is missing in ${relative(repoRoot, pkg.executableDir)}: ` +
      `${pkg.executableBase}.exe or ${pkg.executableBase}`,
  );
}

function nativeTimeSupport() {
  if (process.platform === "linux") {
    return {
      supported: true,
      platform: "linux",
      args: ["-v"],
      source: "os-peak-rss-gnu-time-kib",
    };
  }
  if (process.platform === "darwin") {
    return {
      supported: true,
      platform: "darwin",
      args: ["-l"],
      source: "os-peak-rss-bsd-time-bytes",
    };
  }
  return {
    supported: false,
    platform: process.platform,
    reason:
      "native peak RSS timing uses /usr/bin/time on Linux or macOS; " +
      `current platform is ${process.platform}`,
  };
}

function parsePeakRss(output, support) {
  if (support.platform === "linux") {
    const match = output.match(
      /Maximum resident set size \(kbytes\):\s*(\d+)/,
    );
    if (!match) {
      fail("could not parse GNU time maximum resident set size");
    }
    return Number(match[1]) * 1024;
  }
  const match = output.match(/^\s*(\d+)\s+maximum resident set size\b/m);
  if (!match) {
    fail("could not parse BSD time maximum resident set size");
  }
  return Number(match[1]);
}

function runTimed(executable, spec, support) {
  const started = process.hrtime.bigint();
  const result = spawnSync(
    TIME_BINARY,
    [...support.args, executable, spec],
    {
      cwd: repoRoot,
      encoding: "utf8",
      maxBuffer: 8 * MEBIBYTE,
      timeout: 120_000,
    },
  );
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1_000_000;
  if (result.error || result.status !== 0 || result.signal) {
    fail(
      formatSpawnFailure(`${TIME_BINARY} ${executable} ${spec}`, result),
    );
  }
  const stdout = result.stdout ?? "";
  const combined = `${stdout}\n${result.stderr ?? ""}`;
  return {
    stdout,
    peakRssBytes: parsePeakRss(combined, support),
    elapsedMs: Number(elapsedMs.toFixed(3)),
  };
}

function parseResultLines(stdout) {
  const results = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("{") || !line.endsWith("}")) {
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      fail(`could not parse native test result line: ${error.message}`);
    }
    if (parsed.type === "result") {
      results.push(parsed);
    }
  }
  return results;
}

function validateTestResult(stdout, index) {
  const results = parseResultLines(stdout);
  const result = results.find(
    item => item.file === SOURCE_FILE && item.index === index,
  );
  if (!result) {
    fail(
      `native soak test ${SOURCE_FILE}:${index} did not emit a result record`,
    );
  }
  if (typeof result.message !== "string" || result.message.length > 0) {
    fail(
      `native soak test ${SOURCE_FILE}:${index} failed: ${
        result.message || "unknown failure"
      }`,
    );
  }
}

function budgetForTest(name) {
  if (/image soak enforces the 64 MiB boundary/i.test(name)) {
    return {
      maxBytes: 80 * MEBIBYTE,
      reason:
        "one allowed 64 MiB RGBA allocation plus native runtime and allocator overhead",
    };
  }
  return {
    maxBytes: 16 * MEBIBYTE,
    reason: "bounded soak working set",
  };
}

function measureNativeRss() {
  const support = nativeTimeSupport();
  if (!support.supported) {
    return {
      available: false,
      platform: process.platform,
      reason: support.reason,
      failures: [],
      baseline: {},
      tests: [],
    };
  }
  if (!existsSync(TIME_BINARY)) {
    fail(`${TIME_BINARY} is missing; native peak RSS cannot be measured`);
  }
  buildNativeTests();
  const failures = [];
  const baseline = {};
  const tests = [];
  for (const pkg of NATIVE_PACKAGES) {
    const executable = resolveNativeExecutable(pkg);
    if (!existsSync(pkg.testInfo)) {
      fail(`native test metadata is missing: ${relative(repoRoot, pkg.testInfo)}`);
    }
    const info = JSON.parse(readFileSync(pkg.testInfo, "utf8"));
    const entries = info.tests?.[SOURCE_FILE];
    if (!Array.isArray(entries) || entries.length === 0) {
      fail(
        `${relative(repoRoot, pkg.testInfo)} has no ${SOURCE_FILE} soak tests`,
      );
    }
    const baselineRun = runTimed(executable, `${SOURCE_FILE}:0-0`, support);
    baseline[pkg.id] = {
      peakRssBytes: baselineRun.peakRssBytes,
      elapsedMs: baselineRun.elapsedMs,
    };
    for (const entry of entries.slice().sort((a, b) => a.index - b.index)) {
      const spec = `${SOURCE_FILE}:${entry.index}-${entry.index + 1}`;
      const run = runTimed(executable, spec, support);
      const budget = budgetForTest(entry.name);
      const testFailures = [];
      try {
        validateTestResult(run.stdout, entry.index);
      } catch (error) {
        testFailures.push(error.message);
      }
      if (run.peakRssBytes > budget.maxBytes) {
        testFailures.push(
          `peak RSS ${describeBytes(run.peakRssBytes)} exceeds the ` +
            `${describeBytes(budget.maxBytes)} budget`,
        );
      }
      for (const failure of testFailures) {
        failures.push(`${pkg.id} ${entry.name}: ${failure}`);
      }
      tests.push({
        package: pkg.id,
        sourceFile: SOURCE_FILE,
        index: entry.index,
        name: entry.name,
        spec,
        executable: relative(repoRoot, executable),
        peakRssBytes: run.peakRssBytes,
        incrementalPeakRssBytes: Math.max(
          0,
          run.peakRssBytes - baselineRun.peakRssBytes,
        ),
        elapsedMs: run.elapsedMs,
        budgetBytes: budget.maxBytes,
        budgetReason: budget.reason,
        passed: testFailures.length === 0,
        failures: testFailures,
      });
    }
  }
  return {
    available: true,
    platform: support.platform,
    source: support.source,
    tool: TIME_BINARY,
    timeArgs: support.args,
    baseline,
    tests,
    failures,
  };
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

function readWasmString(bytes, state) {
  const length = readU32Leb(bytes, state);
  if (state.offset + length > bytes.length) {
    fail("truncated wasm string");
  }
  const text = Buffer.from(
    bytes.subarray(state.offset, state.offset + length),
  ).toString("utf8");
  state.offset += length;
  return text;
}

function parseWasmMemoryDeclaration(bytes) {
  if (
    bytes.length < 8 ||
    bytes[0] !== 0x00 ||
    bytes[1] !== 0x61 ||
    bytes[2] !== 0x73 ||
    bytes[3] !== 0x6d ||
    bytes[4] !== 0x01 ||
    bytes[5] !== 0x00 ||
    bytes[6] !== 0x00 ||
    bytes[7] !== 0x00
  ) {
    fail("invalid wasm header");
  }
  const state = { offset: 8 };
  const memories = [];
  const exportedMemories = [];
  while (state.offset < bytes.length) {
    const sectionId = bytes[state.offset];
    state.offset += 1;
    const sectionSize = readU32Leb(bytes, state);
    const sectionEnd = state.offset + sectionSize;
    if (sectionEnd > bytes.length) {
      fail("truncated wasm section");
    }
    if (sectionId === 5) {
      const count = readU32Leb(bytes, state);
      for (let index = 0; index < count; index += 1) {
        if (state.offset >= sectionEnd) {
          fail("truncated wasm memory section");
        }
        const flags = bytes[state.offset];
        state.offset += 1;
        const hasMaximum = (flags & 0x01) !== 0;
        const minPages = readU32Leb(bytes, state);
        const maxPages = hasMaximum ? readU32Leb(bytes, state) : null;
        memories.push({
          flags,
          shared: (flags & 0x02) !== 0,
          memory64: (flags & 0x04) !== 0,
          minPages,
          maxPages,
        });
      }
    } else if (sectionId === 7) {
      const count = readU32Leb(bytes, state);
      for (let index = 0; index < count; index += 1) {
        const name = readWasmString(bytes, state);
        if (state.offset >= sectionEnd) {
          fail("truncated wasm export section");
        }
        const kind = bytes[state.offset];
        state.offset += 1;
        const index = readU32Leb(bytes, state);
        if (kind === 2) {
          exportedMemories.push({ name, index });
        }
      }
    }
    state.offset = sectionEnd;
  }
  return { memories, exportedMemories };
}

function auditWasmLinearMemory() {
  if (!existsSync(join(siteDir, "games.json"))) {
    fail(
      "_site/games.json is missing; run node scripts/build-showcase.mjs before the wasm memory audit",
    );
  }
  const { entries } = readManifestEntries();
  const failures = [];
  const modules = [];
  for (const entry of entries) {
    const wasmPath = join(
      siteDir,
      entry.path.replace(/index\.html$/, "app.wasm"),
    );
    if (!existsSync(wasmPath)) {
      failures.push(`${entry.title}: built wasm is missing at ${wasmPath}`);
      continue;
    }
    const bytes = readFileSync(wasmPath);
    try {
      const module = new WebAssembly.Module(bytes);
      const moduleExports = WebAssembly.Module.exports(module);
      const moduleImports = WebAssembly.Module.imports(module);
      const declared = parseWasmMemoryDeclaration(bytes);
      const exportedMemoryNames = moduleExports
        .filter(item => item.kind === "memory")
        .map(item => item.name);
      const declaredExportNames = declared.exportedMemories.map(
        item => item.name,
      );
      if (
        exportedMemoryNames.join(",") !== declaredExportNames.join(",")
      ) {
        fail("wasm export-section memory names disagree with WebAssembly.Module.exports");
      }
      const importedMemoryNames = moduleImports
        .filter(item => item.kind === "memory")
        .map(item => `${item.module}.${item.name}`);
      const exportedMemories = declared.exportedMemories;
      if (declared.memories.length !== 1) {
        fail(
          `wasm module declares ${declared.memories.length} memories; expected one`,
        );
      }
      if (
        exportedMemories.length !== 1 ||
        exportedMemories[0].name !== "memory" ||
        exportedMemories[0].index !== importedMemoryNames.length
      ) {
        fail(
          "wasm module must export exactly one internal memory handle named memory",
        );
      }
      const declaredMemories = declared.memories.map(memory => ({
        minPages: memory.minPages,
        maxPages: memory.maxPages,
        minBytes: memory.minPages * WASM_PAGE_BYTES,
        maxBytes:
          memory.maxPages === null
            ? null
            : memory.maxPages * WASM_PAGE_BYTES,
        shared: memory.shared,
        memory64: memory.memory64,
      }));
      modules.push({
        id: entry.id,
        title: entry.title,
        path: relative(siteDir, wasmPath),
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        importedMemoryNames,
        exportedMemoryNames,
        exportedMemories,
        declaredMemories,
        linearMemoryObservable: exportedMemoryNames.length > 0,
      });
    } catch (error) {
      failures.push(`${entry.title}: wasm memory audit failed: ${error.message}`);
    }
  }
  const allMemories = modules.flatMap(module =>
    module.declaredMemories.map(memory => ({
      minPages: memory.minPages,
      maxPages: memory.maxPages,
    })),
  );
  const summary = {
    entries: modules.length,
    expectedEntries: entries.length,
    modulesWithDeclaredMemory: modules.filter(
      module => module.declaredMemories.length > 0,
    ).length,
    modulesWithExportedMemory: modules.filter(
      module => module.linearMemoryObservable,
    ).length,
    modulesWithImportedMemory: modules.filter(
      module => module.importedMemoryNames.length > 0,
    ).length,
    declaredMemories: allMemories.length,
    allDeclaredMemoriesOnePageUnbounded:
      allMemories.length > 0 &&
      allMemories.every(
        memory => memory.minPages === 1 && memory.maxPages === null,
      ),
    allModulesExportMemoryHandle:
      modules.length === entries.length &&
      modules.every(
        module =>
          module.exportedMemoryNames.length === 1 &&
          module.exportedMemoryNames[0] === "memory",
      ),
  };
  return {
    available: true,
    source: "static-wasm-memory-section",
    summary,
    modules,
    failures,
  };
}

function main() {
  const failures = [];
  const nativeRss = measureNativeRss();
  failures.push(...nativeRss.failures);
  const wasmLinearMemory = nativeOnly ? null : auditWasmLinearMemory();
  if (wasmLinearMemory) {
    failures.push(...wasmLinearMemory.failures);
  }
  const report = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    mode: nativeOnly ? "native-only" : "native-and-wasm",
    thresholds: {
      nativePeakRssBytesDefault: 16 * MEBIBYTE,
      nativePeakRssBytesImage64MiBBoundary: 80 * MEBIBYTE,
      note:
        "Native peak RSS uses OS accounting from /usr/bin/time for each isolated soak test executable; " +
        "it is not allocator-internal profiling. Built wasm-gc modules declare one 1-page unbounded memory and " +
        "export it as a standard memory handle so browser probes can sample real linear-memory growth.",
    },
    nativeRss,
    wasmLinearMemory,
    passed: failures.length === 0,
    failures,
  };
  writeReport(report);
  console.log("Memory: native soak peak RSS");
  if (nativeRss.available) {
    for (const test of nativeRss.tests) {
      const status = test.passed ? "ok" : "FAIL";
      console.log(
        `  ${status} ${test.package}/${test.name}: ` +
          `${describeBytes(test.peakRssBytes)} peak, ` +
          `baseline ${describeBytes(nativeRss.baseline[test.package].peakRssBytes)}, ` +
          `delta ${describeBytes(test.incrementalPeakRssBytes)}, ` +
          `budget ${describeBytes(test.budgetBytes)}, ` +
          `${test.elapsedMs} ms`,
      );
    }
  } else {
    console.log(`  unavailable: ${nativeRss.reason}`);
  }
  if (wasmLinearMemory) {
    const { summary } = wasmLinearMemory;
    console.log("Memory: wasm linear memory audit");
    console.log(
      `  ${summary.entries}/${summary.expectedEntries} modules, ` +
        `${summary.declaredMemories} declared memories, ` +
        `${summary.modulesWithExportedMemory} exported-memory modules, ` +
        `${summary.modulesWithImportedMemory} imported-memory modules, ` +
        `one-page-unbounded=${summary.allDeclaredMemoriesOnePageUnbounded}, ` +
        `all-export-memory=${summary.allModulesExportMemoryHandle}`,
    );
  }
  console.log(`Memory report: ${reportPath}`);
  if (!report.passed) {
    console.error(report.failures.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log("Memory smoke passed.");
}

try {
  main();
} catch (error) {
  try {
    writeReport({
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      passed: false,
      failures: [error.message],
    });
  } catch {}
  console.error(`memory smoke failed: ${error.message}`);
  process.exit(1);
}
