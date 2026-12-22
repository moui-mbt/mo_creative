# Performance and soak quality gates

This page documents the repeatable performance checks for the thirteen showcase
entries, the deterministic native/wasm-gc soak checks for the reusable core, and
OS peak-RSS evidence for isolated native soaks. The checks are regression gates,
not a claim that every device or host reaches a particular frame rate.

## Browser performance smoke

`scripts/perf-smoke.mjs` builds no data of its own: it reads the built
`_site/games.json`, serves `_site/` from a local static server, and opens every
entry in headless Chromium with Playwright at 1280×720, device scale factor 1,
and normal (non-reduced) motion.

Before the entry loop it loads the showcase home at 390×844, waits for
`networkidle`, and records the decoded body size of every document, stylesheet,
script, font, and fetch response. The guarded mobile hero deliberately leaves
its iframe unloaded until activation, so this sample covers the page shell
rather than the Generative Orbit runtime. The initial payload must stay within
240 KiB, must not request any deferred poster image, and must not request any
`/sketches/generative-orbit/` resource before activation. Desktop, where the
touch guard is absent, still loads the live hero immediately. Decoded sizes are
used so the gate does not depend on the static server's compression settings;
production GitHub Pages transfer is smaller. Crossing back into the guarded
width or coarse-pointer state unloads the hero iframe again, so the wasm demo
does not keep animating behind the mobile overlay.

The same browser page then scrolls through the home until all nine poster
runners report `data-poster-loaded`. This second sample records the decoded
image responses, requires every poster to be served from its WebP source,
rejects any PNG poster request, requires one responsive WebP candidate per
poster, and fails above 160 KiB. It also checks the selected `currentSrc`
against the candidate implied by the dynamic `sizes` value and device pixel
ratio. At 390×844 DPR1 all nine posters select their 640w variants and decode
129,504 B instead of 330,138 B of full-size WebP. Browser smoke separately
scrolls the home at 1280×720 DPR1 and at 390×844 DPR2/DPR3 to cover the
640w/960w/1280w branches, verifying the expected candidate file and one request
per poster. The PNG files remain committed as the `<picture>` fallback and as
the documented screenshots; the gate measures the WebP path that current
Chromium selects.

For each entry the script:

1. waits for the page's `data-state-key` to become `running`;
2. records `requestAnimationFrame` timestamps for 45 warmup frames, then discards
   them;
3. records 120 measured frame intervals and reports average FPS, p50, p95, and
   the longest interval;
4. for `frame-player` and `particle-type`, runs an
   additional 600 target frames as a short sustained soak;
5. for `image-playground`, cycles Invert, Threshold, Blur, and Grayscale at
   about 120 ms intervals during the measured run, so filter switching and
   redraw are included in the frame statistics;
6. for `typography-playground`, cycles text, font size, alignment, and letter
   spacing at about 120 ms intervals during the measured run, so host
   `measureText`, MoonBit relayout, and redraw are included in the statistics;
7. for `audio-reactive-visualizer`, measures the running synthetic fallback
   animation without opening an `AudioContext`, so the result covers the
   MoonBit update/draw path plus the feature-packet ABI but not sound output,
   fixture fetch/decode, or loop playback;
8. records page errors and failed requests;
9. takes a forced-GC heap sample before and after the sustained run through the
   Chromium DevTools Protocol (`HeapProfiler.collectGarbage` followed by
   `Runtime.getHeapUsage`), and records `performance.memory` when Chromium
   exposes it.

The measured FPS is derived from the observed rAF interval, not from a
wall-clock FPS counter. Intervals are sorted before the nearest-rank p50 and p95
calculation. `maxFrameMs` is the longest observed interval, so it catches a
single visible stall even when the average is acceptable.

## CI floor

The following values are the blocking floor in `scripts/perf-smoke.mjs`. A
violation exits non-zero and fails the browser job. The values are intentionally
looser than a desktop animation target because CI runners are headless,
shared, and occasionally noisy.

| Gate | CI floor |
| --- | ---: |
| Entry loads and has no page errors or failed requests | required |
| Average FPS | ≥ 20 |
| p95 frame interval | ≤ 100 ms |
| Longest frame interval | ≤ 500 ms |
| Sustained JS heap growth (`frame-player`, `particle-type`) | ≤ 24 MiB |
| Wasm linear-memory growth (all entries; 120-frame window, 600-frame soak entries) | ≤ 8 MiB; exported `memory` handle required |
| Mobile home initial decoded payload | ≤ 240 KiB; zero deferred posters; zero guarded-hero requests |
| Scrolled mobile home posters | nine WebP images, one candidate per poster, zero PNG posters, ≤ 160 KiB |

The heap figure is the change in the post-GC V8 heap between the start and end
of each measured window (120 frames, or 600 frames for the two soak entries).
It includes wasm-gc GC objects allocated by the module, but native allocation,
GPU memory, and device memory are outside it. Every
packaged module now exports a standard wasm `memory` handle, so the report
also samples `window.__moCreativeRuntime.instance.exports.memory.buffer`
before and after each measured window and records `memory.wasmLinearMemory`
with `before`, `after`, `growthBytes`, and `growthPages`. A missing handle or
growth above 8 MiB (128 pages) fails the entry; the handle is not inferred
from the V8 heap. A browser that does not expose `performance.memory` is
recorded as unavailable rather than being given invented data; the CDP heap
sample remains the primary source.

The current thirteen-entry cleanup baseline measures 90,577 decoded bytes
across 3 requests: 44,134 B of documents, 33,200 B of stylesheets, and 13,243 B
of scripts. Removing the former Yiren Autochess home card from the showcase
index cuts 942 B from the previous 91,519 B shell without changing the
stylesheet or script payloads. No Generative Orbit resource or poster image
was requested before activation. Scrolling to all nine posters at 390×844 DPR1
decodes 128,832 B of 640w WebP across 9 WebP requests and 0 PNG requests, down
from 2,473,745 B of PNG poster fallbacks and 329,284 B of full-size WebP. At
1280×720 DPR1 the desktop gallery selects seven 640w, one 960w, and one 1280w
poster; mobile DPR2 selects nine 960w (226,504 B), and mobile DPR3 selects nine
1280w (329,284 B).
The previous mobile sample, when the guarded hero loaded eagerly, was 158,673 B
across 8 requests, including 44,095 B of hero wasm. The 240 KiB ceiling leaves
room for small improvements while catching accidental eager images, hero
loading, or new runtime dependencies. Tapping the mobile guard loads the same
live hero payload on demand; closing it removes the iframe source so the wasm
animation stops.

The nine full-size poster WebP files and their 640w/960w variants are encoded
with libwebp at quality 84 and compression level 6; the variants use Lanczos
downscaling. After regenerating screenshots, run `npm run images:webp` to
refresh the siblings (including the GitHub README gallery) and the 18 poster
variants. The build copies every responsive candidate, WebP source, and PNG
fallback referenced by the showcase from `docs/images/` and fails if any file is
missing. Link smoke parses the WebP headers to verify all 27 poster candidates
match their width descriptors. Variant storage totals 128,832 B for 640w and
226,504 B for 960w; the nine full-size poster WebPs total 329,284 B and the
nine poster PNGs total 2,473,745 B. The fourteen README WebP files total
847,504 B, 86% smaller than the 5,886,771 B PNG originals; the full-page
showcase screenshot alone drops from 2,798,033 B to 441,416 B. The cleanup
refresh changed 40 of the 46 retained image files (13 PNG and 27 WebP); all
four Image Playground files and Typography Playground's 640w/960w variants
stayed unchanged. After the private-repository cleanup and image refresh, the
rebuilt `_site` totals 5,223,514 B across 129 files: the Yiren home card and its
two image files are removed, reducing the showcase index to 44,134 B, and the
390×844 mobile home shell measures 90,577 B across 3 requests (44,134 B of
documents, 33,200 B of stylesheets, and 13,243 B of scripts). The scrolled
640w WebP poster payload is 128,832 B.

Browser smoke records the hero recovery in `results.home.heroRecovery` by
holding the first `/sketches/generative-orbit/index.html` request, installing a
simulated clock, and advancing 13 seconds. At 390×844 the timeout produces an
assertive `互动演示载入超时` alert, clears `aria-busy`, leaves the guarded iframe
`inert` without `is-hero-loaded` or `is-interactive`, and focuses a 66×44 px
retry target whose visible text is 14 px with a 3 px focus-visible outline; the
overlay uses a 1 px inset, 19 px radius, and z-index 4 above the deactivate
control at 390×844, 320×667, 568×320, and 844×390 without overflowing.
Retrying issues the exact initial source and `?retry=1` (two requests), restores
the polite status and `aria-busy`, then clears the overlay and completes guarded
activation with focus on the iframe. Deactivation clears `src`, all state
markers, and the overlay while restoring the guard and `点按互动` focus. The
390 → 1280 → 390 mode-change path replaces the stale error with a fresh exact
source request at desktop width, loads with no visible guard or error controls,
and unloads on guarded return; desktop initial-only, retry, and late-load paths
clear the alert normally, return desktop retry focus to the iframe, and report
zero page errors. The final local performance run has no entry regression: all
13 entries stay at 59.5–60 fps with 16.7–16.8 ms p95, 16.8 ms maximum except
33.4 ms once in Image Playground, 0 B wasm linear-memory growth, and zero
guarded-hero requests on the mobile shell.

## Local 60 FPS target

The CI floor is not the product target. On a local 60 Hz desktop, the
game/sketch entries should normally run near 60 FPS with p95 interval near one
display interval. A reasonable local regression target is average FPS near 60
and p95 below roughly two display intervals (33.3 ms), but this target is not
used as a pass/fail condition because it is display- and runner-dependent.

`frame-player` intentionally uploads host-generated frames at about 30 FPS
(`FRAME_INTERVAL_MS = 1000 / 30`). `video-player` uploads decoded video frames
from `requestVideoFrameCallback`, with a 30 FPS rAF fallback, so it also follows
the source video cadence. Their local target is that cadence, not 60 FPS for
every rAF callback. `image-playground` has no fixed source cadence; its local
target is normal rAF. Before the 2026-12-13 image-upload host change, headless
Chromium measured a three-run median of 30.00 FPS while cycling filters; the
three-run median after the change was 36.55 FPS. Its gate remains the same CI
floor rather than a fixed 60 FPS target; the later content-digest cache raised
local runs to roughly 40 FPS.
`typography-playground` also runs on normal rAF and remained near 60 FPS while
cycling text and font parameters in the reference run. `audio-reactive-visualizer`
runs on normal rAF with the synthetic fallback; enabling Web Audio or decoding
and looping the optional WAV fixture is a separate user gesture and is not part
of the performance gate.

### 2026-12-15 shared-runtime lifecycle check

`scripts/browser-smoke.mjs` now dispatches `pagehide` after each entry's normal
checks and asserts that `window.__moCreativeRuntimeTickCount` does not advance
for 250 ms. In the local reference run, all thirteen entries staged at that time
reported identical counts before and after `pagehide`; current `main` applies
the same check to all thirteen entries. The shared
`examples/browser_canvas/runtime.js` is 1,502 lines and is staged into every Toy
zip; the five game `toy.js` files total 5 lines, down from 2,965 lines, because
Canvas hosting and input semantics no longer live in game JavaScript.

### Reference baseline

The following is a local reference run on 2026-12-12, not a cross-device
guarantee. The complete machine-readable result is
`artifacts/perf-smoke.json`; CI produces its own artifact on each run.

| Entry | Measured intervals | Average FPS | p50 | p95 | Longest |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moon Runner | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Star Merge | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Meteor Break | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Moon Snake | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Platformer Lab | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Generative Orbit | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Particle Type (600-frame soak) | 600 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| P5 Playground | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Host Frame Player (600-frame soak) | 600 | 38.02 | 33.3 ms | 33.4 ms | 33.5 ms |
| Video Player | 120 | 37.31 | 33.3 ms | 33.4 ms | 33.4 ms |
| Image Playground (33 filter switches) | 120 | 28.57 | 33.3 ms | 50.0 ms | 66.7 ms |
| Typography Playground (16 text/size/alignment cycles) | 120 | 60.01 | 16.7 ms | 16.7 ms | 16.8 ms |
| Audio Reactive Visualizer (synthetic fallback) | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |

The two sustained entries showed 6,504 B for Particle Type and 80,248 B for
Host Frame Player of JS heap change in that reference run, well below the 24 MiB
CI floor. P5 Playground measured 5,400 B, Video Player 2,728 B, Image Playground
-16,416 B, and Typography Playground 19,352 B over their 120-frame runs; Audio
Reactive Visualizer measured 3,392 B; Platformer Lab measured -5,732 B. Heap
values vary between runs and should be read from the artifact rather than
treated as a fixed benchmark.

### 2026-12-13 image-upload follow-up

The 640×360 RGBA image is redrawn every frame, so the old host performed
28,800 `image_chunk` calls per frame. Each call allocated a temporary
eight-element JavaScript array and a new `DataView`, and `begin_image`
allocated a new `ImageData` every frame. The host now caches one `DataView`,
removes the array for full chunks, reuses one matching `ImageData`, clears it to
preserve blank-buffer semantics, and validates dimensions and the 64 MiB bound
before allocation. The MoonBit packer writes full 32-byte chunks without a
per-chunk closure. The 32-byte Toy ABI is unchanged.

Three consecutive `npm run perf` runs on the same local headless Chromium gave:

| Metric | Before median | After median | Change |
| --- | ---: | ---: | ---: |
| Average FPS | 30.00 | 36.55 | +21.8% |
| p95 frame interval | 50.0 ms | 49.9 ms | Within run noise |
| 120-frame JS heap growth | 16,360 B | 16,360 B | Unchanged |

The after runs were 32.58, 36.81, and 36.55 FPS; all three exceeded the before
runs (27.48, 30.51, and 30.00 FPS). A later full-gate run measured 32.29 FPS,
still above every before run but below the three-run after median, so the
throughput gain has noticeable run-to-run variance. These are local
measurements, not a cross-device promise. At that point the full RGBA export
copy in `examples/browser_canvas/host.mbt::draw_image` remained the next
ABI-sensitive optimization target.

### 2026-12-19 image content cache

`p5.Image::content_digest()` now fingerprints the current RGBA buffer, and the
shared Canvas2D host caches uploaded images by that digest. The cache retains
at most eight entries or 32 MiB, evicts least-recently-used entries, and commits
each upload to a dedicated offscreen canvas so `draw_image` can draw it
directly. Idle staging buffers are capped separately at four entries or 4 MiB
so large images cannot accumulate outside the active cache. Unchanged images
therefore skip the full `to_rgba()` copy and the 28,800 `image_chunk` calls
previously made for every 640×360 frame. Pixel writes, `resize`, and in-place
filters invalidate the digest; the old 32-byte Toy ABI remains unchanged.
`npm run smoke` reads the runtime's cache counters during Image Playground and
fails if a stable frame repeats an upload, if hits stop growing, or if active
and idle buffers exceed their bounds after more than eight distinct digests
force LRU eviction.
It also asserts `medium` canvas smoothing, exercises runtime frame-size changes,
and fails when a host frame's generation plus upload averages 25 ms or more.

Local runs moved Image Playground from a 35.17 FPS baseline to roughly
39.4–40 FPS. A follow-up audit of the remaining 33.4 ms p95 found that upload
work was not the bottleneck: host frame generation averaged about 3.5 ms and
the 32-byte chunk upload about 0.3 ms per 240×135 frame. The shared Canvas2D
host was using `imageSmoothingQuality = "high"`, and software-rendered
Chromium needed more than one vsync to resample both the 240×135 and 640×360
images up to 960×540. Switching the default to `medium` moved the same local
gate to Image Playground 60.00 FPS / 16.7 ms p95 and Host Frame Player
59.90 FPS / 16.7 ms p95. A temporary 128-byte chunk experiment produced no
meaningful gain and was removed. These remain local measurements rather than a
cross-device guarantee.

### 2026-12-19 image host ABI boundary checks

`window.__moCreativeRuntime.imports` exposes the shared host imports to the
Playwright harness so `browser-smoke` can probe the image ABI directly instead
of relying only on the thirteen showcase flows. The Image Playground scenario
verifies that zero, negative, fractional, NaN, Infinity, unsafe-byte-length,
and over-64-MiB dimensions return `0` from both `begin_image` and
`begin_cached_image` without changing cache statistics. It also verifies
out-of-range, fractional, non-finite, and invalid-handle chunk calls are
no-ops, partial chunks retain zero-filled pixels, trailing chunk words past the
RGBA buffer are ignored, a reused staging buffer is cleared, invalid
`draw_image` sizes do not paint, and `cached_image_ready` returns `0` for an
unknown handle.

The same probe uploads a deterministic 640×360 image through
`begin_cached_image`, `image_chunk`, and `commit_cached_image`, then checks
nine pixels across chunk boundaries and the final pixel against the expected
pattern. This keeps the real 28,800-chunk path covered alongside the negative
ABI checks.

### 2026-12-20 host export and input boundary checks

The frame-player smoke scenario also imports `export-tools.js` and injects a
fake `MediaRecorder` to exercise recorder transitions without depending on the
CI browser encoder. It verifies `fps` clamping (`Infinity`→30, `999`→120,
`0`→1), chunk reset between recordings, stop bytes and download filenames,
one capture track stopped per normal or empty-output stop, fresh
`captureStream`/`MediaRecorder` creation on restart, idle and pending-stop
rejection, recorder-error and throwing-`stop()` recovery with no partial
download, terminal idempotent disposal during active and pending recordings,
and explicit unsupported reasons.

The shared runtime probe uses `window.__moCreativeRuntime.imports` and the
additive `window.__moCreativeRuntime.localPoint` mapping. It verifies that
invalid Unicode code points (out-of-range values, surrogates, fractional and
non-finite numbers) are ignored without throwing, valid code points still
measure, non-finite font sizes use the 1px fallback, non-finite color channels
normalize to `0` instead of retaining stale fill styles, non-finite tint
channels do not inherit a previous tint, non-finite `draw_image` geometry paints
nothing, and `localPoint` returns `null` for zero, negative, or non-finite
canvas rectangles and client coordinates. A synthetic `pointerdown` on a
zero-size canvas must not be captured or call `preventDefault`, while a valid
pointerdown still consumes the event.

### 2026-12-20 image chunk ABI and cache bounds

`examples/browser_canvas/runtime.js::image_chunk` again binds the fixed
ten-parameter `moon_game_canvas` signature (handle, chunk, and eight little-
endian words) instead of collecting a rest array on every call. Full chunks
issue eight direct `setInt32` writes; only the final partial chunk builds a
word list for the bounds-filtered loop. Extra arguments beyond the eighth word
are ignored, so a malformed call cannot overwrite the next chunk. A local
browser microbenchmark of 28,800 calls did not isolate a stable wall-clock
gain (direct-argument medians were about 4.4–4.5 ms before and after), so this
restores the documented implementation and removes allocation risk in less
optimized engines rather than claiming a measured throughput improvement.

The upload cache now enforces its documented eight-entry / 32 MiB bound even
when a single image exceeds 32 MiB. Such images use one transient staging entry
(up to the 64 MiB host limit) and are never inserted into the persistent digest
cache; `examples/browser_canvas/host.mbt::draw_image` releases transient handles
through `host_release_image`, backed by the additive `release_image` runtime
import. `end_image` keeps its disposal semantics: cached handles remain ready
after `release_image` and are removed from the digest LRU cache by `end_image`.
When LRU eviction recycles a staging buffer from the free list, its bytes are
cleared before the new handle begins, preserving zero-filled partial-chunk
semantics.

`npm run smoke` now verifies that a 2048×4097 image (33,562,624 RGBA bytes, just
above the cache cap) receives a valid handle while persistent cache statistics
stay unchanged, reports not-ready and releases its handle through
`release_image`, and gets a fresh handle on a same-digest retry. It also
verifies that `release_image` retains a cached handle while `end_image` disposes
it, forces LRU eviction and partial-chunk writes into a recycled 2×2 buffer to
require zero-filled unwritten pixels, and passes a ninth word to chunk 0 of the
deterministic 640×360 upload to confirm pixel 8 stays intact.

### 2026-12-20 video frame upload word view

Video Player previously repacked each 320×180 RGBA `ImageData` buffer into
32-byte chunks by calling `packWord` eight times per chunk—57,600 calls with
four byte reads each per frame. `uploadDecodedFrame` now creates one
`Uint32Array` view over the existing `Uint8ClampedArray` buffer (a little-endian
browser host matching WebAssembly memory) and passes eight words directly to
`runtime_frame_chunk`; the final partial chunk is padded when the word count is
not divisible by eight. `window.__videoPlayerPerfStats` records sample count and
capture/upload/commit/total timings, and browser smoke fails if the average
total reaches 25 ms during the initial or playing upload, if playback does not
advance `frameCount`, or if a 31×2 synthetic upload through the typed-word
sequence fails to paint the exact `(17, 34, 51, 255)` center pixel. The synthetic
probe covers a partial tail chunk.

A local headless Chromium microbenchmark alternated the old `packWord` loop and
the typed-word loop on the real runtime exports for 240 frames per
implementation (8 samples × 30 frames) on the optimized build. Four runs gave:

| Metric | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| Full 320×180 upload (begin + chunks + end) | 1.24 ms (1.23–1.25 ms) | 1.13 ms (1.12–1.17 ms) | about 9% lower |
| Chunk loop only (7,200 calls per frame) | 0.71 ms (0.71–0.74 ms) | 0.62 ms (0.61–0.62 ms) | about 13% lower |

The baseline-built page run in the same harness showed the same median
direction (full upload 1.25 ms → 1.18 ms; chunk loop 0.74 ms → 0.63 ms), though
one baseline run had overlapping full-upload ranges, so the gain is modest and
browser-dependent. During local playback the optimized page averaged 3.84–4.40
ms capture + upload + commit per frame with a 7.9–9.0 ms worst sample. These are
local diagnostics, not CI thresholds; the 25 ms smoke gate and the exact-pixel
probe are CI checks.

### 2026-12-20 non-finite playback clock checks

`Sketch::frame(now_ms)` now rejects non-finite timestamps before touching the
lifecycle clock, and `Sketch::frame_rate`, `FramePlayer`, `VideoPlayer`, the
Platformer Lab advance clock, and the Star Merge / Meteor Break / Moon Snake
Toy clocks apply the same finite guard. Native tests exercise `Sketch::frame`,
`Sketch::frame_rate`, `FramePlayer::set_speed` / `advance`,
`VideoPlayer::set_frame` / `set_media_time`, and `PlatformerGame::advance` with
`NaN` and `±Infinity`. Browser smoke drives the Video Player Toy's exposed
`runtime_set_media_time` with `Infinity`, `-Infinity`, `NaN`, `-500`, and
`321.5`, uploading a 1×1 frame each time and requiring the reported media clock
to be `0`, `0`, `0`, `0`, and `321.5`. These direct probe uploads do not enter
`window.__videoPlayerPerfStats`, so the 25 ms host-frame budget and upload
benchmark results above are unchanged.

### 2026-12-20 audio background lifecycle check

The Audio Reactive Visualizer Toy now suspends its `AudioContext`, clears its
220 ms synth pattern interval, and stops any looping fixture source when the
document becomes hidden or `pagehide` fires. Returning to a visible page or a
persisted `pageshow` resumes the context when sound is enabled, reapplies
master gain and source routing, and restarts the cached fixture loop and timer
without another WAV fetch. Browser smoke verifies that runtime ticks, audio
packets, feature packets, and `patternStep` stay frozen while hidden and
resume when visible; the generic shared-runtime `pagehide` tick stop check
still runs after the audio probe. Muted audio also stays suspended across
visibility changes until an explicit re-enable. This is a
resource/lifecycle guard rather than a new FPS gate.

### 2026-12-20 video background lifecycle check

The Video Player Toy now pauses an actively playing `<video>`, cancels its
`requestVideoFrameCallback` chain, and stops decoded-frame uploads and shared
runtime ticks when the document becomes hidden or `pagehide` fires. Returning
via visible `visibilitychange` or a persisted `pageshow` resumes playback only
if it was active before suspension, re-registers the callback chain, and keeps
the current source and seek position; a user-paused video stays paused and
status text distinguishes suspended, paused, and playing states. Browser smoke
verifies that `window.__videoPlayerFrameCount`,
`window.__videoPlayerPerfStats.samples`, and
`window.__moCreativeRuntimeTickCount` stay frozen while hidden and advance
after resume, that manual pause survives hide/show transitions, that persisted
`pagehide`/`pageshow` suspend and resume cleanly, and that the generic
shared-runtime `pagehide` tick stop check still runs after the video probe.
This is a resource/lifecycle guard rather than a new FPS gate.

### 2026-12-21 frame export lifecycle check

The Frame Player Toy now mirrors Video Player's `pagehide` recording cleanup
and restores bfcache state. When `pagehide` fires during a WebM recording, the
browser-host recorder is disposed, the capture track is ended, the button
returns to `录制 WebM`, and the status becomes
`页面隐藏或卸载，WebM 录制已中止` with `data-state="limited"`; `webmRecording`
no longer stays `true`, so a later click cannot hit a disposed recorder. A
persisted `pageshow` resets `lastFrameNow`/`lastUploadMs`, refreshes export
controls, preserves the interrupted status, and allows a fresh recorder and
capture stream on restart; an idle hide/show restores the capability summary.

Browser smoke's dedicated frame-export lifecycle page injects a fake VP9
`MediaRecorder` before load. In the 2026-12-21 local run, the first recorder
stopped once (one capture track `ended`, zero downloads) while persisted
`pagehide` kept frame count and runtime ticks frozen over 260 ms; persisted
`pageshow` moved runtime state back to `running` and advanced 14 → 16 frames
and 29 → 32 ticks. Restarting created a second recorder with a fresh capture
stream; stopping downloaded a 4-byte fake WebM as `host-frame-player.webm`
(`WebM 已下载 (4 bytes, video/webm;codecs=vp9)`), and an idle hide/show
restored `PNG 快照可用 · WebM 录制可用 (video/webm;codecs=vp9)` without stale
interrupted text. The probe requires zero uncaught page errors. This is a
lifecycle/resource guard, not an FPS or export-quality gate.

### 2026-12-21 frame visibility lifecycle check

Host Frame Player now suspends host-frame uploads and shared runtime ticks on
`visibilitychange` hidden and `pagehide`, resets `lastFrameNow`/`lastUploadMs`
so visible recovery advances zero hidden-gap time instead of the capped 250 ms
delta, and disposes an active WebM recorder on either lifecycle transition.
The additive `window.__framePlayerLifecycle` snapshot records
`visibilityHidden`, `pageHideSuspended`, `lifecycleHidden`, `exportInterrupted`,
and `playing` without changing the shared `window.__framePlayerState` string or
MoonBit playback intent.

In the 2026-12-21 local browser-smoke run, playing baseline counts were 8
frames, 8 perf samples, and 17 runtime ticks; hiding kept all three frozen
over 260 ms while diagnostics reported
`visibilityHidden=true`, `pageHideSuspended=false`, `lifecycleHidden=true`,
`exportInterrupted=false`, `playing=true`, and the button stayed `暂停`.
Visible restore advanced to 9/9/19 with all lifecycle flags clear and playback
still active. User pause froze at 12/12/26 through hidden and visible 260 ms
periods, kept `播放` and `playing=false`, and did not auto-resume.

During an active WebM recording, hidden visibility left the fake recorder
`inactive` after one stop call, ended all capture tracks, produced zero
downloads, restored `录制 WebM` enabled, and showed
`页面隐藏或卸载，WebM 录制已中止`/`limited` with `exportInterrupted=true`; frame
counts stayed frozen at 16/16/36 over 260 ms. Visible restore advanced to
17/17/38, cleared lifecycle flags, and preserved the interrupted status once
with no stale `正在录制 WebM…` state. Retrying created a second recorder with a
fresh capture stream and live track; stopping it downloaded one 4-byte
`host-frame-player.webm` (`WebM 已下载 (4 bytes, video/webm;codecs=vp9)`/
`ready`). Idle hide/show froze at 21/21/49, resumed to 22/22/51, kept the one
prior download, and restored
`PNG 快照可用 · WebM 录制可用 (video/webm;codecs=vp9)` without an interrupted
message. The probe restored the mocked visibility descriptors and observed
zero uncaught page errors. This is a lifecycle/resource guard, not an FPS gate.

### 2026-12-21 video reduced-motion live check

Video Player's Toy now listens to `matchMedia(...).change` instead of reading
the reduced-motion preference once at startup. Browser smoke's dedicated
`videoReducedMotion` page probe drives no-preference playback → live reduce
pause → explicit play under reduce → clear preference while playing → user
pause → reduce while paused → clear preference → auto-pause/auto-resume →
hidden preference handoff. In the 2026-12-21 local run, playback reached 9
frames and 16 runtime ticks before reduce; live reduce paused at 10 frames, 10
perf samples, 18 ticks, and `currentTime` 0.4958, which stayed frozen over
280 ms. Explicit play under reduce advanced to 13 frames and 24 ticks; clearing
the preference while playing continued to 15 frames and 30 ticks. Reducing
while the user had paused froze at 19 frames/42 ticks, and clearing the
preference kept the video paused and frozen. Auto-pause then clearing reduce
resumed to 23 frames/49 ticks. While hidden, switching to reduce converted the
lifecycle resume intent to motion-pause intent and froze at 24 frames/51 ticks
(`currentTime` 1.2604); returning visible under reduce stayed paused, and
clearing the preference resumed playback to 25 frames/53 ticks. The probe
requires zero uncaught page errors. This is a lifecycle/preference guard, not
an FPS gate.

### 2026-12-21 shared host lifecycle check

The shared Canvas2D runtime now suspends the opt-in ambient score and audio cues
on hidden `visibilitychange` and `pagehide`, resumes only a previously started
score on visible `visibilitychange` or persisted `pageshow` when lifecycle is
not hidden, and suppresses cues while `pageHidden || pageHideSuspended`. The
deterministic Moon Runner probe intercepts entry HTML to opt into
`data-ambient-score="pentatonic"`, installs fake `AudioContext`/
`webkitAudioContext` and wrapped `setInterval`/`clearInterval` before load, and
controls `document.hidden`/`visibilityState` with real `visibilitychange`
events.

In the 2026-12-21 local run, the full sequence used one fake context, one audio
master, three drones, 17 oscillator nodes (three drones plus 14 scheduled
tones), 23 gain nodes, four filters, three buffer nodes, 161 runtime ticks,
four `resume` calls, four `suspend` calls, and four timer create/clear pairs;
zero intervals were active after the final non-persisted `pagehide`. Hidden
visibility froze at 49 ticks and `currentTime` 0.515 over 260 ms, persisted
`pagehide` froze at 65 ticks / 0.776, while hidden `play_sound(2)` changed
resume, suspend, oscillator, and tone counts by 0. Visible restore resumed one
interval to 65 ticks and eight tone starts; persisted `pageshow` restored one
interval to 82 ticks and nine tone starts without duplicating the context,
master, bus, or drone graph. A persisted `pageshow` while `document.hidden`
remained true stayed suspended and did not resume until visible
`visibilitychange`; muting produced level/gain 0, a 0.0001 bus target, an
active timer, and zero new tones over 320 ms before unmuting restored 0.8 and
scheduling. Audio, timer, and visibility mocks restored cleanly and the probe
recorded zero page or console errors.

The fresh-page host ABI probe verified a kind-2 cue's three tones, one
context/master, and visible resume of a suspended context (six total tones,
two resume/one suspend calls). Storage key `918273645` was stored raw as `"42"`
at `moCreative:__moonRunnerState:918273645`, read back as 42, and returned
fallback 271828 for missing, `NaN`, `Infinity`, and blocked reads while blocked
writes did not throw and restored descriptors kept the original 42. The Moon
Runner page-tool probe recorded three accepted `runtime_command` values
`[7, 9, 8]`, two suppressed hidden/disabled clicks, seeded `title` → `planning`
Enter sync through the runtime publishers (`迎战` visible, `开始试炼` hidden),
one Fullscreen request and exit with two `fullscreenchange` events
(`全屏`/`aria-pressed="false"` ↔ `退出全屏`/`aria-pressed="true"`), unsupported
Fullscreen hiding the toggle with zero calls, nine proxied packaged exports
(eight runtime functions plus `memory`), restored descriptors, and zero page
or console errors.

The rebuilt site totals 5,244,912 B across 129 files with a 44,134 B showcase
index; the 390×844 home shell is 90,577 B across three requests (44,134 B
documents, 33,200 B stylesheets, 13,243 B scripts) with 128,832 B of scrolled
640w posters. All 13 entries stayed at 60 fps with 16.7–16.8 ms p95 and 0 B
wasm linear-memory growth; all 13 ZIPs repackage byte-identically and total
794,504 B (+295 B each, +3,835 B over the 790,669 B post-#65 baseline). This is
a lifecycle/resource guard, not an FPS gate.

### 2026-12-21 frame-player pattern generation

Host Frame Player's browser host now avoids per-pixel transcendental calls
when generating Gradient, Plasma, and Orbit RGBA frames:

- Gradient precomputes per-column and per-row `sin`/`cos` terms and combines
  them with angle-addition identities for the wave and diagonal terms.
- Plasma precomputes per-column wave terms and `dx²`, factors the
  `(u + v) * 9.0 + time * 1.1` sine through cached column/row `sin`/`cos`,
  replaces `Math.hypot` with `Math.sqrt(cached dx² + dy²)`, and serves the
  distance and final color sines from a 4096-entry `Float32Array` sine table
  (cosine uses a quarter-turn offset).
- Orbit precomputes per-column `dx` and `dx²`, serves `atan2` from a
  2048-step atan table with quadrant handling, interpolates and clamps red,
  green, and blue intensity tables sampled at 2048 distances, and looks up
  sweep sines/cosines from the shared sine table.

Column scratch arrays are allocated only in `ensureFrameStorage`, so changing
the frame size rebuilds them while steady-state frames reuse the buffers. No
imports, exports, or MoonBit-side drawing code changed.

A 240×135 Chromium benchmark over 90 frames measured average generation time
(median in parentheses):

| Pattern | Before | After | Change | Sampled pixel parity |
| --- | ---: | ---: | ---: | --- |
| Gradient | 3.47 ms (3.50 ms) | 0.58 ms (0.60 ms) | about 6.0× faster | 0 differing channel bytes |
| Plasma | 10.71 ms (10.00 ms) | 1.53 ms (1.40 ms) | about 7.0× faster | max channel delta 1 |
| Orbit | 10.04 ms (8.50 ms) | 2.13 ms (2.00 ms) | about 4.7× faster | max channel delta 1 |

Frame parity was checked at 160×90, 240×135, and 320×180 across eight
timestamps from 0 to 30,000 ms. Gradient produced zero differing channel bytes
in every sampled case; Plasma and Orbit are table approximations whose channel
deltas never exceeded 1 byte. Byte-identical output was not claimed for those
two patterns.

Browser smoke's Frame Player probe selects each pattern at 320×180, waits for
12 fresh perf samples, verifies the selected pattern and frame size, advancing
host frame count and runtime ticks, average generation below 12 ms, and average
generation/upload below 25 ms, then restores Gradient with a 200 ms settle.
Local averages were Gradient 1.42/2.92 ms, Plasma 3.08/5.08 ms, and Orbit
2.33/3.50 ms (generation/total). This gate covers host-side generation and
chunk upload; MoonBit commit, Canvas2D resampling, and export paths remain
separate checks.

### 2026-12-21 host frame upload fast path

All three frame-upload Toy bridges (`examples/frame_player`,
`examples/video_player`, `examples/image_playground`) now validate the staging
offset once per `runtime_frame_chunk` call. A full 32-byte chunk requires
`0 <= offset <= length - 32` and writes its eight little-endian words through
`bridge.buffer.unsafe_set` (`write_word_fast`), then returns; partial tail
chunks and negative or out-of-range offsets keep the guarded per-byte
`write_word`/`write_byte` fallback, so partial-tail padding and no-op semantics
are unchanged. The shared Canvas2D host checks `base + 32 <= length` before
reading each full word with `Bytes::unsafe_read_uint32_le`, while partial tails
still use the guarded `rgba_word_or_zero`. `p5.Image`'s internal digest loop
now reads validated bytes through `FixedArray::unsafe_get`.

A controlled 320×180 Chromium microbenchmark alternated the pre-change and
candidate builds for three runs per measurement (median in parentheses; each
chunk-only sample covers 7,200 calls per frame):

| Measurement | Before | After | Change |
| --- | ---: | ---: | ---: |
| Chunk-only upload loop | 0.645 ms (0.645/0.690/0.615 ms) | 0.410 ms (0.410/0.390/0.435 ms) | about 36% lower |
| `runtime_frame_begin` + chunks | 0.620 ms (0.620/0.630/0.610 ms) | 0.420 ms (0.420/0.400/0.440 ms) | about 32% lower |
| `runtime_frame_end` | 0.515 ms (0.495/0.515/0.580 ms) | 0.500 ms (0.500/0.495/0.555 ms) | about 3% lower |
| `runtime_tick` cache hit | 0.005 ms | 0.005 ms | unchanged |

A cache-miss full-frame microbenchmark measured setup (`runtime_frame_begin` +
chunks + `runtime_frame_end`), full frame (setup + a cache-miss
`runtime_tick` draw), and draw alone (full minus setup):

| Measurement | Before | After | Change |
| --- | ---: | ---: | ---: |
| Setup | 1.145 ms (1.145/1.100/1.200 ms) | 0.915 ms (0.915/0.995/0.910 ms) | about 20% lower |
| Full frame | 1.835 ms (1.835/1.830/1.885 ms) | 1.605 ms (1.605/1.680/1.585 ms) | about 12.5% lower |
| Cache-miss draw alone | 0.705 ms (0.695/0.705/0.720 ms) | 0.685 ms (0.690/0.685/0.660 ms) | about 3% lower |

A 4-way `image_digest_64` unroll was also measured and reverted: it did not
lower `runtime_frame_end` (about 0.50 ms median) and grew the shared Toys by
about 2.5 KiB. The final build keeps the simple `unsafe_get` digest loop.

Browser smoke now probes chunk-upload semantics in all three Toys. Frame and
Video Player run the shared probe on their active page, and Image Playground
runs it on a fresh page. Each probe uploads:

- a 31×2 frame (248 B, 7 full chunks plus a 24 B partial tail);
- a 24×2 frame (192 B, whose last full chunk starts at offset 160 =
  `length - 32`);
- invalid offsets `-32`, `-64`, `-1000`, `192`, `224`, and `999999999` after
  the boundary frame's full chunks.

Every case requires `runtime_frame_end` to succeed, no non-zero frame error
(`0` where `runtime_last_frame_error` is exposed; Frame Player reports only
`runtime_last_frame_ok`), frame count to advance by one, and zero full-frame
pixel mismatches on the Canvas. Frame Player stores the result under
`framePlayer.chunkUpload`; Video Player's `wordUpload` exposes `partial` and
`boundary`; Image Playground stores the fresh-page result under `chunkUpload`.

Final validation passed: `moon fmt --check`, `moon check`, native tests
(278/278), wasm-gc tests (279/279), browser smoke (13 entries),
accessibility smoke, performance smoke (13 entries), link smoke, and memory
smoke. `npm run package:toys` ran twice with byte-identical output. The current
thirteen-entry cleanup build totals 5,223,514 B across 129 files, with a
44,134 B showcase index and a 90,577 B 390×844 home shell across 3 requests. At
this frame-upload change, Host Frame Player repackaged at 31,343 B
(`7cad80e3…`, +83 B), Video Player at 68,209 B (`6df08615…`, +77 B), and Image
Playground at 58,043 B (`ca1e9786…`, +81 B); all 13 packages changed because
the shared `p5`/`browser_canvas` modules compile into every `app.wasm`, and
their sizes stay byte-identical across the two runs. No MoonBit package
symbol, `.mbti`, showcase URL, state key, or Toy ABI changed.

### 2026-12-22 image chunk typed-word fast path

The shared Canvas2D host's `image_chunk` now writes full 32-byte chunks through
a `Uint32Array` word view on little-endian hosts. `runtime.js` detects
`LITTLE_ENDIAN_WORD_VIEW` once at module scope with a `0x01020304` probe and
derives each staging entry's storage through `imageStorageFrom`: the existing
`Uint8ClampedArray`, byte length, and `new DataView(data.buffer)` are preserved,
and little-endian hosts add
`new Uint32Array(data.buffer, data.byteOffset, data.length >>> 2)` as
`wordView` (`null` on big-endian hosts). Reused staging entries keep the same
backing buffer and word view; `trimFreeImageEntries` nulls `wordView` when it
drops an idle entry. `image_chunk(handle, chunk, w0..w7)` keeps its exact fixed
ten-parameter signature and safe-integer validation. Full chunks assign eight
`wi | 0` words through `wordView[chunk * 8 + i]`; big-endian hosts keep the
eight little-endian `DataView.setInt32` writes, and the final partial chunk
always keeps the guarded DataView word-list loop. The additive
`window.__moCreativeImageCacheStats.littleEndianWordView` boolean does not add
per-chunk counters or change the cache counters and limits.

Image Playground's `uploadImage` uses the same endianness detection. On a
little-endian host it creates one `Uint32Array` view over the decoded 640×360
RGBA buffer, sends full eight-word chunks through `runtime_frame_chunk(word * 4,
words[word], ..., words[word + 7])`, and pads at most one final tail chunk at
`fullChunkWords * 4` with `?? 0` for missing words. On a big-endian host it
keeps the existing `packWord(rgba, offset)` byte loop. The additive
`window.__imagePlaygroundUpload` diagnostic is refreshed after each successful
upload with `littleEndianWordView`, `mode`, `wordCount`, and `chunkCount`;
`window.__imagePlaygroundState` and its existing state-key fields are
unchanged.

The local browser smoke run (13 entries, coarse-pointer loop, and the real
Bilibili Typography host) recorded:

- `imageHostAbi`: `image640x360Chunks: 28800`, `image640x360Samples: 9`,
  `littleEndianWordView: true`, `fullChunkDataViewCalls: 0` (required 0 on
  little-endian hosts, 8 on big-endian fallback), `fullChunkPixelsMatch: true`,
  `partialFallbackDataViewCalls: 4` (2×2 partial tail with eight supplied
  words), and all existing gates still true (`invalidDimensionsRejected: 13`,
  `cacheStatsUnchanged`, `partialChunkZeroFill`, `trailingWordsIgnored`,
  `invalidChunkNoOp`, `invalidDrawNoOp`, `invalidHandleNoOp`,
  `reusedBufferCleared`, `cachedImageUpload`).
- `imageWordViewUpload`: `hostLittleEndianWordView: true`,
  `runtimeLittleEndianWordView: true`, `toyLittleEndianWordView: true`,
  initial `mode: "typed-word-view"`, `wordCount: 230400`,
  `chunkCount: 28800`, `dataViewSetInt32Calls: 0`, `uploads: 1`, `hits: 8`;
  after selecting filter `"2"`, the mode/word/chunk fields stayed
  `typed-word-view` / 230400 / 28800, `dataViewSetInt32Calls` stayed 0
  (`dataViewSetInt32CallGrowth: 0`), `uploads` reached 2 (`uploadsDelta: 1`),
  and `dataViewSpyRestored: true`.
- `chunkUpload`: the 31×2 partial frame (248 B, 7 full chunks, 24 B tail) and
  24×2 boundary frame (192 B, last full chunk at offset 160) both ended with
  `ok: true`, `error: 0`, `frameDelta: 1`, and zero pixel mismatches; invalid
  offsets `-32`, `-64`, `-1000`, `192`, `224`, and `999999999` left pixels
  unchanged.
- Image Playground cache: before/after filter `hits` 202 → 246 with `uploads`
  staying 3, `entries` staying 3, and `cachedBytes` staying 2,764,800; forced
  eviction recorded `hits: 292`, `uploads: 12`, `evictions: 4`, `entries: 8`,
  `cachedBytes: 7,372,800`, `freeEntries: 1`, `freeBytes: 921,600`, with limits
  unchanged (`maxEntries: 8`, `maxBytes: 33,554,432`, `maxFreeEntries: 4`,
  `maxFreeBytes: 4,194,304`). Existing `imagePlayground` state fields stayed
  stable (`ready: true`, 640×360, `frameCount: 1`, `hasImage: true`,
  `lastFrameError: 0`, `error: ""`), and the asset-loader budgets
  (image/generic/video 8,388,608 B, audio 2,097,152 B), error codes,
  Content-Length precheck, streaming overflow, compressed-image limit, exact
  limit acceptance, and decoded audio probe all passed.

The controlled measurement compared the `af75701` baseline build with this
modified build in headless Chromium against local static servers, outside the
repository. The host was Linux 6.8.0-147-generic x64 on an Intel Xeon Gold
5218 at 2.30 GHz (32 CPUs), Node v26.13.0, Playwright 1.66.0, and Headless
Chromium 160.0.8195.19 at 1280×720, device scale factor 1, with
`prefers-reduced-motion: reduce` so the shared rAF loop stayed paused. Three
alternating rounds (baseline → modified, modified → baseline, baseline →
modified) ran five warm-ups plus nine samples per case/build, for 27 samples
per build and case.

Case A timed 28,800 direct `imports.image_chunk` calls after one
`imports.begin_image(640, 360)` and a prebuilt array of 28,800 eight-word
chunks; the baseline used the eight-`DataView.setInt32` path and the modified
build used the `Uint32Array` word-view writes. Case B timed the real MoonBit
`runtime_frame_begin`/`runtime_frame_chunk`/`runtime_frame_end` upload on a
deterministic 640×360 RGBA buffer, with the baseline replicating the old
`packWord` loop and the modified build replicating the typed-word loop; the
full upload and the chunk loop were timed separately, and `runtime_frame_begin`
and `runtime_frame_end` stayed identical in both builds.

| Case | Baseline median (sample range) | Modified median (sample range) | Delta | Change | Reliable across rounds |
| --- | ---: | ---: | ---: | ---: | --- |
| A: shared host 28,800-chunk loop | 2.3 ms (1.9–2.6 ms) | 2.3 ms (1.9–2.5 ms) | 0 ms | 0% | no |
| B: full Toy-style upload | 5.8 ms (5.0–6.9 ms) | 5.1 ms (4.1–7.4 ms) | -0.7 ms | -12.1% | yes |
| B: chunk loop only | 2.7 ms (2.5–3.1 ms) | 1.9 ms (1.7–2.8 ms) | -0.8 ms | -29.6% | yes |

Per-round medians and sample ranges (columns always show baseline → modified
values; the order column records which build ran first):

| Round (measurement order) | Case A baseline → modified | Case B full baseline → modified | Case B chunk loop baseline → modified |
| --- | ---: | ---: | ---: |
| 1 (baseline → modified) | 2.2 (1.9–2.5) → 2.4 (2.1–2.5) | 5.7 (5.0–6.5) → 5.3 (4.6–5.5) | 2.7 (2.6–3.0) → 2.0 (1.8–2.2) |
| 2 (modified → baseline) | 2.4 (2.1–2.6) → 2.3 (2.0–2.4) | 5.8 (5.0–6.3) → 5.0 (4.4–5.4) | 2.6 (2.5–2.8) → 2.0 (1.8–2.4) |
| 3 (baseline → modified) | 2.2 (1.9–2.3) → 2.3 (1.9–2.5) | 6.3 (5.2–6.9) → 5.1 (4.1–7.4) | 2.8 (2.7–3.1) → 1.8 (1.7–2.8) |

All times are milliseconds; sample range is the minimum–maximum across the 27
samples per build/case. Case A's medians were neutral (identical overall
medians and not reliably lower in every alternating round), so this change does
not claim a measured improvement for the shared host loop alone. Case B's full
upload and chunk loop medians were lower in all three rounds; the gain comes
from sending typed words directly instead of 230,400 `packWord` calls with four
byte reads each, alongside the host word-view writes. The Case B modified
upload's highest single sample was 7.4 ms, but its median stayed below the
baseline in every round.

Parity held across every sample: the deterministic 640×360 RGBA pattern was
921,600 B with SHA-256
`625e62fef83a4fd18c479bae92a708ecf6817d7a6705ec5db64318c6290fcc69`; all 54
Case A samples (27 per build) matched deterministic pattern digest
`1322329541`, and all 54 Case B samples (27 per build) shared rendered digest
`654132677` with `runtime_frame_end` ok and error 0, including warm-ups. Both
pages used a 960×540 canvas, Case A returned handle 2 and reported
`littleEndianWordView: true` only on the modified build, and Case B reported
`pack-word` on the baseline and `typed-word-view` on the modified build. There
were zero parity problems.

Rebuilt `_site` totals 5,259,909 B across 129 files, +14,997 B over the
5,244,912 B `af75701` baseline. Fourteen staged files changed: thirteen
`runtime.js` copies grew 60,169 → 61,200 B (+1,031 B each) and
`demos/image-playground/toy.js` grew 7,325 → 8,919 B (+1,594 B). The showcase
index stays 44,134 B; the 390×844 mobile home shell stays 90,577 B across
three requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts),
and scrolled 640w posters stay 128,832 B across nine WebPs (zero PNG).

All 13 Toy ZIPs changed hash because the shared `runtime.js` compiles/stages
into every archive; they were byte-identical across two `npm run package:toys`
runs and total 798,767 B, +4,263 B over the 794,504 B baseline. Twelve grow
296 B and Image Playground grows 711 B.

| Toy | Baseline bytes | Modified bytes | Delta | Modified SHA-256 |
| --- | ---: | ---: | ---: | --- |
| Moon Runner | 47,576 | 47,872 | +296 | `8ff4ee0ea723e39cebf00a9e606872478cea4e8810347ec8a88e54e662f2a025` |
| Star Merge | 41,116 | 41,412 | +296 | `e98718e8284d0d5cb93df3f726269d0a529a7fcdde168e74a905e3659f8cbe3a` |
| Meteor Break | 42,300 | 42,596 | +296 | `e5c9b8cdbde7a29f62d25917ba789d24d7e240831d9447ab8adb1a8ff9e17a44` |
| Moon Snake | 41,077 | 41,373 | +296 | `1588caa17632a30f0bd097a9155c72b86b24e1e323b45bbe05082840b1e3e9d2` |
| Platformer Lab | 43,181 | 43,477 | +296 | `59afe69376e6901f4b5fd0b5a945039a72b9911c1e12b58cf973afe3ba275992` |
| Generative Orbit | 38,898 | 39,194 | +296 | `3ad8729b7b7cbfae20b1415393dee4a093ac9203c287bbf4ed007f740825053e` |
| Particle Type | 39,213 | 39,509 | +296 | `f1944480fa86592402bd21cade3fe0cfc164d6410102d1fd0ce4fff5e82c9234` |
| P5 Playground | 51,921 | 52,217 | +296 | `2bdf28651e568a295d7c5ed71bf0b285dfb1c2c49858dbb526eecc2949d56f7e` |
| Host Frame Player | 37,195 | 37,491 | +296 | `54f17b9b114e1fe017d5d57a32cfa38d60a08719a8c1b58aa60e1068311538a6` |
| Video Player | 73,764 | 74,060 | +296 | `57f3a11d581b016fd52939391ee3de21be3a50164aaf42ffa30e86d6ee1be2f0` |
| Image Playground | 63,627 | 64,338 | +711 | `b1b618d546532007c40aef7996d52205c0699e3a6a69f9e7d21166c30052a9cf` |
| Typography Playground | 50,477 | 50,773 | +296 | `e105e84f17b66ec8eed5512d3dc24474aa3e2e7e6e67607aa4e825cd9f8c02ca` |
| Audio Reactive Visualizer | 224,159 | 224,455 | +296 | `3fd31c98a0f44f495fb061e9355067bb090f9bbc7be42d88fdb1f7df1824a33d` |

Local validation passed `node --check` for the three JavaScript files,
`git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
270/270 native and 276/276 wasm-gc, `p5` 123/123 on both targets,
`examples/browser_canvas` 6/6 wasm-gc, and the full CI native/wasm-gc package
matrix (root, `sketch` 3/3, `p5`, `examples/browser_canvas`, every example
game/sketch package including `examples/p5_playground/sketch` 8/8, all with
zero failures). Browser smoke passed 13 entries plus coarse-pointer and real
Bilibili Typography host; accessibility smoke passed home desktop/mobile/
landscape and 13 entries with axe serious/critical=0; performance smoke passed
13 entries at 60 fps with 16.7–16.8 ms p95, 16.8 ms maximum, and 0 B wasm
linear-memory growth; link smoke passed 14 pages, 13 local links, 14 GitHub
README pictures, 14 Mooncakes README images, and 27 poster candidates; memory
smoke passed native peaks 2.50 / 2.75 / 66.75 / 3.75 MiB and 13/13 wasm modules
with exported memory handles. No public MoonBit package symbol, `.mbti`,
showcase URL, lifecycle/game-state key, or Toy ABI changed.

These Chromium medians and ranges are local measurements, not CI gates; wall
clock results vary with host CPU contention and browser build. The CI gates are
the deterministic pixel/path checks: full-chunk word-view parity, 0 DataView
writes on a little-endian host, 8 on big-endian fallback, 4 for a partial tail,
the unchanged partial-tail/big-endian semantics, and zero page errors.

### 2026-12-22 image playground on-demand redraw

Image Playground's Toy now uses `sketch.no_loop()`, moves the surface frame
brackets into a `draw_scene` callback, and wakes rendering only on upload
completion, filter/strength changes, or reset. A private `request_draw()` calls
`sketch.request_redraw(frames=1)` followed by synchronous `draw_frame(0.0)`, so
`runtime_set_filter` and `runtime_reset_filter` update pixels immediately even
when shared motion is paused or reduced. A successful `runtime_frame_end` marks
one pending redraw for the Toy's synchronous `runtime_tick(performance.now())`;
invalid frames do not wake a redraw. Shared `runtime_tick` continues to run each
rAF, but when no redraw is pending and the sketch is no longer looping,
`sketch.frame` does not enter `draw_scene`, so `player.draw` and the host image
cache lookup do not run.

The controlled measurement compared PR #113 merge
`896ab412e79d613e2befa08b1f280643da4cb440` (baseline built in a temporary
worktree) with the modified build in headless Chromium against local static
servers, outside the repository. The host was Linux 6.8.0-147-generic x64 on an
Intel Xeon Gold 5218 at 2.30 GHz (32 CPUs), Node v26.13.0, Playwright 1.66.0,
and Headless Chromium 160.0.8195.19 at 1280×720, device scale factor 1, with
`prefers-reduced-motion: no-preference` and a 960×540 canvas. Three alternating
rounds (baseline → modified, modified → baseline, baseline → modified) ran five
warm-ups plus nine measured samples per case/build, for 27 measured samples per
build and case (108 measured samples, 168 validated including warm-ups). The
temporary baseline worktree, copied baseline site, and Node harness were removed
after measurement.

Case A opened Image Playground, waited for ready plus the initial committed
upload and draw, waited 200 ms to settle, then measured a 2,000 ms idle window.
It read `CanvasRenderingContext2D.prototype.drawImage` calls targeting `#game`,
host image cache hit/upload deltas, shared runtime tick deltas, and canvas hash
before and after. Case B started from a settled ready page, dispatched filter
`"2"` or clicked `#reset-filter`, timed the synchronous in-page turn from
dispatch start to handler return, then waited until deterministic result pixels
were present (filter uploads 2 and a changed digest; reset canvas digest equal to
the initial Grayscale digest after a cached-digest hit). `responseMs` runs from
dispatch start through result pixels. Baseline performs the result draw on the
next shared rAF; the modified build performs it inside the synchronous turn.

| Case | Baseline median (sample range) | Modified median (sample range) | Delta | Change | Reliable across rounds |
| --- | ---: | ---: | ---: | ---: | --- |
| A idle: `drawImage` calls over 2,000 ms | 121 (121–122) | 0 (0–0) | -121 | -100% | yes |
| A idle: host image cache hits | 121 (121–122) | 0 (0–0) | -121 | -100% | yes |
| A idle: shared runtime ticks | 121 (121–122) | 121 (120–121) | 0 | 0% | no tick reduction claimed |
| A idle: cache uploads | 0 (0–0) | 0 (0–0) | 0 | 0% | unchanged |
| B filter `"2"`: synchronous turn | 4.8 ms (4.4–6.5) | 11.5 ms (10.8–13.9) | +6.7 ms | +139.6% | no turn reduction claimed |
| B filter `"2"`: post-turn result wait | 28.3 ms (25.9–32.8) | 0 ms (0–0) | -28.3 ms | -100% | yes |
| B filter `"2"`: dispatch→result response | 33.1 ms (30.3–39.3) | 11.5 ms (10.8–13.9) | -21.6 ms | -65.3% | yes |
| B reset: synchronous turn | 6.3 ms (6.0–7.1) | 6.6 ms (6.1–9.4) | +0.3 ms | +4.8% | no turn reduction claimed |
| B reset: post-turn result wait | 21.7 ms (20.3–24.9) | 0 ms (0–0) | -21.7 ms | -100% | yes |
| B reset: dispatch→result response | 27.9 ms (26.3–31.7) | 6.6 ms (6.1–9.4) | -21.3 ms | -76.3% | yes |

The synchronous-turn columns are descriptive, not work-reduction claims:
baseline's turn updates selection and publishes DOM state while clearing the
canvas, and defers the expensive filtered draw to the next shared rAF; the
modified build moves filter rebuild/selection, cache lookup (miss for filter `"2"`,
hit for reset), and `draw_scene` into the synchronous turn. The filter turn is
therefore higher, while reset's synchronous turn is roughly similar because it
reuses the cached Grayscale digest. End-to-end response is faster in all three
alternating rounds. Shared ticks continue in both builds (about 121 ticks per
2,000 ms), so no tick reduction is claimed.

Per-round medians and sample ranges (columns always show baseline → modified;
the order column records which build ran first):

| Round (measurement order) | Baseline → modified `drawImage` | Baseline → modified hits | Baseline → modified ticks |
| --- | ---: | ---: | ---: |
| 1 (baseline → modified) | 121 (121–121) → 0 (0–0) | 121 (121–121) → 0 (0–0) | 121 (121–121) → 121 (120–121) |
| 2 (modified → baseline) | 121 (121–121) → 0 (0–0) | 121 (121–121) → 0 (0–0) | 121 (121–121) → 121 (120–121) |
| 3 (baseline → modified) | 121 (121–122) → 0 (0–0) | 121 (121–122) → 0 (0–0) | 121 (121–122) → 121 (120–121) |

| Round (measurement order) | Filter turn baseline → modified | Filter wait baseline → modified | Filter response baseline → modified | Reset turn baseline → modified | Reset wait baseline → modified | Reset response baseline → modified |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 (baseline → modified) | 4.7 (4.4–6.4) → 11.6 (10.8–12.6) | 27.2 (25.9–30.5) → 0 (0–0) | 32.0 (30.3–36.9) → 11.6 (10.8–12.6) | 6.3 (6.0–6.4) → 6.6 (6.3–7.0) | 21.2 (20.3–23.2) → 0 (0–0) | 27.4 (26.3–29.6) → 6.6 (6.3–7.0) |
| 2 (modified → baseline) | 4.9 (4.6–5.4) → 11.5 (10.9–13.9) | 29.4 (27.5–29.8) → 0 (0–0) | 34.4 (32.5–34.6) → 11.5 (10.9–13.9) | 6.4 (6.1–7.1) → 6.7 (6.1–9.2) | 21.8 (21.2–24.6) → 0 (0–0) | 28.0 (27.5–31.7) → 6.7 (6.1–9.2) |
| 3 (baseline → modified) | 4.9 (4.6–6.5) → 11.1 (10.8–13.8) | 28.4 (26.8–32.8) → 0 (0–0) | 33.0 (31.5–39.3) → 11.1 (10.8–13.8) | 6.3 (6.0–6.9) → 6.5 (6.1–9.4) | 21.7 (20.8–24.9) → 0 (0–0) | 28.6 (26.9–31.1) → 6.5 (6.1–9.4) |

All times are milliseconds; ranges are minimum–maximum across the nine samples
in that round, with overall ranges across 27 samples in the summary table.
Case A's idle draw and cache-hit elimination held in every measured sample and
round: baseline drew and hit the cache 121 times per 2,000 ms (121–122), while
the modified build recorded zero `drawImage` calls and zero hit growth (0–0)
in all 54 measured idle samples, with shared ticks still advancing. Case B pixel
parity held across all samples: the initial Grayscale/idle/reset canvas SHA-256
was
`ebc317164736930b59bf3723b7a16127df1d05c31e861ffb47b9b7cd84b70b8f`,
and filter `"2"` was
`3eaa7503ce3420037657331b91a8cd87762f36cb78c7b440ef97a92037253942`
on both builds. Upload counts were consistent (initial 1, filter 2 with one new
digest, reset 2 with none); filter `"2"` had zero hit growth (cache miss), reset
had exactly one hit growth (cached Grayscale digest), every filter/reset drew
exactly once, baseline deferred result pixels by one awaited rAF while modified
produced them in the synchronous turn, and every spy restored. There were zero
parity failures across 168 validated samples.

The deterministic local browser smoke run (13 entries, coarse-pointer, and the
real Bilibili Typography host) recorded:

- Existing 700 ms settled cache gate: before/after cache hits remained `1 → 1`
  with `uploads: 3`, `entries: 3`, `cachedBytes: 2,764,800`; forced eviction
  recorded `hits: 1`, `uploads: 12`, `evictions: 4`, `entries: 8`,
  `cachedBytes: 7,372,800`, `freeEntries: 1`, `freeBytes: 921,600`, with
  unchanged limits (`maxEntries: 8`, `maxBytes: 33,554,432`,
  `maxFreeEntries: 4`, `maxFreeBytes: 4,194,304`).
- `idleRedraw`: baseline `uploads: 1`, `hits: 0`, `drawImageCalls: 1`,
  `canvasHash: 1220937089`, `distinctColors: 29`, cache
  `{entries: 1, cachedBytes: 921600, freeEntries: 0, freeBytes: 0}`. The 400 ms
  idle window kept all fields stable (deltas 0/0/0, `hashStable: true`, cache
  unchanged). Filter `"2"` synchronously produced `uploads: 2` (+1), `hits: 0`
  (+0, flat cache miss), `drawImageCalls: 2` (+1), `filterKind: 2`,
  `canvasHash: 376173629`, `canvasChanged: true`, cache
  `{entries: 2, cachedBytes: 1843200, freeEntries: 0, freeBytes: 0}`, then
  settled with zero deltas and stable hash. Reset synchronously produced
  `uploads: 2` (+0), `hits: 1` (+1 cached Grayscale hit), `drawImageCalls: 3`
  (+1), `filterKind: 1`, `strength: 1`, `canvasHash: 1220937089`,
  `hashMatchesBaseline: true`, cache entries 2 / cachedBytes 1,843,200, then
  settled with zero deltas and stable hash. The spy restored cleanly
  (`spyRestored: true`) and `pageErrors` was `[]`. Cache bounds were enforced on
  the initial baseline, synchronous filter/reset snapshots, and all three
  settled windows.
- `imageHostAbi`: `image640x360Chunks: 28800`, `image640x360Samples: 9`,
  `invalidDimensionsRejected: 13`, `littleEndianWordView: true`,
  `fullChunkDataViewCalls: 0`, `fullChunkPixelsMatch: true`,
  `partialFallbackDataViewCalls: 4`, and every existing gate true
  (`cacheStatsUnchanged`, `partialChunkZeroFill`, `trailingWordsIgnored`,
  `invalidChunkNoOp`, `invalidDrawNoOp`, `invalidHandleNoOp`,
  `reusedBufferCleared`, `cachedImageUpload`).
- `imageWordViewUpload`: host, runtime, and Toy `littleEndianWordView` all true;
  initial `mode: "typed-word-view"`, `wordCount: 230400`,
  `chunkCount: 28800`, `dataViewSetInt32Calls: 0`, `uploads: 1`, `hits: 0`;
  after selecting filter `"2"` the mode/word/chunk fields stayed
  `typed-word-view` / 230400 / 28800, `dataViewSetInt32Calls` stayed 0
  (`dataViewSetInt32CallGrowth: 0`), `uploads` reached 2 (`uploadsDelta: 1`),
  and `dataViewSpyRestored: true`.
- Existing `chunkUpload` (31×2 partial and 24×2 boundary frames, invalid
  offsets), `assetLoader` budgets/error codes/streaming limits, PNG export
  capability, reduced-motion/lifecycle, and shared host probes all passed; the
  image playground's 120-frame performance sample recorded 59.5 fps, 16.8 ms
  p95, 33.3 ms maximum, and 0 B wasm linear-memory growth.

Rebuilt `_site` totals 5,259,998 B across 129 files, +89 B over the 5,259,909 B
`896ab412` baseline. Only two staged files differ from baseline:
`demos/image-playground/app.wasm` grows 26,804 → 26,893 B (+89 B), and
`games.json` keeps its 6,006 B size with normalized `toySha256`. The showcase
index stays 44,134 B; the 390×844 mobile home shell stays 90,577 B across three
requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts); scrolled
640w posters stay 128,832 B across nine WebPs (zero PNG).

All 13 Toy ZIPs were byte-identical across two `npm run package:toys` runs and
total 798,807 B, +40 B over the 798,767 B baseline after PR #113. Only Image
Playground changes (`64,338 → 64,378 B`, +40 B); the other twelve keep their
PR #113 sizes and hashes.

| Toy | Baseline (#113) bytes | Modified bytes | Delta | Modified SHA-256 |
| --- | ---: | ---: | ---: | --- |
| Moon Runner | 47,872 | 47,872 | 0 | `8ff4ee0ea723e39cebf00a9e606872478cea4e8810347ec8a88e54e662f2a025` |
| Star Merge | 41,412 | 41,412 | 0 | `e98718e8284d0d5cb93df3f726269d0a529a7fcdde168e74a905e3659f8cbe3a` |
| Meteor Break | 42,596 | 42,596 | 0 | `e5c9b8cdbde7a29f62d25917ba789d24d7e240831d9447ab8adb1a8ff9e17a44` |
| Moon Snake | 41,373 | 41,373 | 0 | `1588caa17632a30f0bd097a9155c72b86b24e1e323b45bbe05082840b1e3e9d2` |
| Platformer Lab | 43,477 | 43,477 | 0 | `59afe69376e6901f4b5fd0b5a945039a72b9911c1e12b58cf973afe3ba275992` |
| Generative Orbit | 39,194 | 39,194 | 0 | `3ad8729b7b7cbfae20b1415393dee4a093ac9203c287bbf4ed007f740825053e` |
| Particle Type | 39,509 | 39,509 | 0 | `f1944480fa86592402bd21cade3fe0cfc164d6410102d1fd0ce4fff5e82c9234` |
| P5 Playground | 52,217 | 52,217 | 0 | `2bdf28651e568a295d7c5ed71bf0b285dfb1c2c49858dbb526eecc2949d56f7e` |
| Host Frame Player | 37,491 | 37,491 | 0 | `54f17b9b114e1fe017d5d57a32cfa38d60a08719a8c1b58aa60e1068311538a6` |
| Video Player | 74,060 | 74,060 | 0 | `57f3a11d581b016fd52939391ee3de21be3a50164aaf42ffa30e86d6ee1be2f0` |
| Image Playground | 64,338 | 64,378 | +40 | `b2611e1acac349ec8d41030267772dfd7d73880cf7a65fb573bc8205706e5e93` |
| Typography Playground | 50,773 | 50,773 | 0 | `e105e84f17b66ec8eed5512d3dc24474aa3e2e7e6e67607aa4e825cd9f8c02ca` |
| Audio Reactive Visualizer | 224,455 | 224,455 | 0 | `3fd31c98a0f44f495fb061e9355067bb090f9bbc7be42d88fdb1f7df1824a33d` |
| Total (13) | 798,767 | 798,807 | +40 | reproducible across two runs |

Local validation passed `node --check` for
`examples/browser_canvas/runtime.js`,
`examples/image_playground/toy_source/toy.js`, and `scripts/browser-smoke.mjs`,
`git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
270/270 native and 276/276 wasm-gc, `p5` 123/123 on both targets,
`examples/browser_canvas` 6/6 wasm-gc, `examples/image_playground/sketch` 7/7
on both targets, `examples/p5_playground/sketch` 8/8 on both targets, and the
full CI native/wasm-gc package matrix (root, `sketch` 3/3, `p5`, `browser_canvas`,
`moon_runner/game` 11/11, `moon_runner/sketch` 2/2, `star_merge/game` 11/11,
`meteor_break/game` 13/13, `moon_snake/game` 11/11,
`generative_orbit/sketch` 4/4, `particle_type/sketch` 4/4,
`frame_player/sketch` 4/4, `video_player/sketch` 4/4,
`image_playground/sketch` 7/7,
`typography_playground/sketch` 6/6, `audio_reactive/sketch` 6/6,
`platformer_lab/game` 12/12, `platformer_lab/sketch` 2/2,
`p5_playground/sketch` 8/8, all with zero failures). Browser smoke passed 13
entries plus coarse-pointer and real Bilibili Typography host; accessibility
smoke passed home desktop/mobile/landscape and 13 entries with axe
serious/critical=0; performance smoke passed 13 entries; link smoke passed 14
pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes README images,
and 27 poster candidates; memory smoke passed native peaks
2.50/2.75/66.75/3.75 MiB and 13/13 wasm modules with exported memory handles.
No public MoonBit package symbol, `.mbti`, showcase URL, lifecycle/game-state
key, shared host ABI, or Toy import/export changed.

These headless Chromium medians and ranges are local measurements, not CI
gates; wall-clock results vary with host CPU contention, browser build, and rAF
scheduling. The CI gates are deterministic: the fresh-page `idleRedraw` probe's
stable uploads/hits/drawImage/hash windows and synchronous filter/reset draws,
pixel change and cache-miss/hit expectations, cache bounds, pixel parity, the
existing image host/word-view/chunk/asset/export/reduced-motion probes, and zero
page errors. The benchmark's response-time gain was consistent across all three
alternating rounds; its idle draw/hit elimination is structural and observed on
every measured idle sample. No gain is claimed for synchronous turn work or
idle shared-tick counts.

### 2026-12-22 host frame players on-demand redraw

Host Frame Player and Video Player now use `sketch.no_loop()`, move the
`surface.begin_frame()` / `surface.end_frame()` brackets into a `draw_scene`
callback, and wake drawing only for a successful frame commit. Frame Player's
30 Hz host upload draws on the next shared-runtime tick, while
`renderHostFrame(true)` calls `runtime_tick(performance.now())` synchronously
for initial readiness, pattern changes, and frame-size changes so paused
updates still draw immediately. Video Player's `uploadDecodedFrame()` consumes
its pending redraw synchronously through `api.runtime_tick(performance.now())`
for initial readiness, seeks, resumed playback, `requestVideoFrameCallback`,
and the throttled rAF fallback; its example-local `handleSourceReady()` guard
skips later paused `loadeddata`/`canplay` re-uploads so a paused Chromium seek
produces one upload and one draw. Invalid frames request no redraw, and settled
paused direct ticks and idle shared ticks do not enter `draw_scene`, call
`player.draw`, or invoke host `#game` `drawImage`.

The controlled measurement compared PR #114 merge
`0a6054b1df47438f462c2855accb2f2aa8fcbf9a` (baseline built in a temporary
worktree with reused/symlinked npm dependencies) with the modified build in the
worker worktree. Both `_site` builds were served locally from temporary static
servers by a temporary Playwright/Node harness outside the repository. The
host was Linux 6.8.0-147-generic x64 on an Intel Xeon Gold 5218 at 2.30 GHz
(32 CPUs), Node v26.13.0, Playwright 1.66.0, and Headless Chromium 160.0.8195.19
at 1280×720, device scale factor 1, with `prefers-reduced-motion: no-preference`
and a 960×540 `#game` canvas. Three alternating rounds (baseline → modified,
modified → baseline, baseline → modified) ran five discarded 500 ms warm-up
windows plus nine measured 2,000 ms windows per playing case/build/round, for
27 measured windows per build and case (15 warm-up windows per build/case).
Paused idle/wake Case C ran nine samples per build and round (27 per build/case)
that paused the player, invoked exported `runtime_tick` 12 times with strictly
increasing timestamps 5 ms apart while idle, then performed one paused update
(Frame pattern `"0"` → `"1"`; Video seek to fixed 2.2 s) and waited 300 ms to
settle. Each sample restored a pre-load `CanvasRenderingContext2D.prototype.drawImage`
spy that counts only `this?.canvas?.id === "game"` calls, verified descriptor
restoration, and recorded page errors. Canvas hashes are sampled FNV-1a over
every 97th RGBA byte; distinct-color counts quantize RGB to 5 bits per channel.
The temporary baseline worktree, copied baseline site, and Node harness were
removed after measurement.

Case A (Frame Player playing at default 240×135 Gradient) and Case B (Video
Player playing) measured the same 2,000 ms windows after ready and initial
frames settled:

| Case and metric | Baseline median (sample range) | Modified median (sample range) | Delta | Change | Reliable across rounds |
| --- | ---: | ---: | ---: | ---: | --- |
| A: `#game` `drawImage` calls | 121 (121–122) | 44 (43–47) | -77 | -63.6% | yes |
| A: host upload samples | 44 (42–47) | 44 (43–47) | 0 | 0% | comparable |
| A: frame count | 44 (42–47) | 44 (43–47) | 0 | 0% | comparable |
| A: shared runtime ticks | 121 (121–122) | 121 (120–122) | 0 | 0% | no tick reduction claimed |
| A: distinct colors | 369 (367–371) | 370 (368–372) | +1 | comparable | no gain claimed |
| B: `#game` `drawImage` calls | 121 (120–122) | 61 (59–62) | -60 | -49.6% | yes |
| B: decoded upload samples | 61 (59–62) | 61 (59–62) | 0 | 0% | comparable |
| B: frame count | 61 (59–62) | 61 (59–62) | 0 | 0% | comparable |
| B: shared runtime ticks | 120 (119–121) | 121 (120–123) | +1 | comparable | no tick reduction claimed |
| B: source media-clock advance | 2.0117 s (1.9919–2.0246) | 2.0171 s (2.0037–2.0373) | +0.0054 s | comparable | no playback-rate claim |
| B: distinct colors | 1439 (860–1559) | 1416 (557–1559) | -23 | comparable | loop phase varies |

The draw-count reduction held in all three alternating rounds and in every
measured window. Baseline Frame drew once per shared tick (`drawEqualsSamples`
failed in 27/27 windows at 121 draws for 44 uploads); modified Frame drew once
per committed upload (`drawEqualsSamples` passed 27/27 at 44 draws for 44
uploads). Baseline Video likewise drew 121 times for 61 uploads (0/27 equal),
while modified Video drew 61 times for 61 uploads (27/27 equal). Shared tick
counts stayed roughly 121 in both builds, so the modified build still runs the
cheap shared tick accounting but no longer rasterizes the latest uploaded frame
on ticks that did not commit a new frame.

All 27 Frame windows per build ended non-blank, and bounded observation found
all 27 Video windows non-blank per build. Baseline Video's immediate window-end
snapshot was non-blank in only 13/27 windows because legacy `begin_frame`
cleared the canvas when the last tick skipped a draw; the bounded observation
waited briefly for the next upload and found pixels in all 27. Modified Video's
immediate end snapshot was non-blank in 27/27 windows. Playing Frame and Video
pixels still vary with host clock phase and loop position, so playing distinct
colors are reported descriptively and no pixel-for-pixel playing parity is
claimed. Every playing sample restored the spy (27/27 per build/case) and had
zero page errors.

Per-round playing medians and sample ranges (columns always show baseline →
modified; the order column records which build ran first):

| Round (measurement order) | Frame baseline draws; uploads; ticks | Frame modified draws; uploads; ticks |
| --- | ---: | ---: |
| 1 (baseline → modified) | 121 (121–122); 45 (43–47); 121 (121–122) | 44 (43–47); 44 (43–47); 121 (120–121) |
| 2 (modified → baseline) | 121 (121–121); 44 (43–46); 121 (121–121) | 44 (44–46); 44 (44–46); 121 (120–121) |
| 3 (baseline → modified) | 121 (121–121); 45 (42–47); 121 (121–121) | 44 (43–45); 44 (43–45); 121 (120–122) |

| Round (measurement order) | Video baseline draws; uploads; ticks; media s | Video modified draws; uploads; ticks; media s |
| --- | ---: | ---: |
| 1 (baseline → modified) | 121 (120–122); 60 (59–62); 121 (119–121); 2.0102 (1.9942–2.0246) | 62 (59–62); 62 (59–62); 121 (120–121); 2.0175 (2.0092–2.0247) |
| 2 (modified → baseline) | 121 (120–122); 61 (60–61); 120 (119–121); 2.0075 (1.9983–2.0224) | 61 (60–62); 61 (60–62); 121 (120–121); 2.0171 (2.0086–2.0373) |
| 3 (baseline → modified) | 121 (120–121); 60 (59–61); 120 (119–121); 2.0121 (1.9919–2.0229) | 61 (60–62); 61 (60–62); 121 (120–123); 2.0122 (2.0037–2.0296) |

Case C measured paused idle ticks and one paused update wake:

| Case and metric | Baseline median (sample range) | Modified median (sample range) | Delta | Change | Reliable across rounds |
| --- | ---: | ---: | ---: | ---: | --- |
| Frame: 12 idle tick draws | 12 (12–12) | 0 (0–0) | -12 | -100% | yes |
| Frame: idle upload/frame/tick/hash deltas | 0 (0–0) | 0 (0–0) | 0 | 0% | stable 27/27 |
| Frame: wake draws after pattern `"1"` | 1 (1–1) | 1 (1–1) | 0 | comparable | unchanged |
| Frame: wake upload/frame deltas | 1 (1–1) | 1 (1–1) | 0 | 0% | unchanged |
| Frame: wake canvas changed | 27/27 | 27/27 | 0 | unchanged | yes |
| Frame: post-wake settled draw delta | 0 (0–0) | 0 (0–0) | 0 | unchanged | stable 27/27 |
| Frame: post-wake distinct colors | 192 (186–200) | 192 (190–196) | 0 | comparable | no parity claimed |
| Video: 12 idle tick draws | 12 (12–12) | 0 (0–0) | -12 | -100% | yes |
| Video: idle upload/frame/media/hash deltas | 0 (0–0) | 0 (0–0) | 0 | 0% | stable 27/27 |
| Video: wake draws after fixed 2.2 s seek | 2 (2–2) | 1 (1–1) | -1 | -50% | yes |
| Video: wake upload/frame deltas | 2 (2–2) | 1 (1–1) | -1 | -50% | yes |
| Video: wake canvas changed | 27/27 | 27/27 | 0 | unchanged | yes |
| Video: post-wake settled draw/media delta | 0 (0–0) | 0 (0–0) | 0 | unchanged | stable 27/27 |
| Video: post-wake distinct colors | 1456 (1456–1456) | 1456 (1456–1456) | 0 | unchanged | fixed-seek pixels match |

Per-round paused/wake medians and ranges (12 idle ticks, one wake per sample):

| Round (measurement order) | Frame idle baseline → modified | Frame wake baseline → modified | Video idle baseline → modified | Video wake baseline → modified |
| --- | ---: | ---: | ---: | ---: |
| 1 (baseline → modified) | 12 (12–12) → 0 (0–0) | 1 (1–1) → 1 (1–1) | 12 (12–12) → 0 (0–0) | 2 (2–2) → 1 (1–1) |
| 2 (modified → baseline) | 12 (12–12) → 0 (0–0) | 1 (1–1) → 1 (1–1) | 12 (12–12) → 0 (0–0) | 2 (2–2) → 1 (1–1) |
| 3 (baseline → modified) | 12 (12–12) → 0 (0–0) | 1 (1–1) → 1 (1–1) | 12 (12–12) → 0 (0–0) | 2 (2–2) → 1 (1–1) |

Paused idle ticks changed neither upload samples, frame counts, nor canvas
hashes in either build: baseline accumulated 12 draws purely from idle ticks,
whereas modified accumulated zero. The Frame pattern wake committed one upload
and one draw in both builds and changed pixels in 27/27 samples, but its
post-wake hashes were not cross-build stable: pause timing changes the host
pattern source time, producing 21 unique baseline hashes and 14 unique modified
hashes across the 27 samples. Cross-build Frame parity is therefore not
claimed. The Video fixed-seek wake made baseline perform two uploads and two
draws because Chromium emitted `loadeddata`/`canplay` after the seek and the
baseline Toy re-uploaded in `handleSourceReady()`; the modified guard skipped
those paused re-uploads, yielding one upload, one synchronous draw, and a
settled draw/media-clock delta of zero. Video's fixed 2.2 s seek produced the
same sampled FNV-1a hash `2355528459` and 1,456 distinct colors in all 54
baseline/modified samples (27/27 matched pairs), establishing deterministic
fixed-seek pixel parity. Every paused sample restored the spy, and all 27 per
build/case reported zero page errors.

The deterministic local browser smoke run (13 entries, coarse-pointer, and the
real Bilibili Typography host) recorded (pause-time hashes and exact initial
counts vary with host phase; the deterministic gates are unchanged):

- Frame `hostFrameOnDemand`: initial 4 samples / 4 frames / 4 draws with 6
  ticks, hash `3326577822`, 370 distinct colors, 240×135 Gradient, playing;
  paused snapshot 6 / 6 / 6 with 12 ticks, hash `2061639858`, 372 colors,
  `播放`/`aria-pressed=false`, and shared motion paused. Eight direct paused
  `runtime_tick` calls and the 400 ms idle window kept draws/samples/frames/
  ticks/hash unchanged (idle tick draw delta 0). Pattern `"1"` committed one
  upload, one frame, and one synchronous draw to hash `31571499` with 194
  colors, then settled with zero deltas for 400 ms. Frame size `"320x180"`
  committed one upload/frame/draw to hash `3264979976` with 190 colors, then
  settled. Resuming for a ~600 ms window produced +13 samples/frames/draws,
  +38 shared ticks, `drawImageEqualsSamples: true`, hash
  `3264979976` → `638335378`, and distinct colors 190 → 189. The spy restored
  (`spyRestored: true`) and `pageErrors` was `[]`.
- Video `hostFrameOnDemand`: initial 5 samples / 5 frames / 5 draws with 6
  ticks, hash `2041166460`, 667 colors, `readyState: 4`, `currentTime: 0.1527`,
  playing, and the autoplay gate was not clicked. Paused snapshot 7 / 7 / 7
  with 10 ticks, hash `4138184506`, 737 colors, `currentTime: 0.2386`,
  `播放`/`aria-pressed=false`, video paused, and shared motion paused. Eight
  direct paused ticks and the 400 ms idle window (plus the 400 ms window's
  media-clock delta 0) kept all counters and hash unchanged (idle tick draw
  delta 0). A paused seek from 0.2386 s to 1.039 s committed one upload/frame
  and one synchronous draw to hash `1893772801` with 1,317 colors,
  `seekedObserved: true`, then settled for 400 ms with zero draw/media-clock
  delta. Resuming for ~600 ms produced +18 samples/frames/draws, +36 shared
  ticks, `drawImageEqualsSamples: true`, hash `2853395389` → `1928382578`,
  distinct colors 1,333 → 1,415, and media-clock advance 0.6078 s. The spy
  restored (`spyRestored: true`) and `pageErrors` was `[]`.
- Existing probes remained passing: Frame `chunkUpload` partial 31×2 (248 B,
  7 chunks, 24 B tail), boundary 24×2 (192 B, last offset 160), and invalid
  offsets `-32`, `-64`, `-1000`, `192`, `224`, `999999999` all committed and
  matched pixels; `patterns` 12 samples each recorded Gradient 2.08 ms, Plasma
  3.83 ms, Orbit 3.67 ms averages under the 12/25 ms gates; export
  interruption/recovery (`6 → 7` frames, `11 → 13` ticks), visibility
  lifecycle, shared-motion recovery, pointer/blur handlers, and zero page
  errors passed. Video `mediaClockGuard` normalized `NaN`/`±Infinity`/negative
  to 0 and preserved finite 321.5; `wordUpload` partial/boundary frames
  matched pixels with zero error and frame delta 1; lifecycle,
  reduced-motion/gate/auto-resume/user-pause/hidden handoff, export support,
  and performance samples (11, average 3.18 ms, maximum 9 ms) passed.
- Accessibility smoke passed home desktop/mobile/landscape plus 13 entries with
  axe serious/critical=0; performance smoke passed 13 entries (Frame and Video
  each reported 60 fps shared-rAF cadence, p95 16.8 ms, maximum 16.8 ms, 0 B
  wasm growth; home shell 90,577 B across three requests; nine scrolled 640w
  posters 128,832 B); link smoke passed 14 pages, 13 local links, 14 GitHub
  README pictures, 14 Mooncakes README images, and 27 poster candidates;
  memory smoke passed native peaks 2.25/2.75/66.75/3.75 MiB and 13/13 wasm
  modules with exported memory handles.

Rebuilt `_site` totals 5,260,238 B across 129 files, +240 B over the 5,259,998 B
`0a6054b1` baseline. Compared with baseline, only three staged files change:
`demos/frame-player/app.wasm` grows 21,836 → 21,924 B (+88 B),
`demos/video-player/app.wasm` grows 21,896 → 21,974 B (+78 B),
`demos/video-player/toy.js` grows 25,418 → 25,492 B (+74 B), and normalized
`games.json` keeps its 6,006 B size with updated `toySha256`. The showcase
index stays 44,134 B; the 390×844 mobile home shell stays 90,577 B across three
requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts); scrolled
640w posters stay 128,832 B across nine WebPs (zero PNG).

All 13 Toy ZIPs were byte-identical across two `npm run package:toys` runs and
total 798,895 B, +88 B over the 798,807 B baseline after PR #114. Only Frame
Player (+37 B) and Video Player (+51 B) change; the other eleven keep their
P2.24 sizes and hashes. Baseline Frame Player was 37,491 B
(`54f17b9b114e1fe017d5d57a32cfa38d60a08719a8c1b58aa60e1068311538a6`) and
baseline Video Player was 74,060 B
(`57f3a11d581b016fd52939391ee3de21be3a50164aaf42ffa30e86d6ee1be2f0`).

| Toy | Baseline (#114) bytes | Modified bytes | Delta | Modified SHA-256 |
| --- | ---: | ---: | ---: | --- |
| Moon Runner | 47,872 | 47,872 | 0 | `8ff4ee0ea723e39cebf00a9e606872478cea4e8810347ec8a88e54e662f2a025` |
| Star Merge | 41,412 | 41,412 | 0 | `e98718e8284d0d5cb93df3f726269d0a529a7fcdde168e74a905e3659f8cbe3a` |
| Meteor Break | 42,596 | 42,596 | 0 | `e5c9b8cdbde7a29f62d25917ba789d24d7e240831d9447ab8adb1a8ff9e17a44` |
| Moon Snake | 41,373 | 41,373 | 0 | `1588caa17632a30f0bd097a9155c72b86b24e1e323b45bbe05082840b1e3e9d2` |
| Platformer Lab | 43,477 | 43,477 | 0 | `59afe69376e6901f4b5fd0b5a945039a72b9911c1e12b58cf973afe3ba275992` |
| Generative Orbit | 39,194 | 39,194 | 0 | `3ad8729b7b7cbfae20b1415393dee4a093ac9203c287bbf4ed007f740825053e` |
| Particle Type | 39,509 | 39,509 | 0 | `f1944480fa86592402bd21cade3fe0cfc164d6410102d1fd0ce4fff5e82c9234` |
| P5 Playground | 52,217 | 52,217 | 0 | `2bdf28651e568a295d7c5ed71bf0b285dfb1c2c49858dbb526eecc2949d56f7e` |
| Host Frame Player | 37,491 | 37,528 | +37 | `3594f48848279feed87832c1acae3e4da0240ad40629b57e0deb9cffcbad6479` |
| Video Player | 74,060 | 74,111 | +51 | `6ea6695dc0860197c706f55b84db98d561ea212d8ab5c9a0a893745456fa6679` |
| Image Playground | 64,378 | 64,378 | 0 | `b2611e1acac349ec8d41030267772dfd7d73880cf7a65fb573bc8205706e5e93` |
| Typography Playground | 50,773 | 50,773 | 0 | `e105e84f17b66ec8eed5512d3dc24474aa3e2e7e6e67607aa4e825cd9f8c02ca` |
| Audio Reactive Visualizer | 224,455 | 224,455 | 0 | `3fd31c98a0f44f495fb061e9355067bb090f9bbc7be42d88fdb1f7df1824a33d` |
| Total (13) | 798,807 | 798,895 | +88 | reproducible across two runs |

Local validation passed `node --check` for
`examples/browser_canvas/runtime.js`,
`examples/frame_player/toy_source/toy.js`,
`examples/video_player/toy_source/toy.js`, and `scripts/browser-smoke.mjs`,
`git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
270/270 native and 276/276 wasm-gc, `p5` 123/123 on both targets,
`examples/browser_canvas` 6/6 wasm-gc, `examples/frame_player/sketch` and
`examples/video_player/sketch` 4/4 on both targets, and the full CI
native/wasm-gc package matrix (root, `sketch` 3/3, `p5`, `browser_canvas`,
`moon_runner/game` 11/11, `moon_runner/sketch` 2/2, `star_merge/game` 11/11,
`meteor_break/game` 13/13, `moon_snake/game` 11/11,
`generative_orbit/sketch` 4/4, `particle_type/sketch` 4/4,
`frame_player/sketch` 4/4, `video_player/sketch` 4/4,
`image_playground/sketch` 7/7,
`typography_playground/sketch` 6/6, `audio_reactive/sketch` 6/6,
`platformer_lab/game` 12/12, `platformer_lab/sketch` 2/2,
`p5_playground/sketch` 8/8, all with zero failures). No public MoonBit package
symbol or `.mbti`, showcase URL, lifecycle/game-state key, shared host ABI, or
Toy import/export changed; root `README.md` remains untouched.

These Chromium medians and ranges are local measurements, not CI gates;
wall-clock results vary with host CPU contention, browser build, and rAF
scheduling. The CI gates are deterministic: the fresh-page
`hostFrameOnDemand` probes' no-idle-draw windows, synchronous wake draws, and
playing draw-equals-upload checks, plus preserved chunk, export, lifecycle,
reduced-motion, pattern, media-clock, accessibility, memory, and zero-error
gates. The playing draw-count reduction was consistent across all three
alternating rounds for both players, and zero idle-tick draws held in all 54
measured paused samples across both builds (27 per player/build). Upload counts
and shared tick counts were comparable, so no upload or tick reduction is
claimed. Baseline Video's duplicate delayed seek upload and Frame's
pause-phase-dependent pattern pixels are reported as observed rather than
normalized away. The temporary baseline worktree, copied baseline site, and
external Node harness were removed after measurement; no microbenchmark script
or `_site` output is committed.

### 2026-12-22 showcase copy integrity and readable controls

This pass protects audited copy phrases from line breaks inside words, raises
P5 Playground demo indices to a readable 12 px, and unclips the Typography
Playground default textarea. No MoonBit source or wasm build changed; the
differences are presentational HTML/CSS plus example-local JavaScript in the
P5 status renderer. `.no-break { white-space: nowrap; }` is defined once in
each owning stylesheet and applied only to exact phrases: homepage `宇宙。`,
`月面尘埃。`, and `也能逐帧生成。`; Moon Runner `P 暂停` and `R 重开`;
Platformer Lab `触屏左右移动`, `中间跳跃`, and `R 重开`; Star Merge `星核`;
Moon Snake `月壤补给`; Generative Orbit `random / transform`; Particle Type
`particles / lifecycle`; and P5 Playground static phrases `点击重置粒子`,
`滚轮调整速度`, `点击或空格加球`, and `自动循环播放`. Dynamic P5 statuses
protect Shapes `触发一次粒子爆发`, Flow `滚轮调整速度` and `R 重置`, Bouncing
Balls `点击或空格加球` and `指针`, and Introduction `宿主边界`; loading and
error messages remain plain text nodes.

The pre-change audit recorded the homepage hero title as
`["用 MoonBit，","画一个可交互的宇","宙。"]` at 1280×800, 390×844, and
320×667, the runner title as `["一次点击，跑进月面尘","埃。"]` at 390×844 and
`["一次点击，跑进月","面尘埃。"]` at 320×667, and the sketches title as
`["不是游戏，也","能逐帧生成。"]` at 320×667. Moon Runner split `R 重 / 开`
at 390×844; Platformer Lab split `中 / 间跳跃` at 320×667 and `R 重 / 开` at
390×844; Star Merge split `星 / 核` and Moon Snake split `月 / 壤补给` at
320×667; Generative Orbit split `random /` from `transform` and Particle Type
split `particles /` from `lifecycle` at 320×667.

After the fix, the homepage browser-smoke copy probe recorded:

| Viewport | `#hero-title` line groups (height) | `#runner-card-title` line groups (height) | `#sketches-title` line groups (height) |
| --- | --- | --- | --- |
| 1280×800 | `["用 MoonBit，","画一个可交互的","宇宙。"]` (203.4 px) | `["一次点击，跑进月面尘埃。"]` (45.9 px) | `["不是游戏，也能逐帧生成。"]` (47 px) |
| 390×844 | `["用 MoonBit，","画一个可交互的","宇宙。"]` (111.6 px) | `["一次点击，跑进","月面尘埃。"]` (64.5 px) | `["不是游戏，也能逐帧生成。"]` (32 px) |
| 320×667 | `["用 MoonBit，","画一个可交互的","宇宙。"]` (111.6 px) | `["一次点击，跑进","月面尘埃。"]` (64.5 px) | `["不是游戏，","也能逐帧生成。"]` (63.9 px) |
| 844×390 | `["用 MoonBit，","画一个可交互的宇宙。"]` (68.9 px) | `["一次点击，跑进月面尘埃。"]` (32.3 px) | `["不是游戏，也能逐帧生成。"]` (32 px) |

Every protected homepage span kept one client rect, positive rendered width,
and fit its container; each affected title and the document had no horizontal
overflow, with document `scrollWidth` equal to the viewport width. The hero
gradient remained
`linear-gradient(100deg, rgb(189, 239, 255) 4%, rgb(185, 160, 255) 52%, rgb(255, 217, 163) 100%)`
with `background-clip: text`, transparent `em`/span color, and one rect for
the protected `宇宙。` span.

All six game/sketch hints stayed one line at 1280×800 and 844×390. At
390×844, Moon Runner ended the first line after `P 暂停 ·` and kept `R 重开`
intact, while Platformer Lab ended after `中间跳跃 ·` and kept `R 重开` intact.
At 320×667, Moon Runner broke after `·` with `P 暂停 · R 重开` intact;
Platformer Lab broke after `触屏左右移动、` with `中间跳跃 · R 重开` intact;
Star Merge broke after `合并相同` with `星核` intact; Moon Snake broke after
`收集` with `月壤补给` intact; Generative Orbit broke after `p5 noise /` with
`random / transform` intact; and Particle Type broke after `p5 input /` with
`particles / lifecycle` intact. Every visible hint span kept one rect and fit
its container, and no document overflowed at any of the four viewports.

P5 Playground's `.demo-index` changed from `11px/1` to `12px/1.1` and computed
12 px for all four indices at 1280×800, 390×844, 320×667, and 844×390 while
preserving button sizes and selected-state color. Before the fix, the static
keyboard line split `滚轮调整速 / 度` at 390×844 and `点击重置粒 / 子` at
320×667; dynamic statuses split `R 重 / 置` in Flow at 390×844 and, at
320×667, Shapes `触发一 / 次粒子爆发`, Flow `滚轮调整 / 速度`, Bouncing Balls
`按住指 / 针`, and Introduction `宿 / 主边界`. After the fix, the static
keyboard line preserved the exact normalized text with four single-line spans,
and fresh-page clicks through all four demos produced exact status strings with
one or two single-line spans per status: Shapes `触发一次粒子爆发` (96 px);
Flow `滚轮调整速度` (72 px) and `R 重置` (36.2 px); Bouncing Balls
`点击或空格加球` (84 px) and `指针` (24 px); Introduction `宿主边界` (48 px).
`setStatus()` now constructs text nodes and spans through `replaceChildren`
instead of `innerHTML`, so loading and error messages remain safe plain text;
status elements had `scrollWidth === clientWidth`, documents matched viewport
width, and pages reported zero errors. `.demo-index` joined `readableSelectors`
in both browser and accessibility smoke; the 13-entry runs recorded
`minLabelFont=12`, empty `undersizedLabels`, and continued passing the 44×44
mobile / 24×24 fine-pointer control-target gates.

Typography Playground changed `#text-input` from `rows="2"` to `rows="4"`
without changing `min-height`, `resize`, font size, padding, or the default
text. Before the fix, `clientHeight=50` and `scrollHeight=87` at 1280×800,
390×844, and 320×667 (`scrollHeight=69` at 844×390), with a 52.38 px rendered
height. After the fix, all four viewports measured `rows=4`,
`clientHeight=87`, `scrollHeight=87`, and an 88.75 px rendered height. Fill
with `Restore probe\nline two` and restoring the default text both preserved
`87/87`, the default text stayed intact, saved input-safety state remained
valid, existing interaction/export/performance probes passed, and no
horizontal or document overflow appeared.

Rebuilt `_site` totals 5,263,160 B across 129 files, +2,922 B over the
5,260,238 B baseline at `216e4635`. The showcase index is 44,224 B (+90 B),
the stylesheet is 33,238 B (+38 B), and the 390×844 mobile home shell is
90,705 B across three requests (+128 B: 44,224 B documents + 33,238 B
stylesheets + 13,243 B scripts). Scrolled 640w posters total 128,694 B across
nine WebPs (-138 B), with zero PNG poster requests.

After the code changes, the screenshot refresh ran `npm run build:showcase`,
`npm run smoke:screenshots`, `npm run images:webp`, and `npm run build:showcase`
again. Visual inspection covered the home hero/runner/sketches, four game
hints, Orbit/Particle hints, P5 numbers/status, and Typography textarea; all
protected phrases rendered intact and the hero gradient remained visible.
Forty of the 46 `docs/images` files changed, and total image storage is
7,087,267 B (-2,344 B from 7,089,611 B); the 40 changed files total 6,532,185 B
(-2,344 B from 6,534,529 B), with six unchanged files totaling 555,082 B. By
category, all 14 PNGs total 5,885,485 B (-1,286 B), all 14 full WebPs total
846,314 B (-1,190 B), the nine 640w variants total 128,694 B (-138 B), and the
nine 960w variants total 226,774 B (+270 B). Link smoke passed 14 pages, 13
local links, 14 GitHub README pictures, 14 Mooncakes README images, and 27
poster candidates (nine sources × 640/960/1280 widths) with no issues.

All 13 Toys were packaged twice and produced byte-identical ZIP archives across
the runs. They total 799,429 B, +534 B over the 798,895 B baseline at
`216e4635`. Eight ZIPs changed (Moon Runner, Star Merge, Moon Snake, Platformer
Lab, Generative Orbit, Particle Type, P5 Playground, and Typography
Playground); five kept their P2.25 sizes and hashes. No wasm file changed, so
all ZIP deltas come from edited HTML/CSS or the Typography HTML attribute.

| Toy | Baseline (`216e4635`) bytes | Modified bytes | Delta | Modified SHA-256 |
| --- | ---: | ---: | ---: | --- |
| Moon Runner | 47,872 | 47,898 | +26 | `7de47e18356676042dd2bacc49eb627536932952bf9f27e61a0a1b0474481d68` |
| Star Merge | 41,412 | 41,435 | +23 | `3e6ff592ea53374a379fae08776d131826c4c8df64c0a5f04d9c1e4f66978c49` |
| Meteor Break | 42,596 | 42,596 | 0 | `e5c9b8cdbde7a29f62d25917ba789d24d7e240831d9447ab8adb1a8ff9e17a44` |
| Moon Snake | 41,373 | 41,396 | +23 | `28b82120d0d5fcfd067064bfd8707d30ea09a48e17f945ef5bf7cb227807269f` |
| Platformer Lab | 43,477 | 43,511 | +34 | `235765893205230cecd737f743d600a70d45e5b28a52e193d1f68799c25083b3` |
| Generative Orbit | 39,194 | 39,214 | +20 | `324cdd2d29bf7f2595ff945d3d6d587968192e2153021957483a461dfbee196a` |
| Particle Type | 39,509 | 39,530 | +21 | `0ce0baf49773920022df449fab162a3b9f072073421f11a89ed63b2ba18235fe` |
| P5 Playground | 52,217 | 52,603 | +386 | `6650c5ba1cbfd3ee45453850a6cc91fbcd978b9101ee19ca47b794435266bd98` |
| Frame Player | 37,528 | 37,528 | 0 | `3594f48848279feed87832c1acae3e4da0240ad40629b57e0deb9cffcbad6479` |
| Video Player | 74,111 | 74,111 | 0 | `6ea6695dc0860197c706f55b84db98d561ea212d8ab5c9a0a893745456fa6679` |
| Image Playground | 64,378 | 64,378 | 0 | `b2611e1acac349ec8d41030267772dfd7d73880cf7a65fb573bc8205706e5e93` |
| Typography Playground | 50,773 | 50,774 | +1 | `63f8680645e59f39855fc8687e2148aa74b2c8140b20357338f45f84695feb98` |
| Audio Reactive Visualizer | 224,455 | 224,455 | 0 | `3fd31c98a0f44f495fb061e9355067bb090f9bbc7be42d88fdb1f7df1824a33d` |
| Total (13) | 798,895 | 799,429 | +534 | reproducible across two runs |

Local validation passed `node --check` for
`examples/p5_playground/toy_source/toy.js`, `scripts/browser-smoke.mjs`, and
`scripts/a11y-smoke.mjs`, plus `git diff --check`, `moon fmt --check`,
`moon check`, and `moon doc`. Root tests passed 270/270 native and 276/276
wasm-gc; `sketch` passed 3/3 and `p5` 123/123 on both targets;
`examples/browser_canvas` passed 6/6 wasm-gc. The full native/wasm-gc package
matrix passed all 37 package/target legs with zero failures:
`moon_runner/game` 11/11 and `moon_runner/sketch` 2/2, `star_merge/game` 11/11,
`meteor_break/game` 13/13, `moon_snake/game` 11/11,
`generative_orbit/sketch` 4/4, `particle_type/sketch` 4/4,
`frame_player/sketch` 4/4, `video_player/sketch` 4/4,
`image_playground/sketch` 7/7, `typography_playground/sketch` 6/6,
`audio_reactive/sketch` 6/6, `platformer_lab/game` 12/12 and
`platformer_lab/sketch` 2/2, and `p5_playground/sketch` 8/8, each matching on
native and wasm-gc where both targets exist. Browser smoke passed all 13
entries, coarse-pointer checks, lifecycle/upload/export/reduced-motion probes,
the real Bilibili Typography host probe, and zero page errors or horizontal
overflow. Accessibility smoke passed home desktop/mobile/landscape plus all 13
entries with axe serious/critical=0. Performance smoke passed all 13 entries,
with 12 at 60 fps and Image Playground at 59.01 fps (p95 16.8 ms, max 49.9 ms),
and 0 B wasm linear-memory growth for every entry. Link smoke passed 14 pages,
13 local links, 14 GitHub README pictures, 14 Mooncakes README images, and 27
poster candidates; memory smoke passed native peaks
2.50/2.75/66.75/3.75 MiB and 13/13 wasm modules with exported memory handles.

The copy, textarea-clip, readable-index, readable-label, target-size,
page-error/overflow, accessibility, link, memory, upload/export/lifecycle,
and reduced-motion checks are the deterministic CI gates; no wall-clock
microbenchmark was added. The Chromium frame-rate samples and exact pixel
geometry above are local measurements of this commit, not portable
wall-clock claims. No public MoonBit package symbol or `.mbti`, showcase URL,
lifecycle/game-state state key, shared Canvas2D host ABI, or Toy import/export
changed; root `README.md` remains untouched.

### 2026-12-22 compact landscape host panels

The baseline audit after PR #116 (`de896de9`) found the shared short-landscape
`--stage-width` rule and the earlier `max-width: 860px` stacking rule put the
panel below the fold at 844×390. At 844×390 the shell measured
`x=173.1, y=56.7, w=497.8, h=280, bottom=336.7` and the panel measured
`x=173.1, y=342.7, w=497.8`, with document heights 666 (P5 Playground), 720
(Frame Player), 640 (Video Player), 692 (Image Playground), 1,037 (Typography
Playground), and 657 (Audio Reactive Visualizer); the 390 px viewport ended
before every panel began. At 900×420 the desktop grid kept two columns but the
stage-only width formula shrank the shell to `245.1×137.9` at `y=171` with a
300 px panel and document heights 437 / 471 / 426 / 459 / 840 / 510. At
960×430 the shell was `262.9×147.9` at `y=166` with a 300 px panel and
document heights 437 / 471 / 430 / 459 / 840 / 510. The 568×320 stacked view
was unchanged and remained outside the compact range because compact landscape
starts at 600 px.

Each of the six panel-bearing stylesheets now has one scoped
`@media (orientation: landscape) and (max-height: 480px) and (min-width: 600px) and (max-width: 960px)`
block after the existing `max-width: 860px` and short-landscape rules and
before the touch-target block. The block shares
`--panel-width: clamp(280px, 36vw, 320px)` across the page header, stage,
shell, and panel, updates `--stage-width` to
`min(100%, calc((100dvh - 110px) * 16 / 9 + var(--panel-width) + 6px))`, uses
`grid-template-columns: minmax(0, 1fr) var(--panel-width)` with a 6 px gap and
top alignment, and makes `.sketch-shell` sticky at 8 px with `align-self: start`.
Typography Playground additionally collapses `.control-grid` to one column
inside that block. Existing desktop, mobile, portrait, and 568×320 rules are
unchanged.

Browser smoke defines compact landscape as height `<= 480`, width greater than
height, and width `600–960`, and sweeps all six panel-bearing entries at
600×360, 667×375, 768×360, 844×390 (reusing `landscapeWide`), 900×420, and
960×430. Each compact probe records shell, panel, stage, header, sticky
position, gap, overlap, stage alignment, control counts/overflow/overlap, and
Typography textarea metrics under `entryChrome.compactLandscape...`. It starts
at scroll top 0 and gates no document horizontal overflow, header/stage/footer
alignment, 12 px labels, 44×44 control targets, fully visible initial shell,
a `280–321 px` panel, a shell at least 280 px wide, zero shell/panel overlap,
panel left `>= shell right + 4`, top alignment within 1.5 px, stage width equal
to shell width plus panel width plus gap within 1 px, both rects inside
`.stage`, computed sticky position with `8 px ± 1 px` top, all visible
interactive and styled controls inside the panel with `scrollWidth <=
clientWidth + 1`, and pairwise styled-control overlap at most 0.5 px².
Typography must keep `rows="4"`, `clientHeight > 0`, `scrollHeight <=
clientHeight + 1`, `scrollWidth <= clientWidth + 1`, and panel containment.
After measuring, smoke scrolls to the document bottom, waits 120 ms, requires
the shell to remain fully visible, requires pinning at `8 px ± 1 px` whenever
`scrollY >= initialShellTop - 7`, and restores `window.scrollTo(0, 0)` in
`finally`; failure to restore scroll fails the probe. The old below-shell and
full-stage-width gate now applies only to non-compact stacked views.

Fresh-load geometry at all six compact sizes was:

| Viewport | Shell (w×h) | Panel w | Gap | Stage w | Header/stage Δ | Shell top | Sticky top |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 600×360 | 298×167.6 | 280 | 6 | 584 | 0 | 56.7 | 8 |
| 667×375 | 365×205.3 | 280 | 6 | 651 | 0 | 56.7 | 8 |
| 768×360 | 444.4×250 | 280 | 6 | 730.4 | 0 | 56.7 | 8 |
| 844×390 | 497.8×280 | 303.8 | 6 | 807.6 | 0 | 56.7 | 8 |
| 900×420 | 551.1×310 | 320 | 6 | 877.1 | 0 | 56.7 | 8 |
| 960×430 | 568.9×320 | 320 | 6 | 894.9 | 0 | 56.7 | 8 |

Fresh initial document heights and Typography textarea metrics at those sizes
were:

| Viewport | P5 | Frame | Video | Image | Typography | Audio | Textarea client/scroll height | Textarea client/scroll width |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 600×360 | 436 | 468 | 475 | 456 | 1,045 | 524 | 87/87 | 238/238 |
| 667×375 | 436 | 468 | 475 | 456 | 1,045 | 524 | 87/87 | 238/238 |
| 768×360 | 436 | 468 | 475 | 456 | 1,045 | 524 | 87/87 | 238/238 |
| 844×390 | 437 | 470 | 425 | 458 | 1,047 | 509 | 87/87 | 262/262 |
| 900×420 | 433 | 471 | 426 | 459 | 1,013 | 458 | 87/87 | 278/278 |
| 960×430 | 433 | 471 | 430 | 459 | 1,013 | 458 | 87/87 | 278/278 |

The 844×390 shell remained `497.8×280` at `y=56.7` and the Audio height
matched the 509 px prototype; browser smoke's post-interaction probes later
measured Audio at 560 px for 600/667/768, 545 px at 844×390, and 494 px for
900/960, and Video at 493 px for 600/667/768 with the remaining heights
unchanged. The geometry, sticky, control, and textarea gates were identical
before and after those interactions. Across all six sizes and entries, overlap
area was 0, header/stage width delta was 0, every shell and panel sat inside
`.stage`, document scroll width equaled the viewport, and minimum label font
was 12 px with empty `undersizedLabels`. The 44×44 target gate passed for all
visible enabled controls. Control counts were 6 (P5 Playground), 6 (Frame
Player), 5 (Video Player), 5 (Image Playground), 11 (Typography Playground),
and 5 (Audio Reactive Visualizer), with zero out-of-bounds controls, zero
horizontal overflow, zero styled-control overlap pairs, and maximum overlap
area 0. Typography kept `rows="4"` and 87/87 client/scroll px at all six
sizes. The 568×320 view stayed stacked with a 373.3 px panel; 1280×720,
1280×560, 390×844, and 320×667 kept their prior desktop and stacked layouts.

Sticky bottom-scroll results per compact viewport were:

| Viewport | Bottom scrollY (P5 / Frame / Video / Image / Typography / Audio) | Threshold crossed | Pinned at y ≈ 8 |
| --- | --- | --- | --- |
| 600×360 | 76 / 108 / 133 / 96 / 685 / 200 | All six | All six |
| 667×375 | 61 / 93 / 118 / 81 / 670 / 185 | All six | All six |
| 768×360 | 76 / 108 / 133 / 96 / 685 / 200 | All six | All six |
| 844×390 | 47 / 80 / 35 / 68 / 657 / 155 | Frame, Image, Typography, Audio | Frame, Image, Typography, Audio |
| 900×420 | 13 / 51 / 6 / 39 / 593 / 74 | Frame, Typography, Audio | Frame, Typography, Audio |
| 960×430 | 3 / 41 / 0 / 29 / 583 / 64 | Typography, Audio | Typography, Audio |

The sticky threshold was `initialShellTop - 7 = 49.7 px`. Entries that did not
cross it stayed fully visible at their natural top (for example P5 Playground
at 9.7 px / 43.7 px / 53.7 px, Video Player at 21.7 px / 50.7 px / 56.7 px for
844/900/960). Typography pinned at all six sizes, and scroll was restored to
`window.scrollY=0` after every compact probe.

Validation passed `node --check scripts/browser-smoke.mjs`, `git diff --check`,
`moon fmt --check`, `moon check`, and `moon doc`; root tests passed 270/270
native and 276/276 wasm-gc; `sketch` passed 3/3 and `p5` 123/123 on both
targets; `examples/browser_canvas` passed 6/6 wasm-gc; and all 37 package/target
legs passed with zero failures, including P5 Playground 8/8, Frame Player 4/4,
Video Player 4/4, Image Playground 7/7, Typography Playground 6/6, and Audio
Reactive Visualizer 6/6. Browser smoke passed 13 entries, coarse-pointer
checks, the real Bilibili Typography host, lifecycle/reduced-motion/export/
upload/host-frame-on-demand/image idle-redraw probes, canvas viewport/pointer
filtering, copy-integrity probes at 1280×800/390×844/320×667/844×390 (including
P5 DOM-node status spans and 12 px `.demo-index` labels), fresh-page Typography
`87/87` client/scroll px at all four copy viewports, and zero page errors.
Accessibility smoke passed home desktop/mobile/landscape plus all 13 entries
with axe serious/critical=0. Performance smoke passed 13 entries: 12 stayed at
60 fps with p95 ≈ 16.7–16.8 ms and max ≈ 16.8 ms; Image Playground measured
59.01 fps, p95 16.7 ms, and max 33.4 ms; every entry measured 0 B wasm memory
growth. Link smoke passed 14 pages, 13 local links, 14 GitHub README pictures,
14 Mooncakes README images, and 27 poster candidates (nine sources × 640/960/1280
widths). Memory smoke passed native peaks 2.25/2.75/66.75/3.75 MiB and 13/13
wasm modules with exported memory handles.

Rebuilt `_site` totals 5,266,749 B across 129 files, +3,589 B over the PR #116
baseline 5,263,160 B. The showcase index stayed 44,224 B, the stylesheet stayed
33,238 B, the 390×844 mobile home shell stayed 90,705 B across three requests
(44,224 B documents + 33,238 B stylesheets + 13,243 B scripts), and scrolled
640w posters stayed 128,694 B across nine WebPs. The exact per-file site
deltas were:

| Site file | Baseline bytes | Modified bytes | Delta |
| --- | ---: | ---: | ---: |
| `_site/sketches/p5-playground/style.css` | 9,835 | 10,424 | +589 |
| `_site/demos/frame-player/style.css` | 9,786 | 10,375 | +589 |
| `_site/demos/video-player/style.css` | 10,657 | 11,246 | +589 |
| `_site/demos/image-playground/style.css` | 9,961 | 10,550 | +589 |
| `_site/demos/typography-playground/style.css` | 10,843 | 11,487 | +644 |
| `_site/demos/audio-reactive-visualizer/style.css` | 9,896 | 10,485 | +589 |
| `_site/games.json` | 6,006 | 6,006 | 0 |
| Total `_site` | 5,263,160 | 5,266,749 | +3,589 |

`games.json` kept its byte length and updated the normalized `toySha256`
digests for the six changed Toys; no wasm file changed. All 13 Toys packaged
byte-identically across two `npm run package:toys` runs. The archives total
800,004 B, +575 B over 799,429 B; the six panel ZIPs gained 92–97 B each
because their compressed CSS grew, while the other seven kept their P2.26
sizes and hashes.

| Toy | Baseline bytes | Modified bytes | Delta | Modified SHA-256 |
| --- | ---: | ---: | ---: | --- |
| Moon Runner | 47,898 | 47,898 | 0 | `7de47e18356676042dd2bacc49eb627536932952bf9f27e61a0a1b0474481d68` |
| Star Merge | 41,435 | 41,435 | 0 | `3e6ff592ea53374a379fae08776d131826c4c8df64c0a5f04d9c1e4f66978c49` |
| Meteor Break | 42,596 | 42,596 | 0 | `e5c9b8cdbde7a29f62d25917ba789d24d7e240831d9447ab8adb1a8ff9e17a44` |
| Moon Snake | 41,396 | 41,396 | 0 | `28b82120d0d5fcfd067064bfd8707d30ea09a48e17f945ef5bf7cb227807269f` |
| Platformer Lab | 43,511 | 43,511 | 0 | `235765893205230cecd737f743d600a70d45e5b28a52e193d1f68799c25083b3` |
| Generative Orbit | 39,214 | 39,214 | 0 | `324cdd2d29bf7f2595ff945d3d6d587968192e2153021957483a461dfbee196a` |
| Particle Type | 39,530 | 39,530 | 0 | `0ce0baf49773920022df449fab162a3b9f072073421f11a89ed63b2ba18235fe` |
| P5 Playground | 52,603 | 52,700 | +97 | `f8ccc59b42aab8a29f9ffa3e653a40e32478bf3ed01b67f85b9b27466465affc` |
| Frame Player | 37,528 | 37,624 | +96 | `1ee708d9c765c82213c984fc2d17916a04642e9a86a45f9c8f5dde8efd9f088e` |
| Video Player | 74,111 | 74,203 | +92 | `88ec553b27c7c20cbf1930cd9a95019d53d19b10328269cfe51c0ab4bc6217b3` |
| Image Playground | 64,378 | 64,475 | +97 | `88510639cc1a6883c71ab46706dd887a4e1a0cd509d015c0de715be2e1443d8f` |
| Typography Playground | 50,774 | 50,870 | +96 | `d96ffb6d2e3a258bc8aa1d5a2c67a5638bdb06d2fb4e8f966acab6a7be9c3313` |
| Audio Reactive Visualizer | 224,455 | 224,552 | +97 | `f8bceb1a7e0354510519e7189a8f0eace3f860ef0b74e993e8b1ecb4c5c14fb6` |
| Total (13) | 799,429 | 800,004 | +575 | reproducible across two runs |

The six changed ZIP baseline hashes were `6650c5ba…` (P5 Playground),
`3594f488…` (Frame Player), `6ea6695d…` (Video Player), `b2611e1a…` (Image
Playground), `63f86806…` (Typography Playground), and `3fd31c98…` (Audio
Reactive Visualizer); their wasm members stayed byte-identical, so all ZIP
deltas came only from the edited CSS bytes.

The screenshot refresh ran `npm run smoke:screenshots` and `npm run images:webp`
after the site build. Compact-landscape CSS does not apply at the 1280×720
screenshot viewport, and the committed `docs/images` directory was already 46
files / 7,087,267 B: 14 PNGs 5,885,485 B, 14 full WebPs 846,314 B, nine 640w
WebPs 128,694 B, and nine 960w WebPs 226,774 B. Two identical refreshes changed
the same 34 files to different bytes because canvas animation-frame timing
varies across fresh pages (7,098,603 B on the first run, 7,096,133 B on the
second); the three deterministic poster sets for Image Playground, P5
Playground, and Typography Playground kept 12 files byte-identical. Because
the drift was unrelated animation churn, the committed images were restored
rather than committed, so `docs/images` remains 46 files / 7,087,267 B and link
smoke still finds all 27 poster candidates. The asset refresh itself completed
without errors.

### Running it locally

```sh
npm ci
node scripts/build-showcase.mjs
npm run perf
```

The script writes `artifacts/perf-smoke.json`. It exits non-zero for a threshold
failure, a page error, or a failed request. In CI the report is uploaded with
the browser quality evidence.

Common sources of variance include headless Chromium startup, runner CPU
contention, display refresh behavior, forced-GC timing, the 30 FPS host cadence
of `frame-player`, the image filter-cycle timer, and thermal/background
throttling. The typography parameter-cycle timer also contributes input/relayout
work that is not present in a static text frame. Treat the CI artifact as the
authoritative run for the commit that produced it.

## Native and wasm-gc soak

The soak tests are deterministic and avoid wall-clock pass/fail assertions so
they remain useful on slow runners.

| Area | Coverage | Location |
| --- | --- | --- |
| Particle system | 100,000 deterministic updates; repeated emit/death cycles; live count stays bounded; sampled positions remain finite; final long update clears the pool | `soak_test.mbt` |
| Image | 2,000 `from_rgba`/`copy`/`to_rgba`/`set_pixel` churn cycles; copy independence and pixel round trips; 4096×4096 exactly at the 64 MiB limit; 4097×4096 rejected as oversize; exact-limit `from_rgba` length validation | `p5/soak_test.mbt` |
| Recorder | 100,000 recorded commands in ten batches; repeated `take`/reset; no stale snapshot or unbounded batch growth | `p5/soak_test.mbt` |

Run the same checks under both supported test targets:

```sh
moon test --target native
moon test p5 --target native
moon test --target wasm-gc
moon test p5 --target wasm-gc
```

The 64 MiB image boundary case deliberately allocates one full-size image only
once rather than copying it in the churn loop, keeping the package tests within
the normal CI budget. The tests assert behavior and bounds, not elapsed time.

### Native RSS and wasm linear-memory evidence

`scripts/memory-smoke.mjs` (`npm run memory`) complements the deterministic
soaks with OS-level memory evidence. On Linux and macOS it runs `/usr/bin/time`
against the generated native blackbox test executables for `soak_test.mbt:0-0`
(a baseline process launch) and each individual soak test, then parses the OS
peak resident-set size (GNU `-v` reports KiB; BSD `-l` reports bytes). It also
validates each native test result record and writes the evidence to
`artifacts/memory-smoke.json`. Unsupported platforms record native RSS as
unavailable rather than inventing a value, and a missing `/usr/bin/time` fails
the run.

The blocking native budgets are 16 MiB peak RSS for bounded soaks and 80 MiB
for the image boundary soak, which may hold one full 64 MiB RGBA image plus
runtime and allocator overhead. Elapsed time and the per-process baseline delta
are recorded for diagnostics but are not gates. A 2026-12-20 local Linux run
measured:

| Package/test | Peak RSS | Incremental peak | Budget |
| --- | ---: | ---: | ---: |
| Root: particle system soak | 2.50 MiB | 512 KiB | 16 MiB |
| p5: image churn soak | 2.75 MiB | 512 KiB | 16 MiB |
| p5: 64 MiB image boundary soak | 66.75 MiB | 64.50 MiB | 80 MiB |
| p5: recorder soak | 3.75 MiB | 1.50 MiB | 16 MiB |

Baseline process peak RSS was 2.00 MiB for the root executable and 2.25 MiB
for the p5 executable; the corresponding elapsed durations were 51.3 ms,
267.6 ms, 61.7 ms, and 222.6 ms. Peak RSS is an isolated single-test OS
measurement, not allocator-internal profiling, long-running process residency,
or device memory. The quality job uploads the report as the
`mo-creative-memory-report` artifact.

When `_site/games.json` is present (the default run after
`node scripts/build-showcase.mjs`), the script also compiles and audits all
thirteen built wasm-gc modules. It parses the wasm memory and export sections,
cross-checks memory export names against `WebAssembly.Module.exports`, counts
memory imports through `WebAssembly.Module.imports`, and records each module's
declared memory limits, SHA-256, and byte size. The 2026-12-20 audit found 13/13
modules with one declared internal memory each: minimum one page (65,536 B), no
maximum, neither shared nor memory64, zero memory imports, and zero memory
exports. Packaging then added the standard `memory` export to every built Toy
module, adding 9 bytes each (117 bytes across the thirteen site modules). The
cleanup rebuild stages 129 files / 5,223,514 B. The 2026-12-21 audit confirms
13/13 modules keep one
1-page unbounded internal memory, zero memory imports, and now export exactly
one handle named `memory` at the declared memory index; the report records
`summary.allModulesExportMemoryHandle: true`.

`instance.exports.memory` is now present, and the 2026-12-21 local perf run
sampled every entry's linear memory at 65,536 B (one page) before the measured
window and 65,536 B after it: 0 B growth (0 pages) for all 13 entries,
including the 600-frame Host Frame Player and Particle Type soaks. The browser
gate therefore covers real linear-memory growth alongside
the V8 heap signal. An earlier local CDP heap probe showed that frame data
uploaded through `runtime_frame_begin` is visible in the V8 heap: a 640×360
call raised the post-GC heap by 792,104 B, and a 2048×2048 call (16,777,216
RGBA bytes) raised it by 15,855,616 B. The two measurements are complementary:
`exports.memory.buffer` exposes the module's linear memory, while the CDP heap
sample includes wasm-gc GC objects.

### Hot-path microbenchmarks

Three opt-in `moon bench` suites cover the allocation-sensitive paths used by
the showcase:

```sh
moon bench --target native --release particles_bench_test.mbt
moon bench --target native --release p5/image_bench_test.mbt
moon bench --target native --release p5/text_layout_bench_test.mbt
```

The particle suite keeps 12 and 128 live particles across 1,000 updates. The
image suite measures RGBA export, deep copy, and 8-pixel box blur at
512×384 and 1024×768, plus repeated image recording into a `create_graphics`
buffer. The text suite keeps the word, character, and near-full-width word
cases used by the audit. These are developer diagnostics for before/after work,
not CI gates; CI continues to use the deterministic soak tests and the browser
frame/memory thresholds above.

### Opt-in text-layout measurement

`p5/text_layout_bench_test.mbt` keeps the 2026-12-13 audit probe as a permanent
native benchmark for whole-candidate wrapping in `p5/text_layout.mbt`. It
injects a deterministic measure function and uses the
bench framework's repeated samples; these are not CI gates.

The 2026-12-19 layout change reused exact candidate widths for emitted lines
and removed duplicate candidate checks without introducing an additive width
cache. `p5/text_layout_test.mbt` covers kerning-sensitive measurement and call
counts, and `examples/browser_canvas/runtime.js` now stores text-handle
uploads as arrays joined once instead of concatenating on every code point.
Three consecutive before/after runs on 2026-12-19 gave:

| Input | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 99.93 µs (98.12–104.67 µs) | 101.52 µs (101.50–104.39 µs) | comparable |
| 900 chars, char wrapping | 163.40 µs (159.43–165.04 µs) | 163.10 µs (161.23–175.87 µs) | comparable |
| 1800 chars, char wrapping | 325.22 µs (315.97–339.44 µs) | 324.44 µs (314.87–371.24 µs) | comparable |
| 3600 chars, char wrapping | 640.11 µs (632.13–653.94 µs) | 634.23 µs (633.65–654.20 µs) | comparable |
| 900 near-full-width words | 5.21 ms (5.21–5.33 ms) | 2.84 ms (2.84–2.86 ms) | 45% lower |
| 1800 near-full-width words | 20.30 ms (19.19–20.99 ms) | 11.05 ms (10.75–11.19 ms) | 46% lower |

The near-full-width sequence still grew from 2.84 ms to 11.05 ms (3.89×) when
the input count doubled, while the char-wrapped cases stayed near 2×. Exact
layout must still measure whole candidate strings because host `measureText`
may include kerning and ligatures and is not necessarily additive; further
asymptotic work needs a host-provided incremental contract. The full comparison
is recorded in [`typography.md`](typography.md).

The 2026-12-21 follow-up preserves those exact semantics and reduces allocation,
upload, join, layout, and redundant redraw work. `split_chars_by_width` now
builds character-wrap candidates by direct `String` concatenation instead of
repeated `StringBuilder` conversion. Three pinned (`taskset -c 31`) native runs
reduced char-wrap medians for 900 / 1800 / 3600 characters from 155.43 /
325.96 / 637.18 µs to 132.45 / 255.73 / 515.77 µs (15% / 22% / 19% lower); the
unchanged 300-word fitting control stayed comparable (106.80 → 106.96 µs).
The browser surface keeps one live host text handle and font snapshot, returns
cached width for exact duplicate text+font, appends only the new suffix for
prefix-extending candidates, and still calls Canvas2D `measureText` on the exact
whole candidate. Runtime text handles store appended parts and join only new
parts when needed. Typography Playground draws retained `layout.lines` directly
instead of re-running whole-text layout, and its Toy uses `sketch.no_loop()` with
request-redraws instead of redrawing every runtime tick.

A controlled headless Chromium probe (three interleaved baseline/modified
rounds, nine samples per input) reduced medians for 300 / 900 / 1800
five-character words from 23.7 / 210.4 / 717.5 ms to 14.1 / 109.0 / 314.7 ms
(41% / 48% / 56% lower). The modified probe sequence recorded 37,341,034
measured characters, 110,500 appended code points (about 338× fewer boundary
uploads), and 9,044 incremental measure reuses; each run also saved one cached
whole-text measurement (calls 306 → 305, 906 → 905, 1806 → 1805). Browser smoke
now gates incremental-handle width parity and positive long-text reuse
diagnostics. Canvas2D still measures whole candidates, so the modified build
grew about 2.9× from 900 to 1800 words (109.0 → 314.7 ms); further asymptotic
work still needs a host-provided incremental measurement contract that accounts
for shaping, not additive width caching.

The browser smoke now applies a legal 1,200-word, 13,199 B long-text fixture to
Typography Playground, verifies truncation to three lines within the wrap width
and 230 px preview limit, and records end-to-end `elapsedMs` in
`artifacts/browser-smoke.json` instead of imposing a brittle wall-clock
threshold. The 2026-12-19 local run measured 145.6 ms including the staged text
upload, layout, and redraw; a second final run measured 151.6 ms.

A further 2026-12-21 layout change bounds finite `max_height` truncation. The
previous implementation wrapped and measured every explicit line and every
wrapped piece before dropping lines past `max_height`; a 3,600-word
10-character paragraph retained only three lines but still paid for the whole
paragraph. `layout_text` now computes `floor(max_height / line_height).max(1)`
before wrapping, stops explicit lines and wrapped candidate production once
that budget is filled and one extra line is proven, and measures final widths
only for retained lines. `WordWrapCursor` streams words without building a unit
array for the whole line, `split_chars_by_width` stops at the line limit and
reports whether more pieces exist, and `split_explicit_lines` avoids copying
content without LF or CR. Kerning/ligature whole-candidate decisions,
non-monotonic first-overflow breaks, whitespace handling, and `truncated`
semantics stay exact.

Three pinned (`taskset -c 31`) before/after runs against the `7b7f4f5`
baseline gave:

| Input | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 107.69 µs (107.01–110.02 µs) | 87.15 µs (85.99–87.93 µs) | 19% lower |
| 900 chars, char wrapping | 134.50 µs (129.89–136.36 µs) | 121.91 µs (119.62–123.93 µs) | 9% lower |
| 1800 chars, char wrapping | 259.63 µs (245.44–269.48 µs) | 238.12 µs (236.35–245.12 µs) | 8% lower |
| 3600 chars, char wrapping | 535.43 µs (526.97–555.01 µs) | 483.54 µs (471.21–558.59 µs) | 10% lower |
| 900 near-full-width words | 4.24 ms (4.16–4.34 ms) | 4.17 ms (4.16–4.92 ms) | comparable |
| 1800 near-full-width words | 17.02 ms (16.73–17.06 ms) | 16.52 ms (15.85–18.16 ms) | comparable |
| 3600 words × 10 chars, `max_height=230`, 3 retained lines | 1.70 ms (1.68–1.84 ms) | 161.78 µs (156.44–171.09 µs) | about 10.5× faster |

The near-full-width word controls remain superlinear because exact layout still
measures whole candidate strings; the truncation early stop only avoids work
for lines that `max_height` discards. Further asymptotic gain still needs a
host-provided incremental measurement contract that accounts for shaping.

Browser smoke now adds host diagnostics to the 1,200-word fixture, requires
finite positive append, measure, reuse, and call deltas, and fails when the
truncated layout measures more than twice the fixture's 13,199 bytes. The local
run recorded 13,741 measured characters (73% less than the previous 51,299),
14,067 appended code points, 6 incremental reuses, 55 measure calls, and
49 ms end-to-end while still truncating to three lines within 560.29×174 px.

### Opt-in graphics image recording measurement

`RecordingSurface::draw_image` previously called `Image::copy()` for every
recorded image op, copying the whole RGBA buffer even when the same unchanged
image was drawn repeatedly. Recording now freezes the source buffer through a
shared snapshot marker; the next pixel write, resize, or in-place filter copies
the buffer before mutating it. Recorded and replayed pixels therefore keep
record-time snapshot semantics without paying a full image copy for every draw.

`p5/image_bench_test.mbt` adds a permanent native benchmark that clears a
1024×768 graphics buffer and records the same 1024×768 image 32 times. Three
consecutive before/after runs on 2026-12-19 gave:

| Case | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 32 × recorded 1024×768 image | 35.73 ms (33.85–41.61 ms) | 3.85 µs (3.48–4.15 µs) | about 9,300× lower |

`Image::copy` and `to_rgba` stayed comparable (copy median 440.87 µs before and
454.47 µs after; `to_rgba` median 505.12 µs before and 444.61 µs after), so the
snapshot marker did not regress the existing image hot paths. The benchmark is,
like the other suites, a developer diagnostic rather than a CI gate.
`p5/graphics_test.mbt` verifies that recorded snapshots survive source pixel
writes, `filter_in_place`, `resize`, shallow image copies, and nested graphics
replay, while a new recording after mutation captures the changed pixels.

### Not covered

- native allocator-internal behavior, real-device memory pressure, and
  long-running native process residency beyond the isolated per-soak peak RSS
  measured by `scripts/memory-smoke.mjs`;
- wasm linear-memory retention or allocator/GC internals beyond the
  `exports.memory.buffer` byteLength sampled before and after each perf window;
- GPU framebuffer growth, driver behavior, or rendering correctness on real
  devices;
- browser sessions much longer than the 600-frame smoke, multiple tabs, device
  sleep/resume, thermal throttling, and network variability;
- CPU sampling and allocation profiling; the JS heap gate is a coarse
  regression signal, not a leak proof.

Future work can add per-entry budgets, longer opt-in soak runs,
allocator-internal profiling, and longer-lived native/device memory sampling
once the host and device matrix is stable enough to make them useful gates.
