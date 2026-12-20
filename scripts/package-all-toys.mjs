#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { artifactsDir } from "./package-toy-lib.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packages = [
  ["moon_runner", "Moon Runner", "moon-runner"],
  ["star_merge", "Star Merge", "star-merge"],
  ["meteor_break", "Meteor Break", "meteor-break"],
  ["moon_snake", "Moon Snake", "moon-snake"],
  ["generative_orbit", "Generative Orbit", "generative-orbit"],
  ["particle_type", "Particle Type", "particle-type"],
  ["frame_player", "Host Frame Player", "frame-player"],
  ["video_player", "Video Player", "video-player"],
  ["image_playground", "Image Playground", "image-playground"],
  ["typography_playground", "Typography Playground", "typography-playground"],
  ["audio_reactive", "Audio Reactive Visualizer", "audio-reactive-visualizer"],
  ["p5_playground", "P5 Playground", "p5-playground"],
  ["platformer_lab", "Platformer Lab", "platformer-lab"],
  ["yiren_autochess", "Yiren Autochess", "yiren-autochess"],
];

function fail(message) {
  throw new Error(message);
}

function packageOnce(stdio) {
  for (const [example, title] of packages) {
    const script = join(repoRoot, "examples", example, "package-toy.mjs");
    if (!existsSync(script)) {
      fail(`${title} packager is missing: ${script}`);
    }
    const result = spawnSync(process.execPath, [script], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio,
    });
    if (result.error) {
      fail(`${title} packager failed to start: ${result.error.message}`);
    }
    if (result.status !== 0) {
      const detail =
        result.stderr?.trim() || result.stdout?.trim() || "no output";
      fail(`${title} packager exited with status ${result.status}: ${detail}`);
    }
  }
  const outputs = {};
  for (const [, title, slug] of packages) {
    const zipPath = join(artifactsDir, `${slug}-toy.zip`);
    const reportPath = join(artifactsDir, `${slug}-toy-package.json`);
    if (!existsSync(zipPath) || !existsSync(reportPath)) {
      fail(`${title} packager did not write ${zipPath} and ${reportPath}`);
    }
    outputs[slug] = {
      title,
      zipBytes: readFileSync(zipPath),
      reportText: readFileSync(reportPath, "utf8"),
    };
  }
  return outputs;
}

const firstRun = packageOnce("inherit");
const secondRun = packageOnce("pipe");
for (const [, title, slug] of packages) {
  if (!firstRun[slug].zipBytes.equals(secondRun[slug].zipBytes)) {
    fail(`${title}: zip bytes changed across packaging runs`);
  }
  if (firstRun[slug].reportText !== secondRun[slug].reportText) {
    fail(`${title}: package report changed across packaging runs`);
  }
}

console.log(`Packaged ${packages.length} Mo Creative Toys reproducibly.`);
