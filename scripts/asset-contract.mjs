#!/usr/bin/env node

import { extname } from "node:path";

export const MIB = 1024 * 1024;

export const ASSET_BUDGETS = Object.freeze({
  image: 8 * MIB,
  audio: 2 * MIB,
  video: 8 * MIB,
  generic: 8 * MIB,
});

const MEDIA_TYPES = Object.freeze({
  ".png": { kind: "image", mediaType: "image/png" },
  ".jpg": { kind: "image", mediaType: "image/jpeg" },
  ".jpeg": { kind: "image", mediaType: "image/jpeg" },
  ".gif": { kind: "image", mediaType: "image/gif" },
  ".webp": { kind: "image", mediaType: "image/webp" },
  ".svg": { kind: "image", mediaType: "image/svg+xml" },
  ".ico": { kind: "image", mediaType: "image/x-icon" },
  ".mp3": { kind: "audio", mediaType: "audio/mpeg" },
  ".ogg": { kind: "audio", mediaType: "audio/ogg" },
  ".wav": { kind: "audio", mediaType: "audio/wav" },
  ".m4a": { kind: "audio", mediaType: "audio/mp4" },
  ".aac": { kind: "audio", mediaType: "audio/aac" },
  ".webm": { kind: "video", mediaType: "video/webm" },
});

export function assetContractForPath(filePath) {
  const entry = MEDIA_TYPES[extname(filePath).toLowerCase()];
  if (!entry) {
    return null;
  }
  return {
    kind: entry.kind,
    mediaType: entry.mediaType,
    maxBytes: ASSET_BUDGETS[entry.kind],
  };
}
