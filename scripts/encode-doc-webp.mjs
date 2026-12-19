#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const imagesDir = join(repoRoot, "docs", "images");
const showcaseHtml = readFileSync(
  join(repoRoot, "showcase", "index.html"),
  "utf8",
);
const names = readdirSync(imagesDir)
  .filter(name => name.endsWith(".png"))
  .map(name => name.slice(0, -4))
  .sort();
if (names.length === 0) {
  throw new Error("no PNG screenshots were found in docs/images");
}

const posterNames = [
  ...new Set(
    [
      ...showcaseHtml.matchAll(
        /data-poster-src="\.\/images\/([^"]+)\.webp"/g,
      ),
    ].map(match => match[1]),
  ),
].sort();
if (posterNames.length === 0) {
  throw new Error("no deferred poster sources were found in showcase/index.html");
}
for (const name of posterNames) {
  if (!names.includes(name)) {
    throw new Error(`poster source is missing: docs/images/${name}.png`);
  }
}
const posterWidths = [640, 960];

const ffmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
if (ffmpeg.error || ffmpeg.status !== 0) {
  throw new Error(
    "ffmpeg is required to encode WebP screenshots; install it and rerun npm run images:webp",
  );
}

function encode(source, target, width) {
  const args = ["-loglevel", "error", "-y", "-i", source];
  if (width !== undefined) {
    args.push("-vf", `scale=${width}:-2:flags=lanczos`);
  }
  args.push(
    "-c:v",
    "libwebp",
    "-quality",
    "84",
    "-compression_level",
    "6",
    target,
  );
  const result = spawnSync(
    "ffmpeg",
    args,
    { stdio: "inherit" },
  );
  if (result.error || result.status !== 0) {
    throw new Error(`failed to encode ${relative(repoRoot, target)}`);
  }
  console.log(`encoded ${relative(repoRoot, target)}`);
}

for (const name of names) {
  const source = join(imagesDir, `${name}.png`);
  if (!existsSync(source)) {
    throw new Error(`screenshot source is missing: docs/images/${name}.png`);
  }
  encode(source, join(imagesDir, `${name}.webp`));
}

for (const name of posterNames) {
  const source = join(imagesDir, `${name}.png`);
  for (const width of posterWidths) {
    encode(source, join(imagesDir, `${name}-${width}.webp`), width);
  }
}
