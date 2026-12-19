#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(repoRoot, "showcase", "index.html"), "utf8");
const names = new Set();
for (const match of html.matchAll(
  /data-poster-src="\.\/images\/([A-Za-z0-9._-]+)\.png"/g,
)) {
  names.add(match[1]);
}

if (names.size === 0) {
  throw new Error("no poster PNG references were found in showcase/index.html");
}

const ffmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
if (ffmpeg.error || ffmpeg.status !== 0) {
  throw new Error(
    "ffmpeg is required to encode WebP posters; install it and rerun npm run posters:webp",
  );
}

for (const name of [...names].sort()) {
  const source = join(repoRoot, "docs", "images", `${name}.png`);
  const target = join(repoRoot, "docs", "images", `${name}.webp`);
  if (!existsSync(source)) {
    throw new Error(`poster source is missing: docs/images/${name}.png`);
  }
  const result = spawnSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-i",
      source,
      "-c:v",
      "libwebp",
      "-quality",
      "84",
      "-compression_level",
      "6",
      target,
    ],
    { stdio: "inherit" },
  );
  if (result.error || result.status !== 0) {
    throw new Error(`failed to encode docs/images/${name}.webp`);
  }
  console.log(`encoded docs/images/${name}.webp`);
}
