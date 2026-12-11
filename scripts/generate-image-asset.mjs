#!/usr/bin/env node

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = join(
  repoRoot,
  "examples/image_playground/assets/sample.png",
);

const pageHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; background: #061226; }
      canvas { display: block; width: 640px; height: 360px; }
    </style>
  </head>
  <body>
    <canvas id="art" width="640" height="360"></canvas>
    <script>
      const canvas = document.querySelector("#art");
      const ctx = canvas.getContext("2d", { alpha: false });
      const width = canvas.width;
      const height = canvas.height;

      let seed = 0x9e3779b9;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const background = ctx.createLinearGradient(0, 0, width, height);
      background.addColorStop(0, "#07162e");
      background.addColorStop(0.48, "#0b3142");
      background.addColorStop(1, "#381b2c");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);

      const glow = ctx.createRadialGradient(462, 126, 16, 462, 126, 220);
      glow.addColorStop(0, "rgba(255, 190, 109, 0.34)");
      glow.addColorStop(0.5, "rgba(119, 220, 255, 0.08)");
      glow.addColorStop(1, "rgba(5, 12, 28, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = "#8ae8ff";
      ctx.lineWidth = 1;
      for (let x = 32; x < width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
        ctx.stroke();
      }
      for (let y = 24; y < height; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
        ctx.stroke();
      }
      ctx.restore();

      for (let index = 0; index < 48; index += 1) {
        const x = 18 + random() * (width - 36);
        const y = 12 + random() * 230;
        const radius = 0.35 + random() * 1.45;
        ctx.globalAlpha = 0.25 + random() * 0.65;
        ctx.fillStyle = index % 7 === 0 ? "#ffd59c" : "#b7f4ff";
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(458, 132);
      ctx.rotate(-0.2);
      ctx.strokeStyle = "rgba(255, 222, 171, 0.62)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 158, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(122, 233, 255, 0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 194, 66, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      const planet = ctx.createRadialGradient(432, 96, 14, 458, 132, 104);
      planet.addColorStop(0, "#fff3cf");
      planet.addColorStop(0.22, "#ffd398");
      planet.addColorStop(0.58, "#d97855");
      planet.addColorStop(0.82, "#763a55");
      planet.addColorStop(1, "#241834");
      ctx.fillStyle = planet;
      ctx.beginPath();
      ctx.arc(458, 132, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 214, 161, 0.34)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#052436";
      ctx.beginPath();
      ctx.arc(492, 172, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const triangle = (x, y, size, rotation, fill) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.86, size * 0.68);
        ctx.lineTo(-size * 0.86, size * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      triangle(78, 262, 30, 0.18, "rgba(119, 232, 255, 0.48)");
      triangle(558, 286, 22, -0.45, "rgba(255, 194, 118, 0.48)");
      triangle(318, 78, 16, 0.84, "rgba(193, 154, 255, 0.54)");

      ctx.save();
      ctx.strokeStyle = "rgba(129, 238, 255, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(104, 120, 46, 0.2, Math.PI * 1.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(104, 120, 28, -0.4, Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "rgba(7, 18, 38, 0.72)";
      ctx.fillRect(42, 42, 286, 164);
      ctx.strokeStyle = "rgba(146, 235, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(42.5, 42.5, 285, 163);

      ctx.fillStyle = "#8feaff";
      ctx.font = "700 13px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("MO CREATIVE / P3.2", 64, 74);

      ctx.fillStyle = "#f5fbff";
      ctx.font = "800 58px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.fillText("IMAGE", 62, 138);
      ctx.fillStyle = "#ffd8a1";
      ctx.fillText("PLAYGROUND", 62, 189);

      ctx.fillStyle = "#a9bdd8";
      ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("HOST DECODE  →  RGBA8  →  CPU FILTER", 64, 230);
      ctx.fillStyle = "rgba(169, 189, 216, 0.72)";
      ctx.fillText("640 × 360  /  PNG + JPEG  /  NO MOONBIT DECODER", 64, 250);

      const swatches = ["#79e6ff", "#ffd8a1", "#ff8f70", "#c19aff", "#91f7c4"];
      swatches.forEach((color, index) => {
        ctx.fillStyle = color;
        ctx.fillRect(486 + index * 24, 312, 16, 16);
      });

      ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

      ctx.fillStyle = "rgba(7, 18, 38, 0.8)";
      ctx.fillRect(414, 300, 60, 26);
      ctx.fillStyle = "#91f7c4";
      ctx.font = "700 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("RGBA", 426, 317);
    </script>
  </body>
</html>`;

const crcTable = new Int32Array(256);
for (let index = 0; index < 256; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  crcTable[index] = value;
}

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const payload = Buffer.concat([typeBytes, data]);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  payload.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(payload), 8 + data.length);
  return chunk;
}

function buildHistogram(rgba) {
  const histogram = new Map();
  for (let offset = 0; offset < rgba.length; offset += 4) {
    const key = (rgba[offset] << 16) | (rgba[offset + 1] << 8) | rgba[offset + 2];
    const entry = histogram.get(key);
    if (entry) {
      entry.count += 1;
    } else {
      histogram.set(key, {
        key,
        r: rgba[offset],
        g: rgba[offset + 1],
        b: rgba[offset + 2],
        count: 1,
      });
    }
  }
  return [...histogram.values()];
}

function boxRange(box) {
  let minR = 255;
  let minG = 255;
  let minB = 255;
  let maxR = 0;
  let maxG = 0;
  let maxB = 0;
  for (const color of box.colors) {
    minR = Math.min(minR, color.r);
    minG = Math.min(minG, color.g);
    minB = Math.min(minB, color.b);
    maxR = Math.max(maxR, color.r);
    maxG = Math.max(maxG, color.g);
    maxB = Math.max(maxB, color.b);
  }
  const ranges = [maxR - minR, maxG - minG, maxB - minB];
  const channel = ranges.indexOf(Math.max(...ranges));
  return { channel, range: ranges[channel], count: box.count };
}

function splitBox(box) {
  const { channel } = boxRange(box);
  const field = ["r", "g", "b"][channel];
  const sorted = box.colors.slice().sort((a, b) => a[field] - b[field]);
  const midpoint = box.count / 2;
  let accumulated = 0;
  let splitIndex = 1;
  for (let index = 0; index < sorted.length - 1; index += 1) {
    accumulated += sorted[index].count;
    if (accumulated >= midpoint) {
      splitIndex = index + 1;
      break;
    }
  }
  const left = sorted.slice(0, splitIndex);
  const right = sorted.slice(splitIndex);
  if (left.length === 0 || right.length === 0) {
    return null;
  }
  const makeBox = colors => ({
    colors,
    count: colors.reduce((sum, color) => sum + color.count, 0),
  });
  return [makeBox(left), makeBox(right)];
}

function medianCut(histogram, maximumColors) {
  const boxes = [
    {
      colors: histogram,
      count: histogram.reduce((sum, color) => sum + color.count, 0),
    },
  ];
  while (boxes.length < maximumColors) {
    let candidateIndex = -1;
    let candidateScore = -1;
    for (const [index, box] of boxes.entries()) {
      if (box.colors.length < 2) {
        continue;
      }
      const { range, count } = boxRange(box);
      const score = range * Math.log2(count + 2);
      if (score > candidateScore) {
        candidateScore = score;
        candidateIndex = index;
      }
    }
    if (candidateIndex < 0) {
      break;
    }
    const split = splitBox(boxes[candidateIndex]);
    if (!split) {
      break;
    }
    boxes.splice(candidateIndex, 1, ...split);
  }
  return boxes.map(box => {
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (const color of box.colors) {
      r += color.r * color.count;
      g += color.g * color.count;
      b += color.b * color.count;
      count += color.count;
    }
    return [
      Math.round(r / count),
      Math.round(g / count),
      Math.round(b / count),
    ];
  });
}

function quantize(rgba) {
  const histogram = buildHistogram(rgba);
  const palette = medianCut(histogram, 256);
  const cache = new Map();
  const indices = new Uint8Array(rgba.length / 4);
  for (let pixel = 0; pixel < indices.length; pixel += 1) {
    const offset = pixel * 4;
    const key = rgba[offset] << 16 | rgba[offset + 1] << 8 | rgba[offset + 2];
    let index = cache.get(key);
    if (index === undefined) {
      const r = rgba[offset];
      const g = rgba[offset + 1];
      const b = rgba[offset + 2];
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let entry = 0; entry < palette.length; entry += 1) {
        const [pr, pg, pb] = palette[entry];
        const distance =
          (r - pr) * (r - pr) +
          (g - pg) * (g - pg) +
          (b - pb) * (b - pb);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = entry;
        }
      }
      index = best;
      cache.set(key, index);
    }
    indices[pixel] = index;
  }
  return { palette, indices };
}

function writeIndexedPng(path, width, height, palette, indices) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 3;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const paletteBytes = Buffer.alloc(palette.length * 3);
  palette.forEach(([r, g, b], index) => {
    paletteBytes[index * 3] = r;
    paletteBytes[index * 3 + 1] = g;
    paletteBytes[index * 3 + 2] = b;
  });
  const rowBytes = width + 1;
  const scanlines = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y += 1) {
    scanlines[y * rowBytes] = 0;
    scanlines.set(
      indices.subarray(y * width, (y + 1) * width),
      y * rowBytes + 1,
    );
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("PLTE", paletteBytes),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
  return png.length;
}

async function main() {
  mkdirSync(dirname(outputPath), { recursive: true });
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--force-color-profile=srgb"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 640, height: 360 },
      deviceScaleFactor: 1,
    });
    await page.setContent(pageHtml, { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const rgba = Buffer.from(
      await page.evaluate(() => {
        const source = document.querySelector("#art");
        const context = source.getContext("2d");
        const data = context.getImageData(0, 0, source.width, source.height).data;
        let binary = "";
        for (let offset = 0; offset < data.length; offset += 8192) {
          binary += String.fromCharCode(
            ...data.subarray(offset, Math.min(data.length, offset + 8192)),
          );
        }
        return btoa(binary);
      }),
      "base64",
    );
    const { palette, indices } = quantize(rgba);
    const bytes = writeIndexedPng(outputPath, 640, 360, palette, indices);
    console.log(`Palette: ${palette.length} colors, ${bytes} bytes`);
  } finally {
    await browser.close();
  }
  console.log(`Generated ${outputPath}`);
}

main().catch(error => {
  console.error(`image asset generation failed: ${error.message}`);
  process.exit(1);
});
