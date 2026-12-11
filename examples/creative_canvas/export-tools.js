const WEBM_MIME_TYPES = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/**
 * Inspect browser support without starting a recording.
 *
 * PNG uses the Canvas2D snapshot APIs. WebM uses MediaRecorder over
 * canvas.captureStream; browsers without either API return a readable reason
 * instead of failing silently.
 */
export function inspectExportSupport(canvas) {
  const png = typeof canvas.toBlob === "function" || typeof canvas.toDataURL === "function";
  if (typeof MediaRecorder === "undefined") {
    return {
      png,
      webm: false,
      reason: "MediaRecorder is unavailable in this browser",
    };
  }
  if (typeof canvas.captureStream !== "function") {
    return {
      png,
      webm: false,
      reason: "canvas.captureStream is unavailable in this browser",
    };
  }
  const mimeType = WEBM_MIME_TYPES.find(type =>
    MediaRecorder.isTypeSupported?.(type),
  );
  if (!mimeType) {
    return {
      png,
      webm: false,
      reason: "No WebM MediaRecorder MIME type is supported in this browser",
    };
  }
  return { png, webm: true, mimeType, reason: "" };
}

/**
 * Save a PNG snapshot. Resolves after the browser produced the blob and the
 * download was triggered.
 */
export async function downloadCanvasPng(canvas, filename = "snapshot.png") {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(value => {
        if (value) {
          resolve(value);
        } else {
          reject(new Error("canvas.toBlob returned no PNG data"));
        }
      }, "image/png");
    });
    downloadBlob(blob, filename);
    return { bytes: blob.size };
  }
  if (typeof canvas.toDataURL === "function") {
    const dataUrl = canvas.toDataURL("image/png");
    if (!dataUrl.startsWith("data:image/png")) {
      throw new Error("canvas.toDataURL could not produce PNG data");
    }
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    downloadBlob(blob, filename);
    return { bytes: blob.size };
  }
  throw new Error("This browser has no Canvas2D PNG snapshot API");
}

/**
 * Create a WebM recorder around canvas.captureStream. Unsupported browsers
 * return `{ supported: false, reason }`; the caller must surface that message.
 */
export function createWebmRecorder(canvas, options = {}) {
  const support = inspectExportSupport(canvas);
  if (!support.webm) {
    return {
      supported: false,
      reason: support.reason,
      start() {},
      stop() {
        return Promise.reject(new Error(support.reason));
      },
      dispose() {},
    };
  }
  const fps = Math.max(1, Number(options.fps) || 30);
  const filename = options.filename || "recording.webm";
  let recorder = null;
  let stream = null;
  let chunks = [];
  let stopPromise = null;
  let stopResolve = null;
  let stopReject = null;

  function settleStop(error, result) {
    const resolve = stopResolve;
    const reject = stopReject;
    stopPromise = null;
    stopResolve = null;
    stopReject = null;
    if (error) {
      reject?.(error);
    } else {
      resolve?.(result);
    }
  }

  function ensureRecorder() {
    if (recorder) {
      return recorder;
    }
    stream = canvas.captureStream(fps);
    recorder = new MediaRecorder(stream, { mimeType: support.mimeType });
    recorder.addEventListener("dataavailable", event => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    });
    recorder.addEventListener("error", event => {
      const message = event.error?.message || "MediaRecorder failed";
      settleStop(new Error(message));
    });
    recorder.addEventListener("stop", () => {
      const blob = new Blob(chunks, { type: support.mimeType });
      chunks = [];
      if (blob.size === 0) {
        settleStop(new Error("MediaRecorder produced an empty WebM file"));
        return;
      }
      downloadBlob(blob, filename);
      settleStop(null, { bytes: blob.size, mimeType: support.mimeType });
    });
    return recorder;
  }

  return {
    supported: true,
    mimeType: support.mimeType,
    get state() {
      return recorder?.state ?? "inactive";
    },
    start() {
      if (stopPromise) {
        throw new Error("The previous WebM recording is still stopping");
      }
      ensureRecorder();
      if (recorder.state === "inactive") {
        chunks = [];
        recorder.start(100);
      }
    },
    stop() {
      if (stopPromise) {
        return stopPromise;
      }
      if (!recorder || recorder.state === "inactive") {
        return Promise.reject(new Error("No WebM recording is active"));
      }
      stopPromise = new Promise((resolve, reject) => {
        stopResolve = resolve;
        stopReject = reject;
      });
      recorder.stop();
      return stopPromise;
    },
    dispose() {
      stopPromise = null;
      stopResolve = null;
      stopReject = null;
      chunks = [];
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      }
      stream?.getTracks().forEach(track => track.stop());
      recorder = null;
      stream = null;
    },
  };
}
