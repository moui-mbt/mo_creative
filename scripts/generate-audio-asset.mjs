#!/usr/bin/env node

import { createHash } from "node:crypto";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(
  repoRoot,
  "examples",
  "audio_reactive",
  "assets",
  "sample.wav",
);
const maxBytes = 320 * 1024;

const SAMPLE_RATE = 44100;
const DURATION_SECONDS = 2;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const FRAMES = SAMPLE_RATE * DURATION_SECONDS;
const DATA_BYTES = FRAMES * CHANNELS * (BITS_PER_SAMPLE / 8);
const TAU = Math.PI * 2;

const SYNTH_HZ = [
  55, 82.5, 110, 220, 275, 330, 660, 880, 1320,
];
for (const frequency of SYNTH_HZ) {
  if (frequency % 0.5 !== 0) {
    throw new Error(`${frequency} Hz is not an exact cycle in the loop`);
  }
}

let seed = 0x51f15e;
let previousNoise = 0;

function nextNoise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed / 4294967296) * 2 - 1;
}

function triangle(phase) {
  const fractional = phase - Math.floor(phase + 0.5);
  return -1 + 4 * Math.abs(fractional);
}

function square(phase) {
  const fractional = phase - Math.floor(phase);
  return fractional < 0.5 ? 1 : -1;
}

function synthesize(seconds) {
  const beatPhase = seconds % 0.5;
  const eighthPhase = seconds % 0.25;
  const beatIndex = Math.floor(seconds / 0.5) % 4;
  const kickEnvelope = Math.exp(-beatPhase / 0.095);
  const eighthEnvelope = Math.exp(-eighthPhase / 0.035);
  const slowLfo = 0.5 + 0.5 * Math.cos(TAU * seconds);
  const padLfo = 0.5 + 0.5 * Math.cos(TAU * seconds * 2);

  const rawNoise = nextNoise();
  const noiseSample = (rawNoise - previousNoise) * 0.5;
  previousNoise = rawNoise;

  const bassAmplitude =
    0.16 +
    0.10 * slowLfo +
    0.34 * kickEnvelope * (beatIndex % 2 === 0 ? 1.0 : 0.55);
  const kick = bassAmplitude * Math.sin(TAU * 55 * seconds);
  const octave =
    0.11 * (0.55 + 0.45 * padLfo) * Math.sin(TAU * 110 * seconds);
  const subFifth =
    0.08 * (1.0 - 0.4 * padLfo) * Math.sin(TAU * 82.5 * seconds);
  const midA = 0.12 * (0.6 + 0.4 * slowLfo) * triangle(220 * seconds);
  const midB = 0.08 * (0.7 + 0.3 * padLfo) * Math.sin(TAU * 275 * seconds);
  const midC = 0.055 * Math.sin(TAU * 330 * seconds);
  const highA = 0.02 * eighthEnvelope * square(660 * seconds);
  const highB = 0.026 * eighthEnvelope * triangle(880 * seconds);
  const highC = 0.014 * eighthEnvelope * Math.sin(TAU * 1320 * seconds);
  const noise = (0.02 + 0.06 * eighthEnvelope) * noiseSample;

  const mixed =
    kick +
    octave +
    subFifth +
    midA +
    midB +
    midC +
    highA +
    highB +
    highC +
    noise;
  return Math.tanh(mixed * 1.05);
}

function buildWav() {
  const buffer = Buffer.alloc(44 + DATA_BYTES);
  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(36 + DATA_BYTES, 4);
  buffer.write("WAVE", 8, "ascii");
  buffer.write("fmt ", 12, "ascii");
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(CHANNELS, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8), 28);
  buffer.writeUInt16LE(CHANNELS * (BITS_PER_SAMPLE / 8), 32);
  buffer.writeUInt16LE(BITS_PER_SAMPLE, 34);
  buffer.write("data", 36, "ascii");
  buffer.writeUInt32LE(DATA_BYTES, 40);

  let offset = 44;
  for (let index = 0; index < FRAMES; index += 1) {
    const sample = Math.max(
      -1,
      Math.min(1, synthesize(index / SAMPLE_RATE)),
    );
    buffer.writeInt16LE(Math.round(sample * 32767), offset);
    offset += 2;
  }
  return buffer;
}

function sampleStats(buffer) {
  let sumSquares = 0;
  let peak = 0;
  for (let offset = 44; offset < buffer.length; offset += 2) {
    const value = buffer.readInt16LE(offset) / 32768;
    sumSquares += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  return {
    peak,
    rms: Math.sqrt(sumSquares / FRAMES),
  };
}

mkdirSync(dirname(output), { recursive: true });
const wav = buildWav();
writeFileSync(output, wav);

const bytes = statSync(output).size;
if (bytes > maxBytes) {
  throw new Error(
    `generated audio is ${bytes} bytes, above the ${maxBytes} byte budget`,
  );
}

const stats = sampleStats(wav);
const sha256 = createHash("sha256").update(wav).digest("hex");
console.log(`Generated ${output}`);
console.log(
  `Format: RIFF/WAVE PCM16, mono, ${SAMPLE_RATE} Hz, ${DURATION_SECONDS} s`,
);
console.log(
  `Size: ${bytes} bytes (budget ${maxBytes} bytes), peak ${stats.peak.toFixed(3)}, RMS ${stats.rms.toFixed(3)}`,
);
console.log(`SHA-256: ${sha256}`);
