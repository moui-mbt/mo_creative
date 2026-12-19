const MIB = 1024 * 1024;

export const ASSET_BUDGETS = Object.freeze({
  image: 8 * MIB,
  audio: 2 * MIB,
  video: 8 * MIB,
  generic: 8 * MIB,
});

export const ASSET_ERROR_CODES = Object.freeze([
  "invalid-url",
  "invalid-limit",
  "fetch-failed",
  "http-error",
  "too-large",
  "empty",
  "decode-failed",
  "aborted",
]);

export class AssetLoadError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "AssetLoadError";
    this.code = code;
    if (details.url !== undefined) {
      this.url = details.url;
    }
    if (details.maxBytes !== undefined) {
      this.maxBytes = details.maxBytes;
    }
    if (details.actualBytes !== undefined) {
      this.actualBytes = details.actualBytes;
    }
    if (details.declaredBytes !== undefined) {
      this.declaredBytes = details.declaredBytes;
    }
    if (details.status !== undefined) {
      this.status = details.status;
    }
    if (details.cause !== undefined) {
      this.cause = details.cause;
    }
  }
}

function errorReason(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error);
}

function isAbort(error, signal) {
  return Boolean(signal?.aborted) || error?.name === "AbortError";
}

function assertUrl(url) {
  if (typeof url !== "string" || url.trim().length === 0) {
    throw new AssetLoadError(
      "invalid-url",
      "asset loader: a non-empty URL string is required",
    );
  }
}

function resolveMaxBytes(requested, fallback) {
  const maxBytes = requested ?? fallback;
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new AssetLoadError(
      "invalid-limit",
      "asset loader: maxBytes must be a positive safe integer",
    );
  }
  return maxBytes;
}

async function cancelResponseBody(response) {
  try {
    if (response?.body && typeof response.body.cancel === "function") {
      await response.body.cancel();
    }
  } catch {}
}

function declaredContentLength(response) {
  const header = response.headers?.get?.("content-length");
  if (typeof header !== "string") {
    return null;
  }
  const trimmed = header.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function tooLargeError(url, maxBytes, details) {
  const sizeText =
    details.declaredBytes !== undefined
      ? `declares ${details.declaredBytes} bytes`
      : `is ${details.actualBytes} bytes`;
  return new AssetLoadError(
    "too-large",
    `${url} ${sizeText}; the limit is ${maxBytes} bytes`,
    { url, maxBytes, ...details },
  );
}

function abortError(url, cause) {
  return new AssetLoadError("aborted", `${url} fetch aborted`, {
    url,
    cause,
  });
}

function streamFailureError(url, error, signal) {
  if (isAbort(error, signal)) {
    return abortError(url, error);
  }
  return new AssetLoadError(
    "fetch-failed",
    `${url} response stream failed: ${errorReason(error)}`,
    { url, cause: error },
  );
}

function concatenateChunks(chunks, totalBytes) {
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function readStreamingBody(response, url, maxBytes, signal) {
  const chunks = [];
  let totalBytes = 0;
  let reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value === undefined || value === null) {
        continue;
      }
      const chunk =
        value instanceof Uint8Array
          ? value
          : ArrayBuffer.isView(value)
            ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
            : new Uint8Array(value);
      if (chunk.byteLength > maxBytes - totalBytes) {
        const actualBytes = totalBytes + chunk.byteLength;
        try {
          await reader.cancel();
        } catch {}
        throw tooLargeError(url, maxBytes, { actualBytes });
      }
      chunks.push(chunk);
      totalBytes += chunk.byteLength;
    }
  } catch (error) {
    if (error instanceof AssetLoadError) {
      throw error;
    }
    throw streamFailureError(url, error, signal);
  } finally {
    try {
      reader.releaseLock();
    } catch {}
  }
  if (totalBytes === 0) {
    throw new AssetLoadError(
      "empty",
      `${url} returned an empty asset response`,
      { url, maxBytes },
    );
  }
  return concatenateChunks(chunks, totalBytes);
}

async function readBufferedBody(response, url, maxBytes, signal) {
  let buffer;
  try {
    buffer = await response.arrayBuffer();
  } catch (error) {
    if (isAbort(error, signal)) {
      throw abortError(url, error);
    }
    throw new AssetLoadError(
      "fetch-failed",
      `${url} response body failed: ${errorReason(error)}`,
      { url, cause: error },
    );
  }
  const totalBytes = buffer.byteLength;
  if (totalBytes > maxBytes) {
    throw tooLargeError(url, maxBytes, { actualBytes: totalBytes });
  }
  if (totalBytes === 0) {
    throw new AssetLoadError(
      "empty",
      `${url} returned an empty asset response`,
      { url, maxBytes },
    );
  }
  return new Uint8Array(buffer);
}

/**
 * Fetch a same-origin or CORS-readable asset with a bounded byte budget.
 *
 * The response is checked against its Content-Length header before reading,
 * then streamed through response.body with a hard cap and cancellation on
 * overflow. Environments without readable streams fall back to arrayBuffer()
 * and apply the same cap after reading.
 *
 * @param {string} url
 * @param {{maxBytes?: number, signal?: AbortSignal, cache?: RequestCache,
 *   credentials?: RequestCredentials}} [options]
 * @returns {Promise<{url: string, bytes: Uint8Array, byteLength: number,
 *   contentType: string}>}
 */
export async function fetchAssetBytes(url, options = {}) {
  assertUrl(url);
  const settings = options ?? {};
  const maxBytes = resolveMaxBytes(settings.maxBytes, ASSET_BUDGETS.generic);
  const signal = settings.signal;
  const init = {
    cache: settings.cache ?? "no-store",
    credentials: settings.credentials ?? "same-origin",
  };
  if (signal !== undefined && signal !== null) {
    init.signal = signal;
  }
  let response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (isAbort(error, signal)) {
      throw abortError(url, error);
    }
    throw new AssetLoadError(
      "fetch-failed",
      `fetch failed for ${url}: ${errorReason(error)}`,
      { url, cause: error },
    );
  }
  if (!response || !response.ok) {
    const status = Number(response?.status) || 0;
    const statusText = response?.statusText ?? "";
    await cancelResponseBody(response);
    throw new AssetLoadError(
      "http-error",
      `${url} returned HTTP ${status}${statusText ? ` ${statusText}` : ""}`,
      { url, status, maxBytes },
    );
  }
  const declaredBytes = declaredContentLength(response);
  if (declaredBytes !== null && declaredBytes > maxBytes) {
    await cancelResponseBody(response);
    throw tooLargeError(url, maxBytes, { declaredBytes });
  }
  const contentType = (response.headers?.get?.("content-type") ?? "").trim();
  const bytes =
    response.body && typeof response.body.getReader === "function"
      ? await readStreamingBody(response, url, maxBytes, signal)
      : await readBufferedBody(response, url, maxBytes, signal);
  return {
    url,
    bytes,
    byteLength: bytes.byteLength,
    contentType,
  };
}

/**
 * Fetch and decode an audio asset with browser decodeAudioData.
 *
 * @param {string} url
 * @param {AudioContext} audioContext
 * @param {{maxBytes?: number, signal?: AbortSignal, cache?: RequestCache,
 *   credentials?: RequestCredentials}} [options]
 * @returns {Promise<{url: string, buffer: AudioBuffer, bytes: Uint8Array,
 *   byteLength: number, contentType: string}>}
 */
export async function loadAudioBuffer(url, audioContext, options = {}) {
  assertUrl(url);
  if (
    !audioContext ||
    typeof audioContext.decodeAudioData !== "function"
  ) {
    throw new AssetLoadError(
      "decode-failed",
      `asset loader: decodeAudioData is unavailable for ${url}`,
      { url },
    );
  }
  const settings = options ?? {};
  const maxBytes = resolveMaxBytes(settings.maxBytes, ASSET_BUDGETS.audio);
  const asset = await fetchAssetBytes(url, { ...settings, maxBytes });
  let decoded;
  try {
    decoded = await audioContext.decodeAudioData(asset.bytes.slice().buffer);
  } catch (error) {
    throw new AssetLoadError(
      "decode-failed",
      `${url} could not be decoded by decodeAudioData: ${errorReason(error)}`,
      { url, actualBytes: asset.byteLength, cause: error },
    );
  }
  if (
    !decoded ||
    !Number.isInteger(decoded.numberOfChannels) ||
    decoded.numberOfChannels < 1 ||
    !Number.isFinite(decoded.sampleRate) ||
    decoded.sampleRate <= 0 ||
    !Number.isFinite(decoded.duration) ||
    decoded.duration <= 0
  ) {
    throw new AssetLoadError(
      "decode-failed",
      `${url} decoded to an empty or invalid AudioBuffer`,
      { url, actualBytes: asset.byteLength },
    );
  }
  return {
    url: asset.url,
    buffer: decoded,
    bytes: asset.bytes,
    byteLength: asset.byteLength,
    contentType: asset.contentType,
  };
}
