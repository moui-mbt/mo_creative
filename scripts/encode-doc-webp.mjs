#!/usr/bin/env node

import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const imagesDir = join(repoRoot, "docs", "images");
const names = readdirSync(imagesDir)
  .filter(name => name.endsWith(".png"))
  .map(name => name.slice(0, -4))
  .sort();
if (names.length === 0) {
  throw new Error("no PNG screenshots were found in docs/images");
}

const ffmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
if (ffmpeg.error || ffmpeg.status !== 0) {
  throw new Error(
    "ffmpeg is required to encode WebP screenshots; install it and rerun npm run images:webp",
  );
}

for (const name of names) {
  const source = join(imagesDir, `${name}.png`);
  const target = join(imagesDir, `${name}.webp`);
  if (!existsSync(source)) {
    throw new Error(`screenshot source is missing: docs/images/${name}.png`);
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
