# Host frames, browser video decode, and export

Mo Creative does **not** decode or encode media in MoonBit. There are two
supported host paths for video-like work, and both end at the same drawing
contract:

1. the **procedural host-frame path** (`examples/frame_player`) generates RGBA8
   frames in JavaScript;
2. the **browser-video path** (`examples/video_player`) lets a hidden
   `<video>` element decode a local WebM file, samples its pixels, and sends
   the resulting RGBA frames to MoonBit;
3. MoonBit copies the bytes into `p5.Image` and draws them with
   `Sketch::image` / `Surface::draw_image`;
4. the browser may export the canvas as PNG or record it as WebM.

The video player labels this boundary directly:
**“browser `<video>` decode → RGBA frames → p5.Image”**. Browsers own file
loading and codec support; MoonBit owns only the pixel container and drawing.

## Two host paths

### Procedural host frames

`examples/frame_player` produces gradients, plasma, or orbital patterns in
JavaScript, uploads each frame through the chunk ABI, and stores it as a
`p5.Image`. This path proves that MoonBit can draw real host-supplied pixels
without any media file or decoder. Pattern generation uses column/row trig
factoring plus precomputed sine, atan2, and orbit-distance tables; sampled
Gradient pixels matched the previous generator exactly, while Plasma and Orbit
differed by at most one channel byte on some pixels. On the MoonBit side, each
full 32-byte `runtime_frame_chunk` validates its offset once and writes eight
words through unchecked byte stores; partial tails and out-of-range offsets
keep the guarded per-byte fallback.

Rendering is on demand. `examples/frame_player/toy_wasm/main.mbt` calls
`sketch.no_loop()` in `_start` before the initial `draw_frame(0.0)`, installs
`draw_scene` as the `sketch.draw` callback, and keeps
`surface.begin_frame()` / `surface.end_frame()` inside `draw_scene` around
`player.advance(s.delta_time)` and `player.draw(s)`. `draw_frame(now_ms)` only
calls `ignore(sketch.frame(now_ms))`. A successful `runtime_frame_end` marks one
pending redraw with `sketch.request_redraw(frames=1)`: a host-frame upload wakes
the next shared-runtime tick (the 30 Hz host hook's upload path draws there),
and `renderHostFrame(true)` calls `api.runtime_tick(performance.now())`
synchronously for initial readiness, pattern changes, and frame-size changes,
so those updates draw immediately even while playback or shared motion is
paused. Invalid dimensions or lengths, or a `set_frame` error, leave the
previous frame intact, report the existing failure flag, and request no
redraw. Once settled, paused direct `runtime_tick` calls and idle shared ticks
enter neither `draw_scene` nor `player.draw`, so the host `#game` `drawImage`
path is not called; shared tick counting and lifecycle guards remain intact.

### Browser `<video>` decode

`examples/video_player` uses a hidden `<video>` element with `muted`,
`playsinline`, `loop`, and `preload="auto"`. The source is
`./assets/sample.webm`, a self-generated VP9 WebM. The browser:

1. loads and decodes the WebM;
2. calls `requestVideoFrameCallback`, with a throttled `requestAnimationFrame`
   fallback when that API is unavailable;
3. draws the decoded video into a 320×180 offscreen Canvas2D;
4. reads the pixels with `getImageData` as straight RGBA8;
5. views the `Uint8ClampedArray` as a `Uint32Array` (all supported browser
   hosts are little-endian, matching WebAssembly memory), uploads eight words
   per chunk through the same chunk ABI used by the frame player, and pads a
   final partial chunk when needed.

MoonBit never receives the WebM file or a codec handle. It receives only width,
height, 32-byte RGBA chunks, and the browser media timestamp. The example’s
`VideoPlayer` stores the latest frame in `p5.Image`, tracks frame count, media
time, and a deterministic FNV-1a digest, and draws it scaled to the 960×540
canvas.

Rendering this path is on demand as well. `examples/video_player/toy_wasm/main.mbt`
calls `sketch.no_loop()` in `_start` before the initial `draw_frame(0.0)`,
installs `draw_scene` with `surface.begin_frame()` / `surface.end_frame()`
around `player.draw(s)`, and leaves `draw_frame(now_ms)` as only
`ignore(sketch.frame(now_ms))`. A successful `runtime_frame_end` marks one
pending redraw, and `uploadDecodedFrame()` consumes it immediately through a
synchronous `api.runtime_tick(performance.now())`, so the initial frame, seeked
frames, resumed playback, `requestVideoFrameCallback` frames, and throttled
rAF-fallback frames draw immediately. While playback and shared motion are
paused, direct `runtime_tick` calls enter neither `draw_scene` nor
`player.draw`, and the host `#game` `drawImage` count stays flat until another
upload commits. A small example-local Toy guard in `handleSourceReady()`
uploads on initial readiness and while playback is active, but skips later
`loadeddata`/`canplay` callbacks while paused so a paused Chromium seek
produces one upload and one synchronous draw rather than a duplicate.
Reduced-motion gating and auto-resume, user pause, lifecycle suspension and
resume, WebM/PNG export behavior, and Toy import/export names and signatures
remain unchanged.

## Frame contract

- Pixels are straight RGBA8, four bytes per pixel, in row-major order starting
  at the top-left pixel.
- `rgba.length()` must equal `width * height * 4`.
- Dimensions must be non-negative and the RGBA buffer may not exceed 64 MiB.
- `Image::from_rgba` copies the input, so later host writes cannot mutate the
  MoonBit image.
- `to_rgba` returns an independent copy. `copy` is a deep copy; mutable pixels
  are never shared.
- Pixel coordinates are zero-based. Out-of-bounds reads and writes raise
  `ImageError::OutOfBounds(x, y)`.
- Alpha is composited by the drawing backend according to the current surface
  contract. The reference Canvas2D Toy uses `source-over` and scales with the
  surface's smoothing setting.

`Image` is a pixel container, not a PNG/JPEG/video decoder. Hosts remain
responsible for obtaining frames from a camera, video element, file decoder,
worker, or procedural generator.

## MoonBit usage

The package-level drawing path is the same for generated and decoded frames:

```moonbit
///|
fn draw_host_frame(
  sketch : @p5.Sketch,
  width : Int32,
  height : Int32,
  rgba : Bytes,
) -> Unit raise @p5.ImageError {
  let image = @p5.Image::from_rgba(width, height, rgba)
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
  sketch.image(image, 0.0, 0.0, width=sketch.width, height=sketch.height)
}
```

Reading and writing a pixel:

```moonbit
let image = @p5.Image::from_rgba(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80")
let top_left = image.get_pixel(0, 0)
image.set_pixel(1, 0, @p5.Rgba::new(255, 128, 0, a=128))
let independent_bytes = image.to_rgba()
```

`Sketch::image` defaults `width` and `height` to the image's pixel dimensions.
Passing a different rectangle scales the image; `opacity` is clamped to
`0..=1`, and `tint` is forwarded to the surface's tint implementation.

## Reference wasm-gc ABI

`examples/frame_player/toy_wasm` and `examples/video_player/toy_wasm` use the
same staged upload ABI:

```text
runtime_frame_begin(width, height)
runtime_frame_chunk(offset, w0, w1, w2, w3, w4, w5, w6, w7)
runtime_frame_end()
runtime_last_frame_ok()
runtime_last_frame_error()
runtime_frame_count()
runtime_set_media_time(ms)
runtime_media_time_ms()
runtime_take_play_toggle()
runtime_tick(now_ms)
```

Frame Player exports `runtime_last_frame_ok` but not
`runtime_last_frame_error`; Video Player and Image Playground export both.

Each chunk carries 32 RGBA bytes as eight little-endian 32-bit words. `offset`
is the byte offset in the staging buffer; the final chunk may contain unused
padding. The Toy bridge validates `offset` once per call: for a full chunk it
requires `0 <= offset <= length - 32` and writes the eight little-endian words
through unchecked `FixedArray` byte stores; partial tail chunks and negative or
out-of-range offsets fall back to the guarded per-byte path, so discarded
padding bytes and no-op offsets leave the staging buffer unchanged.
`runtime_frame_end` validates the staging data through `Image::from_rgba`;
invalid dimensions or lengths leave the previous frame intact and report
bailure to the host. Only a successful commit calls
`sketch.request_redraw(frames=1)`; the failure paths request no redraw. The
shared Canvas2D host checks `base + 32 <= length` before reading each full image
chunk word with `Bytes::unsafe_read_uint32_le`, and its partial-tail branch
keeps the guarded `rgba_word_or_zero`.

The video player calls `runtime_set_media_time` before `runtime_frame_begin`, so
MoonBit records the browser's current media clock without decoding anything.
Both Toys share the on-demand draw contract: `runtime_tick` calls
`ignore(sketch.frame(now_ms))`, and `sketch.frame` enters `draw_scene` only
while a redraw is pending. A successful `runtime_frame_end` marks that pending
redraw, so Video Player's synchronous `uploadDecodedFrame()` tick and Frame
Player's subsequent shared tick or synchronous `renderHostFrame(true)` tick
draw once; invalid frames never wake a draw, and settled paused ticks don't
enter `draw_scene` or call host `drawImage`. Non-finite media timestamps (`NaN`
and `±Infinity`) normalize to `0.0`, and negative timestamps clamp to `0.0`.
`runtime_tick` uses the same finite-timestamp guard as `Sketch::frame`.

Both frame Toys import `examples/browser_canvas/runtime.js`. The shared runtime
owns wasm instantiation, Canvas2D imports, the rAF id, page lifecycle cleanup,
and raw input forwarding; the Toy scripts only generate/upload frames, bind
their controls, and register frame/ready hooks.

## Video player controls and failures

The page provides:

- play/pause;
- a keyboard-accessible seek slider backed by `video.currentTime`;
- a loop checkbox that updates `video.loop`;
- PNG snapshot and WebM recording export buttons.

Autoplay is attempted after the video is ready. If the browser rejects it, the
page shows an explicit **播放视频** entry point instead of a blank canvas.
The Toy reads `matchMedia("(prefers-reduced-motion: reduce)")` at startup and
listens for live `change` events. Under reduced motion, the source video starts
paused, the first decoded frame is uploaded as a static image, the gate explains
the preference, and the same play control can start playback; playback is also
available with Space or P when the canvas is focused. If the preference turns
reduce while the video is playing, the Toy cancels the frame callback chain and
pauses the `<video>` before publishing `reducedMotion: true`,
`motionPaused: true`, and `resumeAfterMotion: true`; uploads, perf samples,
shared runtime ticks, and the media clock stay frozen. If the preference becomes
no-preference while playback was auto-paused, the Toy resumes it and hides the
reduced-motion gate; a video the user paused stays paused, and playback the user
explicitly started under reduced motion continues. An explicit play under
reduce hides the gate and clears the motion-pause flags while `reducedMotion`
remains true.

If the source cannot be loaded or decoded, the page shows a specific message
for network, abort, decode, or unsupported-source errors. It does not throw or
silently leave an empty canvas.

## Page lifecycle

`visibilitychange` hidden and `pagehide` suspend the video Toy. If the source
video is playing, the Toy records that playback was active, pauses the
`<video>`, cancels the pending `requestVideoFrameCallback`, and clears the
callback chain so no decoded frame upload or shared `runtime_tick` continues in
a background tab or bfcache entry. Frame uploads and the shared rAF frame hook
also return early while suspended, keeping `window.__videoPlayerFrameCount`,
`window.__videoPlayerPerfStats.samples`, and the shared runtime tick count
frozen. A video the user paused is not marked for resume.

Returning via `visibilitychange` visible or a persisted `pageshow` re-registers
the frame callback chain and calls `video.play()` again only when playback was
active before suspension. It keeps the source, `readyState`, and seek position
instead of reloading the media; a user-paused video remains paused. Lifecycle
transitions are serialized through a promise queue so rapid hide/show events
cannot leave stale callbacks or unintended playback. `video.play()` rejections
such as `AbortError` caused by suspension are caught and do not show the
autoplay gate or become uncaught page errors; a genuine autoplay rejection
still shows the **播放视频** gate and status message. `pagehide` also disposes
any active WebM recorder and aborts a pending recording.

Reduced-motion preference changes share the same transition queue. If reduce
turns on while a playing video is hidden, the recorded lifecycle resume intent
is converted into `motionPaused`/`resumeAfterMotion`, so returning visible under
reduce keeps the video paused and shows the reduced-motion gate. Clearing the
preference later resumes the previously active playback once visible; a video
the user paused stays paused.

Playback status text distinguishes `正在播放`, `已暂停 paused`, and
`已挂起（页面隐藏 hidden）`. Diagnostics in `window.__videoPlayerState` add
`reducedMotion`, `motionPaused`, `resumeAfterMotion`, `lifecycleHidden`,
`lifecyclePaused`, and `resumeAfterLifecycle` alongside the existing frame,
media, and error fields.

For `examples/frame_player`, `visibilitychange` hidden and `pagehide` suspend
host-frame updates and reset `lastFrameNow`/`lastUploadMs`, so the first frame
after returning advances zero time instead of adding the old hidden-gap delta
(capped at 250 ms). While hidden, `hostFrame` and `renderHostFrame` skip frame
uploads and `runtime_tick`; an active WebM recorder is disposed through the
existing teardown path, its capture track ends, `webmRecording` clears, the
button returns to `录制 WebM` with capability-based disabled state, and
`页面隐藏或卸载，WebM 录制已中止` with `data-state="limited"` appears only when
a recording was interrupted. MoonBit `playing` and `resumeAfterMotion` are not
changed, preserving both user-pause and reduced-motion pause intent. Visible
`visibilitychange` clears visibility suspension, refreshes export controls from
`exportSupport`, preserves the interrupted status once before clearing the
flag, and resumes frame updates only while playback is still active and not
paused by reduced motion; a user-paused player stays paused. `pagehide` sets
`pageHideSuspended`, refreshes `visibilityHidden`, and avoids overwriting or
duplicating an interruption already recorded by hidden visibility. A persisted
`pageshow` clears `pageHideSuspended`, refreshes visibility and host-frame
timestamps, refreshes export controls, preserves the interrupted status once,
and starts a fresh recorder and capture stream on the next click; an idle
hide/show restores the capability summary without a stale interrupted message.
Partial WebM chunks are discarded rather than downloaded. The additive
example-local diagnostics object `window.__framePlayerLifecycle` reports
`visibilityHidden`, `pageHideSuspended`, `lifecycleHidden`, `exportInterrupted`,
and `playing`; the shared runtime `window.__framePlayerState` string remains
unchanged.

## Asset provenance and codec prerequisites

`examples/video_player/assets/sample.webm` is a self-generated 3.2 second
motion graphic: a spiral gradient with two title lines, rendered from FFmpeg
filters. It contains no third-party footage, music, or images. The video stream
is VP9, 480×270, 30 fps, and has no audio. The committed file is 36,176 bytes
(SHA-256
`d77d7900ed48c527c5b3747a0fd2ed969319c363c996708c1d44db6e4be50852`).

Regenerate it from the repository root:

```sh
node scripts/generate-video-asset.mjs
```

The generator requires a local FFmpeg with `libvpx-vp9` and `drawtext` support.
CI does not run FFmpeg; it packages and tests the committed asset.

Packaging and showcase validation classify `.webm` as a video asset under the
shared 8 MiB video budget and record its byte count and SHA-256 metadata; see
[`assets.md`](assets.md). The video player still loads this asset through its
`<video>` element rather than the byte-fetch helper.

The programmatic source frames are deterministic, but libvpx/Matroska output is
not byte-stable across runs or toolchain versions: Segment/Track UIDs and
encoder decisions may change. The documented SHA-256 identifies the committed
asset, not a byte-for-byte regeneration guarantee.

Codec and hosting boundaries:

- CI Chromium decodes the committed VP9 WebM. Chromium, Chrome, and Edge on
  Linux/Windows generally include VP9; Firefox support also depends on the
  platform and build.
- Safari's WebM/VP9 support varies by version and platform. If a target browser
  cannot play this asset, it must supply a different local asset or codec; this
  example makes no “full codec support” claim and does not add H.264 fallbacks
  automatically.
- A static host must support HTTP byte-range requests (`Accept-Ranges: bytes`
  and `206 Partial Content`) for reliable seeking. GitHub Pages does. The
  repository's `npm run serve` server implements ranges; Python's
  `http.server` does not, so use `npm run serve` when checking seek locally.
- Autoplay policy is browser- and context-dependent. Muted autoplay is commonly
  allowed, but the page always provides a click/keyboard entry point when it is
  blocked.

## PNG snapshot

The reusable helper is `examples/creative_canvas/export-tools.js`:

```js
import { downloadCanvasPng } from "./export-tools.js";

await downloadCanvasPng(canvas, "video-player.png");
```

It prefers `canvas.toBlob(..., "image/png")`, falls back to `toDataURL`, and
downloads the resulting blob. It is a browser Canvas2D utility; there is no
MoonBit PNG encoder.

## WebM recording

```js
import { createWebmRecorder, inspectExportSupport } from "./export-tools.js";

const support = inspectExportSupport(canvas);
if (!support.webm) {
  console.warn(support.reason);
} else {
  const recorder = createWebmRecorder(canvas, {
    fps: 30,
    filename: "video-player.webm",
  });
  recorder.start();
  // Later:
  const result = await recorder.stop();
  console.log(result.bytes, result.mimeType);
}
```

The helper uses `canvas.captureStream(fps)` plus `MediaRecorder`, preferring
VP9 WebM, then VP8 WebM, then plain WebM. It reports unsupported environments
with a readable reason, rejects empty output, and does not silently fail. Both
the frame player and video player disable their WebM button and show the reason
when support is missing. `fps` is clamped to `1..120` and non-finite values
fall back to `30`. `stop()` resolves with `{ bytes, mimeType }` after triggering
the download; it rejects when no recording is active, when output is empty, when
`recorder.stop()` throws, or when the recorder emits an error. Recorder errors
discard accumulated chunks and never download a partial file. `start()` refuses
a new recording while a previous `stop()` is still pending. `dispose()` is
idempotent and terminal: it removes recorder listeners, stops capture tracks,
rejects any pending `stop()`, and suppresses the queued final
`dataavailable`/`stop` events so `pagehide` cannot trigger a partial WebM
download. After disposal, `start()` throws and `stop()` rejects with a disposed
error. A failed recorder is torn down so the next `start()` creates a fresh
stream. Normal completion and empty-output failure also remove the recorder
listeners and stop the capture stream tracks before settling, so the canvas is
no longer being captured after `stop()` resolves or rejects; every subsequent
`start()` calls `captureStream(fps)` again for a fresh stream and recorder.

## Browser compatibility and testing

- PNG canvas snapshots are broadly available in modern browsers; the fallback
  path requires `toDataURL`.
- WebM recording depends on `MediaRecorder`, `canvas.captureStream`, and a
  supported WebM MIME type. Availability varies by browser, platform, codec
  build, and headless environment.
- Browser smoke checks that the video reaches `readyState >= 2`, that playback
  advances `currentTime` and `frameCount`, that seeking reaches the requested
  time, that the loop toggle works, and that export controls exist. The video
  player records capture/upload/commit timings in
  `window.__videoPlayerPerfStats`, and smoke fails if their average total
  reaches 25 ms for the initial frame or during playback. Smoke also sends a
  31×2 synthetic frame (248 B, 7 full chunks plus a 24 B partial tail) through
  the typed-word upload sequence, then a 24×2 frame (192 B, last full chunk at
  offset 160 = `length - 32`) followed by invalid offsets `-32`, `-64`,
  `-1000`, `192`, `224`, and `999999999`; every case must finish with
  `frame_end` ok, no non-zero error, frame-count delta 1, and zero pixel
  mismatches, with exact `(17, 34, 51, 255)` channel order on the partial-tail
  frame and `(33, 77, 121, 255)` on the boundary frame. The shared chunk-upload
  probe is also wired to Frame Player and runs on a fresh page for Image
  Playground. Smoke also drives
  `runtime_set_media_time` with `Infinity`, `-Infinity`, `NaN`, `-500`, and
  `321.5` through 1×1 frame uploads and requires the normalized media clock
  (`0`, `0`, `0`, `0`, `321.5`). Smoke also runs video lifecycle probes: hiding
  while playing must set `lifecycleHidden`, `lifecyclePaused`, and
  `resumeAfterLifecycle`, pause the source, show the suspended status, and
  freeze frame count, perf samples, and runtime ticks; returning to visible
  must resume playback, clear the flags, re-register frame callbacks, advance
  frames and ticks, and keep the source and `readyState`; a user pause must
  show `已暂停 paused`, stay paused through hidden and visible transitions, and
  keep counts frozen; persisted `pagehide`/`pageshow` must suspend and resume
  cleanly; a non-persisted `pagehide` must suspend and freeze ticks; and the
  probe requires zero uncaught page errors. It checks capability detection and
  control state, not whether a particular CI browser produces a stable recording. The
  frame-player scenario also injects a fake
  `MediaRecorder` to probe the export helper deterministically: fps
  sanitization, chunk reset across recordings, stop result bytes, capture-track
  teardown and fresh stream/recorder creation after normal and empty-output
  stops, pending/idle stop rejection, recorder error and throwing `stop()`
  recovery, idempotent terminal disposal during active and pending recordings
  without partial downloads, and explicit unsupported reasons. Actual
  recording remains a manual/browser-dependent step.
- A separate frame-export lifecycle probe installs a fake VP9 `MediaRecorder`
  before the Frame Player loads and drives the real `#export-webm` button. It
  requires recording start (`停止并下载 WebM`, `正在录制 WebM…`, `busy`),
  persisted `pagehide` teardown (recorder inactive after one stop call, capture
  track ended, zero downloads, button restored to `录制 WebM`, status
  `已中止`/`limited`, runtime state `hidden`, frame count and ticks frozen over
  260 ms), persisted `pageshow` resume (runtime state `running`, frame count and
  ticks advance, interrupted status preserved, controls enabled), a fresh
  recorder and capture stream on restart, a stopped recording that downloads
  `host-frame-player.webm` with a 4-byte result, and an idle hide/show that
  restores the capability summary without an interrupted message. The probe
  also requires zero uncaught page errors.
- A separate frame-visibility lifecycle probe,
  `results["frame-player"].frameVisibilityLifecycle`, runs on a fresh page
  with a fake VP9 `MediaRecorder` installed before load and descriptor-preserving
  mocks for `document.hidden` and `document.visibilityState` that dispatch
  `visibilitychange`. Playing → hidden → visible must report
  `visibilityHidden=true`, `pageHideSuspended=false`, `lifecycleHidden=true`,
  and `playing=true` while hiding, keep the button at `暂停`, and freeze frame
  count, `window.__framePlayerPerfStats.samples`, and
  `window.__moCreativeRuntimeTickCount` over 260 ms before all three advance on
  visible restore. A user pause must stay `播放` with `playing=false` across
  hidden and visible and keep counts frozen. Starting WebM recording must show
  one `recording` instance, `停止并下载 WebM`, `正在录制 WebM…`/`busy`, and
  zero downloads; hiding must leave it `inactive` after one stop call, end the
  capture tracks, keep zero downloads, restore `录制 WebM` enabled, show
  `已中止`/`limited` with `exportInterrupted=true`, and freeze frames/ticks
  over 260 ms. Visible restore must clear lifecycle flags, resume playback and
  counters, preserve the interrupted status once, and remove stale `busy`
  recording state; retrying must create a second recorder with a fresh capture
  stream and stop to one `host-frame-player.webm` download (`WebM 已下载`/
  `ready`). Idle hide/show must leave no interrupted message or new download and
  restore the capability summary. The probe requires restored visibility
  descriptors and zero uncaught page errors.
- A fresh-page deterministic on-demand frame probe,
  `results["frame-player"].hostFrameOnDemand` (written as
  `entries["frame-player"].hostFrameOnDemand` in the JSON artifact), installs a
  pre-load `CanvasRenderingContext2D.prototype.drawImage` spy that counts only
  calls whose `this?.canvas?.id === "game"`, excludes offscreen/export canvases,
  and restores and verifies the original descriptor in a `finally` block;
  spy-restore failure or any page error fails the probe. With no-preference
  motion it waits for `running`, playing state, initial `frameCount >= 1`,
  `__framePlayerPerfStats.samples >= 1`, a non-blank canvas, and at least one
  observed draw, then clicks `#play-toggle` and waits until the button reports
  `播放`/`aria-pressed=false`, lifecycle `playing=false`, and shared motion is
  paused. The 150 ms pause settle must be stable. Eight direct exported
  `runtime_tick` calls with strictly increasing timestamps beyond the last tick
  must leave drawImage calls, samples, frameCount, ticks, hash, and distinct
  colors unchanged, and a 400 ms idle window must stay stable. Selecting pattern
  `"1"` while paused must commit one upload and frame with one synchronous draw,
  a non-blank canvas with at least six distinct colors, and a changed hash, then
  settle; selecting frame size `"320x180"` must do the same again. Resuming
  through `#play-toggle` and measuring a 600 ms playing window requires positive
  upload samples and shared ticks, `drawImageDelta === samplesDelta`, and changed
  canvas pixels with at least six distinct colors. The probe records initial,
  paused, idle, pattern, frame-size, and playing snapshots, deltas, hashes,
  distinct colors, spy restoration, and page errors.
- A fresh-page deterministic on-demand video probe,
  `results["video-player"].hostFrameOnDemand` (under `entries` in the JSON
  artifact), uses the same pre-load `#game`-only `drawImage` spy and
  descriptor-restoration contract. With no-preference motion it waits for
  `readyState >= 2`, initial frame count/samples, an initial draw, and a
  non-blank canvas, clicks `#start-playback` only when the autoplay gate is
  exposed, then pauses through `#play-toggle` and requires `video.paused`,
  `__videoPlayerState.paused`, `播放`/`aria-pressed=false`, and stopped shared
  ticks. The 180 ms pause settle and a 400 ms idle window remain stable. Eight
  direct exported `runtime_tick` calls with increasing timestamps leave
  drawImage calls, samples, frameCount, ticks, hash, and media clock unchanged.
  A paused seek through the `#seek` input event to a different finite target
  must commit one upload and frame with one draw, changed pixels, a non-blank
  canvas with at least six distinct colors, and then stay stable for 400 ms
  with no media-clock movement. Resuming through `#play-toggle` and measuring a
  600 ms playing window requires positive upload samples and ticks,
  `drawImageDelta === samplesDelta`, and changed pixels with at least six
  distinct colors. The probe records all snapshots, deltas, hashes, distinct
  colors, spy restoration, and page errors.
- Performance smoke measures the video player with the same CI floor as other
  entries. Its FPS statistic is derived from shared `requestAnimationFrame`
  intervals, so it reports shared runtime loop cadence (60 fps in the local
  headless Chromium run) rather than canvas draw cadence. Video Player's
  canvas redraws now follow committed decoded-frame uploads (about 30 Hz for
  the 30 fps asset), while Frame Player's draws follow committed host-frame
  uploads; the deterministic `hostFrameOnDemand` probes gate those draw counts
  directly instead of using rAF cadence as a draw-rate proxy.

## Limitations

- No built-in video file decoding, image decoding, or MoonBit-side playback.
- No native PNG/WebM encoder or native export path.
- No MoonBit audio pipeline, MoonBit asset loader, or MoonBit `loadImage`;
  browser image decoding and the MoonBit `p5.Image` filter path are documented
  in [`image.md`](image.md), and the audio example's browser-host WAV fixture
  decoding is documented in [`audio.md`](audio.md). The reusable browser
  budgeted loader for image and audio bytes lives in `asset-loader.js` and is
  documented in [`assets.md`](assets.md); the video path remains the browser
  `<video>` element.
- Text metrics are host-provided rather than built into MoonBit: the
  typography playground uses Canvas2D `measureText` and MoonBit line layout.
  There is no MoonBit font decoder or complex shaping; see
  [`typography.md`](typography.md).
- No automatic codec/container negotiation or bundled fallback asset.
- WebM recording can be unavailable or unstable in some headless/CI browsers;
  unsupported states must be surfaced, never hidden.
- An aborted WebM recording during hidden visibility, `pagehide`, or bfcache is
  discarded rather than finalized; partial chunks are not downloaded.

For deterministic native coverage, `examples/frame_player/sketch` and
`examples/video_player/sketch` supply synthetic RGBA frames and assert
dimensions, pixel digests, `draw_image` arguments, validation behavior, and
media-clock bookkeeping without a browser.
