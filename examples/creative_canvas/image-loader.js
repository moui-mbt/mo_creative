import {
  AssetLoadError,
  ASSET_BUDGETS,
  fetchAssetBytes,
} from "./asset-loader.js";

const DEFAULT_MAX_RGBA_BYTES = 64 * 1024 * 1024;
const DEFAULT_MAX_IMAGE_BYTES = ASSET_BUDGETS.image;

function imageLoadError(message, details = {}) {
  const error = new Error(`loadImageRgba: ${message}`);
  if (details.code) {
    error.code = details.code;
  }
  if (details.cause !== undefined) {
    error.cause = details.cause;
  }
  return error;
}

function validateDimensions(width, height, maximumBytes) {
  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    throw imageLoadError(
      `decoded dimensions are not integers (${width}x${height})`,
      { code: "invalid-rgba" },
    );
  }
  if (width <= 0 || height <= 0) {
    throw imageLoadError(
      `decoded dimensions must be positive (${width}x${height})`,
      { code: "invalid-rgba" },
    );
  }
  const bytes = width * height * 4;
  if (!Number.isSafeInteger(bytes) || bytes > maximumBytes) {
    throw imageLoadError(
      `decoded RGBA buffer is ${bytes} bytes; the limit is ${maximumBytes} bytes`,
      { code: "too-large" },
    );
  }
}

async function decodeWithImageElement(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    if (typeof image.decode === "function") {
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener(
          "error",
          () =>
            reject(
              imageLoadError("the browser could not decode the image", {
                code: "decode-failed",
              }),
            ),
          { once: true },
        );
      });
    }
    return {
      source: image,
      width: image.naturalWidth || image.width,
      height: image.naturalHeight || image.height,
      release() {
        image.src = "";
      },
      revoke() {
        URL.revokeObjectURL(url);
      },
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodeBlob(blob) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release() {
          bitmap.close?.();
        },
        revoke() {},
      };
    } catch {
      // Fall back to <img> decoding for browsers or blob types that
      // createImageBitmap cannot handle.
    }
  }
  return decodeWithImageElement(blob);
}

/**
 * Decode a browser-supported image URL into straight RGBA8 pixels.
 *
 * This is a browser-host helper, not a MoonBit decoder. PNG and JPEG work when
 * the browser's fetch and image decoder support them. The returned pixels are
 * row-major, four bytes per pixel, top-left first, and are independent of the
 * temporary decode canvas.
 *
 * @param {string} url Same-origin or CORS-readable image URL.
 * @param {{maxImageBytes?: number, maxRgbaBytes?: number,
 *   signal?: AbortSignal}} [options]
 * @returns {Promise<{width: number, height: number, rgba: Uint8ClampedArray,
 *   sourceType: string}>}
 */
export async function loadImageRgba(url, options = {}) {
  const settings = options ?? {};
  if (typeof url !== "string" || url.trim().length === 0) {
    throw imageLoadError("a non-empty image URL is required", {
      code: "invalid-url",
    });
  }
  const maximumBytes = settings.maxRgbaBytes ?? DEFAULT_MAX_RGBA_BYTES;
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes <= 0) {
    throw imageLoadError("maxRgbaBytes must be a positive safe integer", {
      code: "invalid-limit",
    });
  }
  const maximumImageBytes = settings.maxImageBytes ?? DEFAULT_MAX_IMAGE_BYTES;
  if (
    !Number.isSafeInteger(maximumImageBytes) ||
    maximumImageBytes <= 0
  ) {
    throw imageLoadError("maxImageBytes must be a positive safe integer", {
      code: "invalid-limit",
    });
  }
  let asset;
  try {
    asset = await fetchAssetBytes(url, {
      maxBytes: maximumImageBytes,
      cache: "no-store",
      credentials: "same-origin",
      signal: settings.signal,
    });
  } catch (error) {
    if (error instanceof AssetLoadError) {
      throw imageLoadError(error.message, {
        code: error.code,
        cause: error,
      });
    }
    throw imageLoadError(
      `fetch failed for ${url}: ${error?.message ?? String(error)}`,
      { code: "fetch-failed", cause: error },
    );
  }
  const blob = new Blob([asset.bytes], { type: asset.contentType });
  let decoded;
  try {
    decoded = await decodeBlob(blob);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("loadImageRgba:")) {
      throw error;
    }
    throw imageLoadError(
      `browser image decode failed: ${error?.message ?? String(error)}`,
      { code: "decode-failed", cause: error },
    );
  }
  try {
    validateDimensions(decoded.width, decoded.height, maximumBytes);
    const canvas =
      typeof OffscreenCanvas === "function"
        ? new OffscreenCanvas(decoded.width, decoded.height)
        : Object.assign(document.createElement("canvas"), {
            width: decoded.width,
            height: decoded.height,
          });
    const context = canvas.getContext("2d", {
      alpha: true,
      willReadFrequently: true,
      colorSpace: "srgb",
    });
    if (!context) {
      throw imageLoadError("Canvas2D is unavailable for image decoding", {
        code: "decode-failed",
      });
    }
    context.clearRect(0, 0, decoded.width, decoded.height);
    context.drawImage(decoded.source, 0, 0);
    const imageData = context.getImageData(
      0,
      0,
      decoded.width,
      decoded.height,
    );
    return {
      width: decoded.width,
      height: decoded.height,
      rgba: imageData.data,
      sourceType: blob.type || "unknown",
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("loadImageRgba:")) {
      throw error;
    }
    throw imageLoadError(
      `local RGBA extraction failed: ${error?.message ?? String(error)}`,
      { code: "decode-failed", cause: error },
    );
  } finally {
    decoded.release();
    decoded.revoke();
  }
}
