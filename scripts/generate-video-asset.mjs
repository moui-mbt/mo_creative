#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(
  repoRoot,
  "examples",
  "video_player",
  "assets",
  "sample.webm",
);
const maxBytes = 300 * 1024;

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) {
    throw new Error(`${command} is required to regenerate the video asset: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${command} exited with status ${result.status}`);
  }
}

mkdirSync(dirname(output), { recursive: true });
run("ffmpeg", [
  "-y",
  "-hide_banner",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "gradients=size=480x270:rate=30:type=spiral:nb_colors=5:c0=0x030712:c1=0x0e2a5e:c2=0x167d95:c3=0x8b5cff:c4=0xff7ac8:speed=0.035:seed=20261212:duration=3.2",
  "-vf",
  "drawtext=font='DejaVu Sans':text='MO CREATIVE':fontcolor=white@0.92:fontsize=40:x=(w-text_w)/2:y=(h-text_h)/2-24:shadowcolor=black@0.55:shadowx=2:shadowy=2,drawtext=font='DejaVu Sans':text='HOST VIDEO  /  RGBA FRAMES':fontcolor=0x9ff4ff@0.95:fontsize=16:x=(w-text_w)/2:y=(h-text_h)/2+32:shadowcolor=black@0.55:shadowx=1:shadowy=1",
  "-t",
  "3.2",
  "-map_metadata",
  "-1",
  "-c:v",
  "libvpx-vp9",
  "-b:v",
  "0",
  "-crf",
  "36",
  "-row-mt",
  "1",
  "-pix_fmt",
  "yuv420p",
  "-an",
  "-cues_to_front",
  "1",
  output,
]);

const bytes = statSync(output).size;
if (bytes > maxBytes) {
  throw new Error(
    `generated video is ${bytes} bytes, above the ${maxBytes} byte budget`,
  );
}

console.log(`Generated ${output}`);
console.log(`Size: ${bytes} bytes (budget ${maxBytes} bytes)`);
console.log("Codec: VP9 WebM, 480x270, 30 fps, 3.2 s, no audio");
