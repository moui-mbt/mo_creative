#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packages = [
  ["moon_runner", "Moon Runner"],
  ["star_merge", "Star Merge"],
  ["meteor_break", "Meteor Break"],
  ["moon_snake", "Moon Snake"],
  ["generative_orbit", "Generative Orbit"],
  ["particle_type", "Particle Type"],
  ["frame_player", "Host Frame Player"],
  ["video_player", "Video Player"],
  ["image_playground", "Image Playground"],
  ["typography_playground", "Typography Playground"],
  ["audio_reactive", "Audio Reactive Visualizer"],
  ["p5_playground", "P5 Playground"],
  ["platformer_lab", "Platformer Lab"],
  ["yiren_autochess", "Yiren Autochess"],
];

function fail(message) {
  throw new Error(message);
}

for (const [example, title] of packages) {
  const script = join(repoRoot, "examples", example, "package-toy.mjs");
  if (!existsSync(script)) {
    fail(`${title} packager is missing: ${script}`);
  }
  const result = spawnSync(process.execPath, [script], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (result.error) {
    fail(`${title} packager failed to start: ${result.error.message}`);
  }
  if (result.status !== 0) {
    fail(`${title} packager exited with status ${result.status}`);
  }
}

console.log(`Packaged ${packages.length} Mo Creative Toys.`);
