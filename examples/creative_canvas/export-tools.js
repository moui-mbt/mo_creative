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
  const rawFps = Number(options.fps);
  const fps = Number.isFinite(rawFps)
    ? Math.min(120, Math.max(1, rawFps))
    : 30;
  const filename = options.filename || "recording.webm";
  let recorder = null;
  let stream = null;
  let chunks = [];
  let stopPromise = null;
  let stopResolve = null;
  let stopReject = null;
  let recordingError = null;
  let disposed = false;
  let dataListener = null;
  let errorListener = null;
  let stopListener = null;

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

  function removeRecorderListeners() {
    if (!recorder) {
      return;
    }
    if (dataListener) {
      recorder.removeEventListener("dataavailable", dataListener);
    }
    if (errorListener) {
      recorder.removeEventListener("error", errorListener);
    }
    if (stopListener) {
      recorder.removeEventListener("stop", stopListener);
    }
    dataListener = null;
    errorListener = null;
    stopListener = null;
  }

  function teardownRecorder() {
    removeRecorderListeners();
    const activeRecorder = recorder;
    const activeStream = stream;
    recorder = null;
    stream = null;
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.stop();
      } catch {}
    }
    activeStream?.getTracks().forEach(track => track.stop());
  }

  function ensureRecorder() {
    if (disposed) {
      throw new Error("WebM recorder has been disposed");
    }
    if (recorder) {
      return recorder;
    }
    stream = canvas.captureStream(fps);
    recorder = new MediaRecorder(stream, { mimeType: support.mimeType });
    dataListener = event => {
      if (disposed || !event.data || event.data.size === 0) {
        return;
      }
      chunks.push(event.data);
    };
    errorListener = event => {
      if (disposed) {
        return;
      }
      const message = event.error?.message || "MediaRecorder failed";
      recordingError = new Error(message);
      settleStop(recordingError);
      chunks = [];
      teardownRecorder();
    };
    stopListener = () => {
      if (disposed) {
        return;
      }
      if (recordingError) {
        chunks = [];
        teardownRecorder();
        settleStop(recordingError);
        return;
      }
      const blob = new Blob(chunks, { type: support.mimeType });
      chunks = [];
      if (blob.size === 0) {
        teardownRecorder();
        settleStop(new Error("MediaRecorder produced an empty WebM file"));
        return;
      }
      downloadBlob(blob, filename);
      teardownRecorder();
      settleStop(null, { bytes: blob.size, mimeType: support.mimeType });
    };
    recorder.addEventListener("dataavailable", dataListener);
    recorder.addEventListener("error", errorListener);
    recorder.addEventListener("stop", stopListener);
    return recorder;
  }

  return {
    supported: true,
    mimeType: support.mimeType,
    get state() {
      return recorder?.state ?? "inactive";
    },
    start() {
      if (disposed) {
        throw new Error("WebM recorder has been disposed");
      }
      if (stopPromise) {
        throw new Error("The previous WebM recording is still stopping");
      }
      ensureRecorder();
      if (recorder.state === "inactive") {
        chunks = [];
        recordingError = null;
        recorder.start(100);
      }
    },
    stop() {
      if (disposed) {
        return Promise.reject(new Error("WebM recorder has been disposed"));
      }
      if (stopPromise) {
        return stopPromise;
      }
      if (!recorder || recorder.state === "inactive") {
        return Promise.reject(
          recordingError ?? new Error("No WebM recording is active"),
        );
      }
      const pending = new Promise((resolve, reject) => {
        stopResolve = resolve;
        stopReject = reject;
      });
      stopPromise = pending;
      try {
        recorder.stop();
      } catch (error) {
        settleStop(error);
        teardownRecorder();
      }
      return pending;
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      chunks = [];
      if (stopPromise) {
        settleStop(
          new Error("WebM recorder was disposed before recording completed"),
        );
      }
      teardownRecorder();
    },
  };
}
