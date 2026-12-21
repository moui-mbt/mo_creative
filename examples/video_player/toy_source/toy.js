import {
  createWebmRecorder,
  downloadCanvasPng,
  inspectExportSupport,
} from "./export-tools.js";
import "./runtime.js";

const canvas = document.querySelector("#game");
const video = document.querySelector("#video-source");
const loading = document.querySelector("#loading");
const failure = document.querySelector("#failure");
const autoplayGate = document.querySelector("#autoplay-gate");
const autoplayMessage = document.querySelector("#autoplay-message");
const startPlayback = document.querySelector("#start-playback");
const playToggle = document.querySelector("#play-toggle");
const seek = document.querySelector("#seek");
const timeOutput = document.querySelector("#time-output");
const loopToggle = document.querySelector("#loop-toggle");
const pngButton = document.querySelector("#export-png");
const webmButton = document.querySelector("#export-webm");
const videoStatus = document.querySelector("#video-status");
const exportStatus = document.querySelector("#export-status");

const FRAME_WIDTH = 320;
const FRAME_HEIGHT = 180;
const FRAME_INTERVAL_MS = 1000 / 30;
const REDUCED_MOTION_GATE_MESSAGE =
  "已按 reduced motion 偏好保持暂停。点击按钮开始播放。";
const REDUCED_MOTION_STATUS_MESSAGE =
  "reduced motion：视频保持暂停；可点击播放，或使用进度滑杆查看静态帧。";
const reduceMotionMedia = window.matchMedia?.("(prefers-reduced-motion: reduce)");
let reducedMotion = Boolean(reduceMotionMedia?.matches);

const captureCanvas = document.createElement("canvas");
captureCanvas.width = FRAME_WIDTH;
captureCanvas.height = FRAME_HEIGHT;
const captureContext = captureCanvas.getContext("2d", {
  alpha: false,
  willReadFrequently: true,
});

let api = null;
let sourceReady = false;
let sourceNotified = false;
let autoplayAttempted = false;
let frameCount = 0;
let lastFrameError = 0;
let lastFallbackTime = -1;
let lastFallbackUploadMs = 0;
let videoFrameCallbackId = 0;
let videoFrameCallbackActive = false;
let usesVideoFrameCallback = false;
let exportSupport = null;
let webmRecorder = null;
let webmRecording = false;
let visibilityHidden = Boolean(document.hidden);
let pageHideSuspended = false;
let lifecycleQueue = Promise.resolve();
let lifecyclePaused = false;
let resumeAfterLifecycle = false;
let motionPaused = false;
let resumeAfterMotion = false;
let playbackGateReason = null;
const videoPerfStats = {
  samples: 0,
  captureMs: 0,
  uploadMs: 0,
  commitMs: 0,
  totalMs: 0,
  averageCaptureMs: 0,
  averageUploadMs: 0,
  averageCommitMs: 0,
  averageTotalMs: 0,
  maxTotalMs: 0,
};
window.__videoPlayerPerfStats = videoPerfStats;

function setStatus(element, message, state = "idle") {
  if (!element) {
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
}

function isLifecycleHidden() {
  return visibilityHidden || pageHideSuspended;
}

function cancelVideoFrames() {
  if (videoFrameCallbackId && video?.cancelVideoFrameCallback) {
    try {
      video.cancelVideoFrameCallback(videoFrameCallbackId);
    } catch {}
  }
  videoFrameCallbackId = 0;
  videoFrameCallbackActive = false;
}

function formatClock(seconds) {
  const value = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(value / 60);
  const remainder = Math.floor(value % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function publishState() {
  const duration = Number.isFinite(video?.duration) ? video.duration : 0;
  window.__videoPlayerFrameCount = frameCount;
  window.__videoPlayerState = {
    readyState: video?.readyState ?? 0,
    networkState: video?.networkState ?? 0,
    videoWidth: video?.videoWidth ?? 0,
    videoHeight: video?.videoHeight ?? 0,
    duration,
    currentTime: video?.currentTime ?? 0,
    paused: video?.paused ?? true,
    ended: video?.ended ?? false,
    loop: video?.loop ?? true,
    muted: video?.muted ?? true,
    frameCount,
    lastFrameError,
    reducedMotion,
    motionPaused,
    resumeAfterMotion,
    lifecycleHidden: isLifecycleHidden(),
    lifecyclePaused,
    resumeAfterLifecycle,
    error: video?.error
      ? { code: video.error.code, message: video.error.message ?? "" }
      : null,
  };
}

function syncClockUi() {
  if (!seek || !timeOutput) {
    return;
  }
  const duration = Number.isFinite(video?.duration) ? video.duration : 0;
  seek.max = String(Math.max(0, duration));
  if (document.activeElement !== seek) {
    seek.value = String(Math.max(0, video?.currentTime ?? 0));
  }
  timeOutput.textContent = `${formatClock(video?.currentTime ?? 0)} / ${formatClock(duration)}`;
}

function syncPlayButton() {
  const playing = sourceReady && !video.paused && !video.ended;
  if (playToggle) {
    playToggle.textContent = playing ? "暂停" : "播放";
    playToggle.setAttribute("aria-pressed", String(playing));
  }
  window.__moCreativeSetMotionPaused?.(!playing);
  publishState();
}

function playbackSummary() {
  return `${video.videoWidth}×${video.videoHeight} VP9 WebM → ${FRAME_WIDTH}×${FRAME_HEIGHT} RGBA → p5.Image`;
}

function showPlaybackGate(reason, message) {
  playbackGateReason = reason;
  if (autoplayMessage && message) {
    autoplayMessage.textContent = message;
  }
  if (autoplayGate) {
    autoplayGate.hidden = false;
  }
}

function hidePlaybackGate() {
  playbackGateReason = null;
  if (autoplayGate) {
    autoplayGate.hidden = true;
  }
}

function updateStatusForPlaybackState(playing) {
  if (!sourceReady || video?.error || (autoplayGate && !autoplayGate.hidden)) {
    return;
  }
  if (isLifecycleHidden()) {
    if (lifecyclePaused) {
      setStatus(
        videoStatus,
        `已挂起（页面隐藏 hidden） · paused · ${playbackSummary()}`,
        "limited",
      );
    } else {
      setStatus(videoStatus, `已暂停 paused · ${playbackSummary()}`, "ready");
    }
    return;
  }
  if (playing) {
    setStatus(videoStatus, `正在播放 · ${playbackSummary()}`, "ready");
    return;
  }
  setStatus(videoStatus, `已暂停 paused · ${playbackSummary()}`, "ready");
}

function showFailure(message) {
  loading?.classList.add("is-hidden");
  if (failure) {
    failure.hidden = false;
    failure.textContent = message;
  }
  if (playToggle) {
    playToggle.disabled = true;
  }
  if (seek) {
    seek.disabled = true;
  }
  setStatus(videoStatus, message, "error");
  publishState();
}

function mediaErrorMessage() {
  const code = video?.error?.code ?? 0;
  if (code === 4) {
    return "浏览器无法加载或解码 assets/sample.webm。该资产是 VP9 WebM；请使用支持 VP9 WebM 的 Chromium、Chrome、Edge 或较新的 Firefox。Safari 可能需要不同 codec 的资产。MoonBit 不包含解码器。";
  }
  if (code === 3) {
    return "浏览器在解码 assets/sample.webm 时失败（MEDIA_ERR_DECODE）。请确认 VP9 WebM 支持；MoonBit 不会尝试解码该文件。";
  }
  if (code === 2) {
    return "浏览器加载 assets/sample.webm 时发生网络错误（MEDIA_ERR_NETWORK）。请通过本地 HTTP 服务打开页面，并确认资产存在。";
  }
  if (code === 1) {
    return "浏览器中止了 assets/sample.webm 的加载（MEDIA_ERR_ABORTED）。请重新打开页面。";
  }
  return "浏览器无法播放 assets/sample.webm。请确认文件存在、MIME 为 video/webm 且浏览器支持 VP9 WebM。";
}

function uploadDecodedFrame() {
  if (!api?.runtime_frame_begin || !sourceReady || isLifecycleHidden()) {
    return false;
  }
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return false;
  }
  const started = performance.now();
  try {
    captureContext.drawImage(video, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
    const rgba = captureContext.getImageData(0, 0, FRAME_WIDTH, FRAME_HEIGHT).data;
    const words = new Uint32Array(
      rgba.buffer,
      rgba.byteOffset,
      rgba.length >>> 2,
    );
    const captured = performance.now();
    api.runtime_set_media_time?.(video.currentTime * 1000);
    api.runtime_frame_begin(FRAME_WIDTH, FRAME_HEIGHT);
    const fullChunkWords = words.length - (words.length % 8);
    for (let word = 0; word < fullChunkWords; word += 8) {
      api.runtime_frame_chunk(
        word * 4,
        words[word],
        words[word + 1],
        words[word + 2],
        words[word + 3],
        words[word + 4],
        words[word + 5],
        words[word + 6],
        words[word + 7],
      );
    }
    if (fullChunkWords < words.length) {
      api.runtime_frame_chunk(
        fullChunkWords * 4,
        words[fullChunkWords] ?? 0,
        words[fullChunkWords + 1] ?? 0,
        words[fullChunkWords + 2] ?? 0,
        words[fullChunkWords + 3] ?? 0,
        words[fullChunkWords + 4] ?? 0,
        words[fullChunkWords + 5] ?? 0,
        words[fullChunkWords + 6] ?? 0,
        words[fullChunkWords + 7] ?? 0,
      );
    }
    const uploaded = performance.now();
    api.runtime_frame_end();
    const committed = performance.now();
    videoPerfStats.samples += 1;
    videoPerfStats.captureMs = captured - started;
    videoPerfStats.uploadMs = uploaded - captured;
    videoPerfStats.commitMs = committed - uploaded;
    videoPerfStats.totalMs = committed - started;
    videoPerfStats.averageCaptureMs +=
      (videoPerfStats.captureMs - videoPerfStats.averageCaptureMs) /
      videoPerfStats.samples;
    videoPerfStats.averageUploadMs +=
      (videoPerfStats.uploadMs - videoPerfStats.averageUploadMs) /
      videoPerfStats.samples;
    videoPerfStats.averageCommitMs +=
      (videoPerfStats.commitMs - videoPerfStats.averageCommitMs) /
      videoPerfStats.samples;
    videoPerfStats.averageTotalMs +=
      (videoPerfStats.totalMs - videoPerfStats.averageTotalMs) /
      videoPerfStats.samples;
    videoPerfStats.maxTotalMs = Math.max(
      videoPerfStats.maxTotalMs,
      videoPerfStats.totalMs,
    );
    const ok = api.runtime_last_frame_ok?.() === 1;
    lastFrameError = api.runtime_last_frame_error?.() ?? 0;
    frameCount = api.runtime_frame_count?.() ?? frameCount;
    if (!ok) {
      setStatus(
        videoStatus,
        `MoonBit 未能接收当前视频帧（错误码 ${lastFrameError}）`,
        "error",
      );
    }
    api.runtime_tick?.(performance.now());
    syncClockUi();
    publishState();
    return ok;
  } catch (error) {
    setStatus(videoStatus, `视频帧上传失败：${error.message}`, "error");
    publishState();
    return false;
  }
}

function scheduleVideoFrames() {
  if (!video || isLifecycleHidden()) {
    return false;
  }
  if (typeof video.requestVideoFrameCallback !== "function") {
    usesVideoFrameCallback = false;
    return false;
  }
  usesVideoFrameCallback = true;
  if (videoFrameCallbackActive) {
    return true;
  }
  const onVideoFrame = () => {
    videoFrameCallbackActive = false;
    videoFrameCallbackId = 0;
    if (isLifecycleHidden() || video.paused) {
      return;
    }
    uploadDecodedFrame();
    if (isLifecycleHidden() || video.paused || videoFrameCallbackActive) {
      return;
    }
    try {
      videoFrameCallbackId = video.requestVideoFrameCallback(onVideoFrame);
      videoFrameCallbackActive = true;
    } catch {
      usesVideoFrameCallback = false;
    }
  };
  try {
    videoFrameCallbackId = video.requestVideoFrameCallback(onVideoFrame);
    videoFrameCallbackActive = true;
    return true;
  } catch {
    usesVideoFrameCallback = false;
    return false;
  }
}

function handleSharedFrame(now) {
  if (!api || isLifecycleHidden()) {
    return;
  }
  consumePlayToggle();
  if (
    usesVideoFrameCallback ||
    !sourceReady ||
    video.readyState < 2 ||
    video.paused ||
    video.currentTime === lastFallbackTime ||
    now - lastFallbackUploadMs < FRAME_INTERVAL_MS
  ) {
    return;
  }
  lastFallbackTime = video.currentTime;
  lastFallbackUploadMs = now;
  uploadDecodedFrame();
}

function consumePlayToggle() {
  if (api?.runtime_take_play_toggle?.() !== 1 || !sourceReady) {
    return;
  }
  if (video.paused) {
    playVideo();
  } else {
    video.pause();
  }
}

async function playVideo() {
  if (!sourceReady) {
    return false;
  }
  if (isLifecycleHidden()) {
    resumeAfterLifecycle = true;
    motionPaused = false;
    resumeAfterMotion = false;
    syncPlayButton();
    publishState();
    return false;
  }
  scheduleVideoFrames();
  try {
    await video.play();
    if (isLifecycleHidden()) {
      resumeAfterLifecycle = true;
      lifecyclePaused = true;
      motionPaused = false;
      resumeAfterMotion = false;
      video.pause();
      cancelVideoFrames();
      updateStatusForPlaybackState(false);
      syncPlayButton();
      publishState();
      return false;
    }
    lifecyclePaused = false;
    resumeAfterLifecycle = false;
    motionPaused = false;
    resumeAfterMotion = false;
    hidePlaybackGate();
    updateStatusForPlaybackState(true);
    syncPlayButton();
    return true;
  } catch (error) {
    if (error?.name === "AbortError" || isLifecycleHidden()) {
      if (isLifecycleHidden()) {
        resumeAfterLifecycle = true;
        lifecyclePaused = true;
        motionPaused = false;
        resumeAfterMotion = false;
        if (!video.paused) {
          video.pause();
        }
        cancelVideoFrames();
        updateStatusForPlaybackState(false);
      } else {
        lifecyclePaused = false;
        resumeAfterLifecycle = false;
        motionPaused = false;
        resumeAfterMotion = false;
        updateStatusForPlaybackState(!video.paused && !video.ended);
      }
      syncPlayButton();
      publishState();
      return false;
    }
    lifecyclePaused = false;
    resumeAfterLifecycle = false;
    motionPaused = false;
    resumeAfterMotion = false;
    showPlaybackGate(
      "autoplay",
      "浏览器阻止了自动播放。点击下面的按钮开始。",
    );
    setStatus(
      videoStatus,
      `自动播放被浏览器阻止：${error.message || "NotAllowedError"}。请点击“播放视频”开始。`,
      "limited",
    );
    syncPlayButton();
    publishState();
    return false;
  }
}

function pauseForLifecycle() {
  cancelVideoFrames();
  if (!sourceReady || video?.error) {
    lifecyclePaused = false;
    resumeAfterLifecycle = false;
    motionPaused = false;
    resumeAfterMotion = false;
    updateStatusForPlaybackState(false);
    syncPlayButton();
    publishState();
    return;
  }
  if (!video.paused && !video.ended) {
    resumeAfterLifecycle = true;
    lifecyclePaused = true;
    motionPaused = false;
    resumeAfterMotion = false;
    video.pause();
  } else if (!resumeAfterLifecycle) {
    lifecyclePaused = false;
  }
  updateStatusForPlaybackState(false);
  syncPlayButton();
  publishState();
}

async function applyVideoLifecycle() {
  if (isLifecycleHidden()) {
    pauseForLifecycle();
    return;
  }

  cancelVideoFrames();
  lifecyclePaused = false;
  if (!sourceReady || video?.error) {
    resumeAfterLifecycle = false;
    motionPaused = false;
    resumeAfterMotion = false;
    syncPlayButton();
    publishState();
    return;
  }

  const shouldResume = resumeAfterLifecycle;
  const shouldResumeMotion =
    !shouldResume && resumeAfterMotion && !reducedMotion;
  resumeAfterLifecycle = false;
  if (shouldResume || shouldResumeMotion) {
    motionPaused = false;
    resumeAfterMotion = false;
    await playVideo();
    if (isLifecycleHidden()) {
      return;
    }
    lifecyclePaused = false;
    updateStatusForPlaybackState(!video.paused && !video.ended);
    syncPlayButton();
    publishState();
    return;
  }

  if (!video.paused && !video.ended) {
    scheduleVideoFrames();
  }
  updateStatusForPlaybackState(!video.paused && !video.ended);
  syncPlayButton();
  publishState();
}

async function applyVideoMotionPreference() {
  if (isLifecycleHidden()) {
    if (!reducedMotion) {
      if (playbackGateReason === "reduced-motion") {
        hidePlaybackGate();
      }
      if (!resumeAfterMotion && !resumeAfterLifecycle) {
        motionPaused = false;
      }
    } else if (resumeAfterLifecycle && sourceReady && !video?.error) {
      lifecyclePaused = false;
      resumeAfterLifecycle = false;
      motionPaused = true;
      resumeAfterMotion = true;
    } else if (!resumeAfterMotion) {
      motionPaused = false;
    }
    if (reducedMotion && sourceReady && !video?.error) {
      cancelVideoFrames();
      if (!video.paused) {
        video.pause();
      }
      showPlaybackGate("reduced-motion", REDUCED_MOTION_GATE_MESSAGE);
      setStatus(videoStatus, REDUCED_MOTION_STATUS_MESSAGE, "limited");
    }
    updateStatusForPlaybackState(!video.paused && !video.ended);
    syncPlayButton();
    publishState();
    return;
  }

  if (!sourceReady || video?.error) {
    motionPaused = false;
    resumeAfterMotion = false;
    syncPlayButton();
    publishState();
    return;
  }

  if (!reducedMotion) {
    if (resumeAfterMotion) {
      motionPaused = false;
      resumeAfterMotion = false;
      hidePlaybackGate();
      await playVideo();
      return;
    }
    motionPaused = false;
    if (playbackGateReason === "reduced-motion") {
      hidePlaybackGate();
    }
    if (video.paused || video.ended) {
      cancelVideoFrames();
    } else {
      scheduleVideoFrames();
    }
    updateStatusForPlaybackState(!video.paused && !video.ended);
    syncPlayButton();
    publishState();
    return;
  }

  if (!video.paused && !video.ended) {
    motionPaused = true;
    resumeAfterMotion = true;
    lifecyclePaused = false;
    resumeAfterLifecycle = false;
    cancelVideoFrames();
    video.pause();
  } else if (!resumeAfterMotion) {
    motionPaused = false;
  }
  cancelVideoFrames();
  showPlaybackGate("reduced-motion", REDUCED_MOTION_GATE_MESSAGE);
  setStatus(videoStatus, REDUCED_MOTION_STATUS_MESSAGE, "limited");
  syncPlayButton();
  publishState();
}

function enqueueVideoTransition(transition) {
  lifecycleQueue = lifecycleQueue
    .then(transition)
    .catch(error => {
      setStatus(
        videoStatus,
        `视频生命周期更新失败：${error?.message ?? String(error)}`,
        "error",
      );
      syncPlayButton();
      publishState();
    });
  return lifecycleQueue;
}

function scheduleVideoLifecycle() {
  return enqueueVideoTransition(() => applyVideoLifecycle());
}

function scheduleVideoMotion() {
  return enqueueVideoTransition(() => applyVideoMotionPreference());
}

function startInitialPlayback() {
  if (!api || !sourceReady || autoplayAttempted) {
    return;
  }
  autoplayAttempted = true;
  if (reducedMotion) {
    motionPaused = false;
    resumeAfterMotion = false;
    cancelVideoFrames();
    video.pause();
    showPlaybackGate("reduced-motion", REDUCED_MOTION_GATE_MESSAGE);
    setStatus(videoStatus, REDUCED_MOTION_STATUS_MESSAGE, "limited");
    syncPlayButton();
    return;
  }
  playVideo();
}

function handleSourceReady() {
  if (!video || video.readyState < 2) {
    return;
  }
  sourceReady = true;
  if (!sourceNotified) {
    sourceNotified = true;
    loading?.classList.add("is-hidden");
    syncClockUi();
    setStatus(
      videoStatus,
      `VP9 WebM 已解码 · ${video.videoWidth}×${video.videoHeight} · ${video.duration.toFixed(2)}s · ${FRAME_WIDTH}×${FRAME_HEIGHT} RGBA 上传`,
      "ready",
    );
    uploadDecodedFrame();
  } else if (!video.paused && !video.ended) {
    uploadDecodedFrame();
  }
  startInitialPlayback();
  publishState();
}

function bindPlaybackControls() {
  window.addEventListener("mo-creative-input", consumePlayToggle);

  playToggle?.addEventListener("click", () => {
    if (!sourceReady) {
      return;
    }
    if (video.paused) {
      playVideo();
    } else {
      video.pause();
    }
  });

  startPlayback?.addEventListener("click", () => {
    hidePlaybackGate();
    playVideo();
  });

  reduceMotionMedia?.addEventListener?.("change", event => {
    reducedMotion = Boolean(event.matches);
    scheduleVideoMotion();
  });

  seek?.addEventListener("input", () => {
    if (!sourceReady) {
      return;
    }
    const value = Number(seek.value);
    if (!Number.isFinite(value)) {
      return;
    }
    try {
      video.currentTime = Math.max(0, Math.min(video.duration || value, value));
    } catch (error) {
      setStatus(videoStatus, `seek 失败：${error.message}`, "error");
    }
    syncClockUi();
    publishState();
  });

  loopToggle?.addEventListener("change", () => {
    video.loop = Boolean(loopToggle.checked);
    publishState();
  });
}

function bindVideoEvents() {
  video?.addEventListener("loadedmetadata", () => {
    syncClockUi();
    publishState();
  });
  video?.addEventListener("loadeddata", handleSourceReady);
  video?.addEventListener("canplay", handleSourceReady);
  video?.addEventListener("seeked", () => {
    uploadDecodedFrame();
    syncClockUi();
  });
  video?.addEventListener("play", () => {
    scheduleVideoFrames();
    syncPlayButton();
    updateStatusForPlaybackState(!video.paused && !video.ended);
  });
  video?.addEventListener("pause", () => {
    syncPlayButton();
    updateStatusForPlaybackState(false);
  });
  video?.addEventListener("ended", () => {
    syncPlayButton();
    updateStatusForPlaybackState(false);
  });
  video?.addEventListener("timeupdate", () => {
    syncClockUi();
    publishState();
  });
  video?.addEventListener("error", () => {
    sourceReady = false;
    lifecyclePaused = false;
    resumeAfterLifecycle = false;
    motionPaused = false;
    resumeAfterMotion = false;
    cancelVideoFrames();
    showFailure(mediaErrorMessage());
  });
}

function updateExportControls(support) {
  exportSupport = support;
  if (pngButton) {
    pngButton.disabled = !support.png;
  }
  if (webmButton) {
    webmButton.disabled = !support.webm;
  }
  const png = support.png ? "PNG 快照可用" : "PNG 快照不可用";
  const webm = support.webm
    ? `WebM 录制可用 (${support.mimeType})`
    : `WebM 录制不可用：${support.reason}`;
  setStatus(exportStatus, `${png} · ${webm}`, support.webm ? "ready" : "limited");
  window.__videoPlayerExportSupport = {
    png: support.png,
    webm: support.webm,
    mimeType: support.mimeType ?? null,
    reason: support.reason ?? "",
  };
}

function bindExportControls() {
  const support = inspectExportSupport(canvas);
  updateExportControls(support);

  pngButton?.addEventListener("click", async () => {
    if (!exportSupport?.png) {
      setStatus(exportStatus, "当前浏览器不支持 Canvas2D PNG 快照", "error");
      return;
    }
    pngButton.disabled = true;
    setStatus(exportStatus, "正在生成 PNG 快照…", "busy");
    try {
      const result = await downloadCanvasPng(canvas, "video-player.png");
      setStatus(
        exportStatus,
        `PNG 已下载 (${result.bytes.toLocaleString()} bytes)`,
        "ready",
      );
    } catch (error) {
      setStatus(exportStatus, `PNG 导出失败：${error.message}`, "error");
    } finally {
      pngButton.disabled = !exportSupport.png;
    }
  });

  webmButton?.addEventListener("click", async () => {
    if (!exportSupport?.webm) {
      setStatus(
        exportStatus,
        `WebM 导出不可用：${exportSupport?.reason ?? "unknown reason"}`,
        "error",
      );
      return;
    }
    webmRecorder ??= createWebmRecorder(canvas, {
      fps: 30,
      filename: "video-player.webm",
    });
    if (!webmRecording) {
      try {
        webmRecorder.start();
        webmRecording = true;
        webmButton.textContent = "停止并下载 WebM";
        setStatus(exportStatus, "正在录制 WebM…", "busy");
      } catch (error) {
        setStatus(exportStatus, `WebM 录制启动失败：${error.message}`, "error");
      }
      return;
    }
    webmRecording = false;
    webmButton.disabled = true;
    setStatus(exportStatus, "正在完成 WebM 文件…", "busy");
    try {
      const result = await webmRecorder.stop();
      setStatus(
        exportStatus,
        `WebM 已下载 (${result.bytes.toLocaleString()} bytes, ${result.mimeType})`,
        "ready",
      );
    } catch (error) {
      setStatus(exportStatus, `WebM 录制失败：${error.message}`, "error");
    } finally {
      webmButton.textContent = "录制 WebM";
      webmButton.disabled = !exportSupport.webm;
    }
  });
}

bindPlaybackControls();
bindVideoEvents();
publishState();
syncClockUi();

document.addEventListener("visibilitychange", () => {
  visibilityHidden = Boolean(document.hidden);
  if (visibilityHidden) {
    cancelVideoFrames();
  }
  scheduleVideoLifecycle();
});

window.addEventListener("pagehide", () => {
  pageHideSuspended = true;
  visibilityHidden = Boolean(document.hidden);
  cancelVideoFrames();
  if (webmRecording) {
    setStatus(exportStatus, "页面隐藏或卸载，WebM 录制已中止", "limited");
  }
  webmRecorder?.dispose();
  webmRecorder = null;
  webmRecording = false;
  if (webmButton) {
    webmButton.textContent = "录制 WebM";
    webmButton.disabled = !exportSupport?.webm;
  }
  scheduleVideoLifecycle();
});

window.addEventListener("pageshow", event => {
  if (!event.persisted) {
    return;
  }
  pageHideSuspended = false;
  visibilityHidden = Boolean(document.hidden);
  scheduleVideoLifecycle();
});

window.__moCreativeRegisterFrameHook?.(handleSharedFrame);

window.__moCreativeRegisterReadyHook?.(async ({ instance }) => {
  api = instance.exports;
  bindExportControls();
  scheduleVideoFrames();
  handleSourceReady();
  syncPlayButton();
  publishState();
});
