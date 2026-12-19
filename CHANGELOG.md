# Changelog

All notable changes to Mo Creative are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project follows the 0.x compatibility policy in
[`docs/compatibility.md`](docs/compatibility.md).

## [Unreleased]

### Added

- Added `ParticleSystem::particles_copy`, a deep snapshot of the live particle
  pool: mutating the returned array or particle fields does not affect the
  internal pool, and later pool updates do not change the snapshot. Existing
  `particles()` keeps its internal-array behavior for migration and hot-path
  reading. `core_test.mbt` covers snapshot isolation, update isolation, and
  empty pools; no existing signature, showcase URL, state key, Toy ABI, or
  finite-input behavior changed.
- The shared runtime exposes `window.__moCreativeRuntime.imports`, and browser
  smoke now directly probes the host image ABI. Image Playground asserts
  invalid dimensions and unsafe/over-64-MiB buffers return `0`, out-of-range or
  fractional chunk offsets and invalid handles are no-ops, partial chunks keep
  zero-filled pixels, reused staging buffers are cleared, and invalid
  `draw_image` sizes do not paint. It also uploads a deterministic 640×360
  image through the real chunk path and checks nine pixels across chunk
  boundaries.
- Showcase posters now ship committed WebP siblings and use `<picture>` with a
  PNG fallback, so nine deferred previews decode from 255,984 B of full-size
  WebP instead of 1,597,945 B of PNG (84% smaller). `npm run images:webp`
  regenerates the WebP files after screenshots change. The performance smoke
  scrolls the home, requires every poster to load through one WebP candidate
  with no PNG poster requests, and fails above 160 KiB of scrolled poster
  payload.
- Showcase posters now expose deferred responsive WebP candidates at 640w,
  960w, and 1280w through `data-poster-srcset`; when a poster approaches the
  viewport, the loader sets `sizes` from the rendered cover width before
  assigning `srcset`. At 390×844 DPR1 all nine posters select 640w and decode
  102,750 B (60% smaller than full-size WebP); mobile DPR2 selects nine 960w
  (174,390 B), mobile DPR3 selects nine 1280w (255,984 B), and 1280×720 DPR1
  selects seven 640w, one 960w, and one 1280w (128,128 B). Browser smoke covers
  those branches, the dynamic `sizes` value, and one request per poster; link
  smoke parses WebP headers to verify all 27 candidates match their width
  descriptors. `npm run images:webp` emits 18 poster variants with Lanczos
  downscaling (102,750 B for 640w and 174,390 B for 960w).
- The GitHub README gallery now uses `<picture>` with WebP sources and PNG
  fallbacks for all fifteen screenshots; the Mooncakes README keeps plain PNG
  Markdown because Mooncakes rejects raw HTML. The fifteen WebP files total
  771,048 B, 83% smaller than the 4,421,335 B PNG originals, while the
  full-page showcase screenshot alone drops from 2,218,931 B to 408,340 B. All
  PNG fallbacks remain committed. `npm run images:webp` encodes every PNG in
  `docs/images/`; `npm run posters:webp` remains an alias. Link smoke verifies
  the GitHub picture sources, PNG fallbacks, alt text, and files, plus complete
  Markdown image coverage in the Mooncakes README.
- The performance smoke now measures the showcase home at 390×844 before the
  entry loop, records decoded response sizes by resource type, and fails above
  240 KiB, if any deferred poster image is requested, or if the guarded mobile
  hero fetches `/sketches/generative-orbit/` before activation. With the hero
  deferred, responsive poster candidates, and poster fallbacks in place, the
  2026-12-19 baseline is 88,279 B across 3 requests (44,883 B documents,
  32,735 B stylesheets, 10,661 B scripts) with zero hero or poster resources;
  the responsive markup and loader added 2,058 B over the previous 86,221 B
  shell, and the previous eager-hero payload was 158,673 B across 8 requests.
- Skip links on the showcase home and all fourteen entries now target
  `main#main-content` with `tabindex="-1"`, so keyboard focus moves to the main
  landmark instead of only scrolling. The shared runtime forwards game keys
  only when focus is on the canvas or page body, preserving native Enter,
  Space, and arrow behavior on links, buttons, inputs, and selects. The
  accessibility smoke presses Enter on every skip link and verifies the focus
  move.
- **P4.1: Yiren Autochess vertical slice.** `examples/yiren_autochess` is the
  fourteenth showcase entry: a 12-round single-player autochess with 18
  purchasable units plus 张之维, five factions and five roles, finite shop pools,
  merging, items, eight augments, deterministic AI, fixed-tick combat, one
  time stop, a boss round, and victory/defeat/restart. Rules, economy, input
  semantics, combat, and AI live in `examples/yiren_autochess/game`; p5 paint
  lives in `examples/yiren_autochess/paint`; the browser entry is at
  `_site/games/yiren-autochess/index.html`.
- Additive browser-host capabilities: `BrowserCanvasSurface::new_sized`,
  `publish_state`, `announce`, and `prefers_reduced_motion`. The shared runtime
  accepts optional `data-logical-width`, `data-logical-height`, `data-max-dpr`,
  and `data-game-state-key`; the game-state key is separate from the lifecycle
  key. Existing Toys keep the 960×540 / DPR 2 defaults.
- Showcase, packaging, browser smoke, performance/accessibility harnesses, and
  CI now include the fourteenth entry. `docs/yiren-autochess.md`,
  `examples/yiren_autochess/README.md`, and the `docs/images/yiren-autochess.png`
  screenshot document the MVP and its fan-work/IP boundary.
- `p5.Image::content_digest()` returns a lazily computed 64-bit fingerprint of
  the current RGBA pixels. Its low 32 bits match the existing frame, video, and
  image-playground FNV-1a digests, while hosts can use the full value as an
  upload-cache key. Pixel writes, `resize`, and in-place filters invalidate the
  fingerprint; `copy` preserves it.

### Changed

- `FixedStep` now clamps finite `max_frame_ms` values to at most
  `max(1000, max_steps * step_ms)` ms and bounds the retained accumulator to
  `max(max_frame_ms, step_ms)` after every push. A 1.0e12 ms pathological cap
  at 50 Hz/4 steps therefore contributes 920 ms instead of nearly 1.0e12 ms,
  and repeated full-cap pushes keep the same bounded leftover instead of
  growing catch-up debt without limit. Non-finite configuration still falls
  back to the 100 ms default, leftover time still drains on later pushes, and
  a cap below one step still accumulates enough time to advance. `core_test.mbt`
  covers caps above the ceiling, low-rate configs, infinite and huge finite
  deltas, repeated pathological pushes, full-cap backlog bounds, sub-step
  caps, and drain; `sketch/clock_test.mbt` covers extreme finite timestamp
  gaps. Function signatures and `pkg.generated.mbti` are unchanged.
- `Aabb::new` and `Circle::new` now normalize invalid geometry inputs instead
  of storing them: non-finite coordinates fall back to `0.0`, negative or
  non-finite width, height, or radius become `0.0`, and finite extents whose
  far edge would overflow are treated as `0.0`. `Aabb` and `Circle` methods
  apply the same normalization to public fields, `Aabb::overlaps` requires
  positive overlap on both axes, and `Circle` distance checks use
  overflow-safe `@cmath.hypot`. Zero-extent boxes and zero-radius circles never
  overlap; ordinary finite boxes with positive non-overflowing extents and
  circles with positive finite radii keep their previous behavior.
  `core_test.mbt` covers NaN/Infinity/negative/overflowing AABBs and circles,
  zero extents, touching edges, raw field normalization, and `1.1e200`-scale
  distances.
- `image_chunk` now requires a safe non-negative integer chunk index instead of
  accepting fractional indices whose `chunk * 32` happened to land inside the
  RGBA buffer. Fractional, non-finite, and out-of-range chunks are ignored.
- `create_graphics` image recording now captures pixels through copy-on-write
  snapshots instead of deep-copying the full RGBA buffer for every image op.
  Repeated draws of an unchanged image share one frozen snapshot; later
  `set`/`set_pixel`, `resize`, or `filter_in_place` writes detach the mutable
  image before changing pixels. In three native benchmark runs, recording the
  same 1024×768 image 32 times dropped from a 35.73 ms median (33.85–41.61 ms)
  to 3.85 µs (3.48–4.15 µs), while `Image::copy` and `to_rgba` stayed
  comparable. `p5/graphics_test.mbt` covers source and shallow-copy mutation,
  resize/filter, nested replay, and recordings made after source mutation.
- `layout_text` now reuses measured whole-candidate widths for emitted lines and
  removes duplicate candidate measurement while preserving exact kerning,
  ligature, and letter-spacing semantics. In three consecutive native benchmark
  runs, 900 and 1800 near-full-width words dropped from 5.21 ms to 2.84 ms and
  20.30 ms to 11.05 ms (45% and 46%), while char-wrapped cases stayed
  comparable and the near-full-width series remains superlinear.
  `p5/text_layout_test.mbt` adds kerning-sensitive and call-count regressions,
  the Canvas2D host joins text-handle arrays once instead of concatenating on
  every code point, and browser smoke applies a 1,200-word, 13,199 B long-text
  fixture and records its end-to-end latency in the report.
- Browser smoke now waits for Chromium to resolve the poster's WebP `currentSrc`
  before asserting source selection, avoiding a race where `src` and `srcset`
  were set before `currentSrc` became available.
- The Yiren Autochess page publishes compact state at most 10 Hz on state
  version changes, exposes reduced motion to MoonBit, and freezes the
  presentation clock under reduced motion. Existing showcase URLs, ids,
  titles, and lifecycle behavior remain unchanged.
- Refreshed the showcase with a responsive six-column bento gallery, sticky
  desktop navigation, share-image metadata, and a wrapping mobile navigation
  that scrolls away instead of covering content. The desktop gallery no longer
  leaves a half-row gap after the third sketch card, and the layout avoids
  horizontal overflow across the tested desktop and mobile breakpoints.
- At 760 px and below, the P5 Playground poster stage now stretches to fill its
  card instead of collapsing to 2×1 px under the inherited centered flex
  alignment. Browser smoke gates every poster stage at desktop, 390 px, and
  320 px; measured P5 Playground posters are 286×160 at 320 px, 356×199 at
  390 px, and 726×407 at 760 px.
- Inline showcase demos now expose a visible `关闭演示` control. Activating it
  removes the iframe, restores the poster link, and returns keyboard focus;
  `npm run smoke` checks the label, target size, teardown, and focus
  restoration. Activating a second demo dismisses the previous iframe so only
  one high-frame-rate demo runs at a time.
- The shared Canvas2D host now accepts pointer actions only from the primary
  button and the active pointer. Right-clicks and secondary touch points no
  longer trigger game actions or release an in-progress pointer; browser smoke
  covers a right-click on the Yiren Autochess title action.
- Activating a showcase poster now shows a `正在载入演示…` status overlay and
  marks the stage `aria-busy` until the iframe loads. Closing a demo also
  clears the loading state; browser smoke observes the transient status,
  verifies its text and role, and checks that load/close clear it.
- If an inline demo iframe does not load within 12 seconds, the overlay becomes
  an assertive `演示载入超时` alert with a focusable `重试` control. Retrying
  re-requests the demo and restores the loading state; browser smoke holds the
  first request and advances a simulated clock to cover timeout, alert
  semantics, focus, and recovery.
- Mobile showcase controls now keep a 44 px minimum touch target for the header
  brand, primary navigation, hero secondary action, and frame fullscreen/open
  links while keeping the frame bars compact. The card `全屏运行` and `源码`
  links also keep a 44 px touch height, and browser smoke measures them at
  390 px. The playable section copy now correctly says six games and introduces
  Moon Runner separately.
- On coarse pointers and mobile widths, the live hero demo starts behind a
  scroll-safe `点按互动` guard so swiping over it scrolls the page instead of
  being captured by the demo canvas. Activating the guard enables the iframe
  and exposes a `结束互动` control that restores scroll-safe behavior; browser
  smoke covers guard, activation, focus, and restoration, and dispatches real
  CDP touch swipes that require page scroll before activation, intentional
  capture while the demo is active, and restored scrolling after it closes.
  The guarded iframe is `inert` until activation so keyboard users cannot focus
  the covered demo by accident. It also stays unloaded until activation, so a
  mobile visit does not fetch or animate the Generative Orbit wasm behind the
  guard. A CSS orbit placeholder keeps the frame visually complete, the
  activation control announces `正在载入互动演示…` until the iframe load
  event, and closing the demo removes the source again. Desktop still loads the
  live hero immediately, and a `<noscript>` link opens Generative Orbit when
  JavaScript is unavailable.
- The hero guard now follows viewport and pointer-capability changes instead of
  being decided only at load. Desktop loads keep the iframe directly
  interactive; resizing or rotating across the 760 px boundary adds or removes
  the guard, overlay controls, and `inert` state without duplicating controls.
  Browser smoke starts at desktop, resizes to 390 px, restores desktop, and
  returns to 390 px; the 2026-12-19 run measured 352 px scroll while guarded,
  0 px while intentionally interactive, 354 px after closing, and 354 px after
  the resize round trip.
- Interactive controls on the entry pages now meet the 24×24 minimum target
  size: the frame, video, image, typography, and audio sliders reserve 24 px of
  height, and the video loop checkbox is 24×24. Browser smoke checks every
  visible input, select, and button on all fourteen entries.
- Mobile game hints now use a 12 px minimum size, at least 1.5 line height, and
  normal wrapping instead of a 10 px no-wrap label. At 390 px the five compact
  hints fit on one line and the longer Yiren Autochess hint wraps to two lines
  without horizontal overflow. Browser smoke checks the font size, line height,
  element scroll width, and document width for all six game entries.
- At 360 px and below, the home navigation uses a 13 px label with tighter
  spacing and the hero copy uses compact padding and line spacing. At 320×667
  the five nav links now fit in two rows instead of three, keep their 44 px
  targets and full-width visibility, and expose 79 px of the guarded hero demo
  above the fold instead of none. Browser smoke gates the row count, target
  height, overflow, visible hero area, and guard state at that viewport.
- All fourteen entry pages now have an explicit 320×667 layout gate. Browser
  smoke requires no horizontal page overflow, a canvas of at least 280×160 with
  at least 160 px visible above the fold, visible inputs/selects/buttons at the
  24×24 floor, and the six game hints at a 12 px minimum with healthy line
  height and no clipped text.
- On short landscape screens between 480 and 960 px wide, the home switches the
  hero to a compact two-column layout with a single-row navigation, 44 px touch
  targets, and the guarded demo aligned to the top of its column. At 568×320
  and 844×390 the demo keeps 130 px and 198 px visible above the fold
  respectively, with no horizontal overflow. Browser smoke opens the home in a
  coarse-pointer landscape context and gates the layout, touch targets, visible
  demo area, guard, and `inert` iframe; the accessibility smoke adds a 568×320
  home scan.
- `npm run smoke:screenshots` now forces every deferred poster to load and
  decode and waits for the live hero demo before capturing the full-page
  showcase image. Showcase builds also copy JPEG, WebP, GIF, AVIF, and SVG
  poster assets in addition to PNG.
- `npm run a11y` now scans the showcase home page at desktop and mobile widths
  in addition to the fourteen entry pages.
- `npm run links` checks every local link and page anchor across the home page
  and fourteen entries, writes `artifacts/link-smoke.json`, and runs in the
  browser quality job.
- The shared Canvas2D host now caches uploaded images by content digest, with
  an eight-entry / 32 MiB LRU bound, and draws committed entries from dedicated
  offscreen canvases. An unchanged image now skips the full `to_rgba()` copy and
  the 28,800 chunk calls previously made for every 640×360 frame. Local Image
  Playground runs improved from roughly 35 FPS to roughly 40 FPS; the 32-byte
  image-upload ABI is unchanged.
- The shared Canvas2D host now uses `medium` image smoothing instead of `high`.
  High-quality resampling made the low-resolution image upscales miss every
  second vsync in software-rendered Chromium. The local gate moved Host Frame
  Player from 39.78 FPS / 33.4 ms p95 to 59.90 FPS / 16.7 ms p95 and Image
  Playground from 40.22 FPS / 33.4 ms p95 to 60.00 FPS / 16.7 ms p95.
- `npm run smoke` now asserts that a stable Image Playground frame keeps
  recording cache hits without additional uploads, and that active and idle
  image-cache buffers stay within their configured bounds after more than eight
  distinct digests force LRU eviction. It also records the canvas smoothing
  quality, enforces a 25 ms host-frame generation/upload budget, and exercises
  runtime frame-size changes.

## [0.1.4] - 2026-12-18

`0.1.4` was released from `main` on 2026-12-18. The annotated `v0.1.4` tag
points at the release commit, the
[GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
is public with the thirteen Toy zips and `SHA256SUMS`, and
[mooncakes](https://mooncakes.io/moui-mbt/mo_creative) lists `0.1.4` with a
successful build. The earlier `0.1.3` registry snapshot is documented separately
below.

### Added

**P3.4: Host audio features and Audio Reactive Visualizer**

- `examples/audio_reactive/sketch`: `AudioFeatures` and
  `AudioReactiveVisualizer`. Features are clamped to `0..=1`, FFT input is
  copied and normalized to exactly 32 bins, and the visualizer provides
  smoothing, bass-transient detection, pulse/energy history, intensity/palette
  controls, and p5 drawing.
- `examples/audio_reactive/toy_wasm`: staged runtime audio ABI
  (`runtime_audio_begin`, 32 ordered `runtime_audio_bin` calls,
  `runtime_audio_commit`), feature/state getters, intensity/palette setters,
  and `runtime_tick`.
- `examples/audio_reactive/toy_source`: browser Web Audio host that lazily
  starts an `AudioContext` after a user gesture, generates oscillators plus
  seeded noise, extracts RMS, peak, bass/mid/treble, spectral centroid, and 32
  log-spaced FFT bins, and sends normalized numbers across the ABI. It ships no
  audio files and uses a deterministic synthetic fallback before audio is
  enabled or when Web Audio is unavailable.
- The eleventh showcase entry under
  `_site/demos/audio-reactive-visualizer/`; the existing ten URLs remain
  unchanged. Packaging, manifest, browser smoke, performance, accessibility,
  screenshots, README gallery, and example documentation now cover all eleven
  entries.
- [`docs/audio.md`](docs/audio.md) documents the analyser mapping, 32-bin
  feature packet, normalization, synthetic fallback, accessibility behavior,
  and the no-MoonBit-decoder boundary.

**P3.5: Generic p5 image/graphics migration and P5 Playground**

- `p5`: `Sketch::create_image`, p5-style `Image::get`/`set`/`load_pixels`/
  `update_pixels`/`resize`, and `Image::tinted`, while keeping `Rgba`,
  `get_pixel`, and `set_pixel` compatible with existing examples.
- `p5`: `Sketch::tint`/`no_tint`/`get_tint`, with the composed tint forwarded
  to `Surface::draw_image`; an explicit `tint=` argument overrides the sticky
  tint.
- `p5`: `Sketch::create_graphics` and the `ImageSource` trait. Offscreen
  vector operations replay through `Sketch::image` with parent transform,
  scale, clip, blend, tint, and nested image opacity composition. No PNG/JPEG
  codec, `FilePorts`, or HTTP loader was added to the core.
- `examples/p5_playground`: the twelfth showcase entry and the migration of the
  four MoUI `p5_sketch` demos (Shapes, Flow, Bouncing Balls, Introduction) into
  one browser Toy with buttons/keys `1`–`4`, pointer/wheel/key input, and a
  self-generated visual system. It imports only `moui-mbt/mo_creative/p5`.
- `docs/p5.md`: p5 scope, minimal image/graphics example, host boundary,
  `moui_p5` mapping, explicitly un-migrated adapter/HTTP/codec/FilePorts
  surfaces, and the P5 Playground entry.
- Packaging, showcase manifest/smoke lists, CI/release package matrices,
  README/README.mbt galleries, API docs, and accessibility/release docs now
  cover all thirteen entries.

**P3.6: Reusable platformer motion kernel and Platformer Lab**

- `motion/`: a pure fixed-tick platformer motion kernel with configurable
  gravity, terminal fall speed, swept axis-by-axis tile collision, sub-pixel
  accumulators, coyote time, jump buffering, variable jump height, and optional
  camera clamping. The caller supplies only a `solid_at` predicate; level
  bounds, pickups, hazards, goals, respawning, rendering, and input mapping stay
  outside the kernel.
- `examples/platformer_lab`: the first consumer, with a 72×17 authored level,
  coins, fall respawn, a goal portal, a 120 Hz fixed step, keyboard/touch input,
  a coyote/buffer HUD, and p5 drawing. It ships game and sketch tests on native
  and wasm-gc plus an independent relative-path Toy.
- The thirteenth showcase entry under `_site/games/platformer-lab/`; the existing
  twelve URLs and Toy paths remain unchanged. Packaging, manifest, browser
  smoke, performance, accessibility, screenshots, README gallery, and CI now
  cover all thirteen entries.
- [`docs/moengine-motion.md`](docs/moengine-motion.md) records the authorized
  source commit and the generic-motion-only boundary. No MoEngine levels,
  assets, RPG rules, `.pak` cartridges, Python generators, or `vendor/MoUI`
  were copied.
- The root creative core still contains no `Game`, `Player`, level, score, or
  concrete platformer rules; `motion/` is a separate opt-in package.

### Changed

- Consolidated the browser host into `examples/browser_canvas/runtime.js` and
  `examples/browser_canvas/host.mbt` (renamed from the former Toy Canvas package).
  Every Toy now stages the same runtime, and the five game `toy.js` files only
  import it instead of copying a Canvas host and input logic.
- The showcase now keeps one live hero canvas and loads the remaining nine
  entries from generated posters on click or near-viewport intersection. The
  desktop first-load reference dropped from 9 iframes and 50 requests
  (947,939 B transferred) to 1 iframe and 8 requests (133,405 B); mobile
  transfer dropped from 850,762 B to 133,405 B. Browser smoke asserts one
  initial iframe, nine poster runners, modifier-click behavior, and mobile
  canvas visibility.
- Replaced the pre-release `toy_*` wasm exports with `runtime_tick`,
  `runtime_key`, `runtime_pointer_down/move/up`, `runtime_pointer_cancel`,
  `runtime_blur`, and `runtime_audio_*`. Raw keys and pointer coordinates cross
  the ABI; game key mapping, swipe thresholds, tap-vs-drag, pause/restart, and
  focus-loss clearing live in MoonBit `input.mbt` packages with native and
  wasm-gc tests. There are no `toy_*` ABI aliases.
- Moon Runner now imports `examples/browser_canvas` and uses the
  `moon_game_canvas` import module. Its duplicate
  `examples/moon_runner/toy_wasm/host.mbt` is deleted.
- The shared runtime stores and cancels its rAF id, uses one `AbortController`
  for pointer/key/resize listeners, clears MoonBit input on blur, cancels work
  on `pagehide`/hidden visibility, and keeps pause/resume and
  `prefers-reduced-motion` semantics. Browser smoke asserts that
  `runtime_tick` stops after `pagehide`.
- Performance hot paths now avoid redundant whole-buffer work: particle updates
  compact the pooled array in place instead of replacing it, image/export
  copies use block copies, and box blur fuses the four channel passes and
  reuses the destination buffer. Public APIs, pixel results, showcase URLs, and
  Toy manifests are unchanged.
- `FixedStep` now sanitizes non-finite configuration and frame deltas, clamps
  extreme finite frame time before integer conversion, and keeps its retained
  accumulator finite. `FrameClock` ignores non-finite host timestamps and
  inherits the same delta handling. NaN and negative deltas are ignored;
  `+Infinity` accumulates one clamped frame.
- `ParticleSystem` now preserves a finite-state invariant: NaN updates are
  ignored, `+Infinity` clears the pool, non-finite emit fields use finite
  defaults, and update compaction drops non-finite pooled records.
- The Canvas2D Toy host now reuses one `ImageData`/`DataView` pair, removes
  per-chunk JavaScript arrays for full chunks, and avoids per-chunk closures in
  the MoonBit chunk packer while retaining the existing 32-byte Toy ABI.
  `image-playground` measured a local three-run median of `30.00` FPS before
  and `36.55` FPS after (+21.8%); p95 was `50.0` ms before and `49.9` ms after.
  The full RGBA export copy per draw remains; see
  [`docs/performance.md`](docs/performance.md).
- The documentation now names `FrameClock::advance(now_ms)` accurately and the
  contributing test matrix includes Platformer Lab and P5 Playground.
- Added the opt-in `p5/text_layout_bench_test.mbt` native benchmark. It keeps
  the audit's word, character, and near-full-width cases reproducible and
  records the superlinear wrapping cost without changing layout semantics.
- The module and npm tooling versions are set to `0.1.4`, with release status,
  install guidance, API notes, and the release runbook aligned to the `0.1.3`
  registry snapshot ahead of the `0.1.4` release.
- The root creative core is unchanged: audio features remain an example-level
  host contract, and the new p5 image/graphics APIs stay in `p5/`, not in the
  game-independent root package.

### Fixed

- Wide showcase frame cards no longer stretch the 16:9 stage beyond its text
  column. The card centers the stage, constrains it to the container width, and
  stacks below 1100 px; browser smoke now rejects any frame-stage/copy overlap.
- Bilibili Toy review rejection `input_safety_sdk_missing`: Typography
  Playground now loads the official Toy SDK and gates player-edited text on
  `checkInputSafety` at submit time. `ok` is the only state that reaches the
  MoonBit text ABI; `rejected`, `unavailable`, `307044`, oversized text, and
  unknown responses keep the previous approved text. Typing no longer calls
  the SDK. Enforcement covers the real `bilibilitoy.com` iframe origin as well
  as `bilibili.com` and `b23.tv`. The packager and showcase validator
  allowlist only the official `s1.hdslb.com` Toy SDK URL and continue to reject
  every other external runtime dependency. See
  [`docs/bilibili-toy-input-safety.md`](docs/bilibili-toy-input-safety.md).

## [0.1.3] - 2026-12-12

`0.1.3` is a mooncakes-only snapshot published from the Audio Reactive
Visualizer branch. It has no `v0.1.3` Git tag or GitHub Release. The snapshot
contained eleven showcase entries, the host audio feature packet, and the
pre-unification `toy_*` Toy ABI. It did not contain `motion/`, Platformer Lab,
P5 Playground, `docs/p5.md`, the unified `runtime_*` browser host, or the
Typography Playground input-safety fix. `0.1.4` supersedes that snapshot; do
not use `0.1.3` as the API baseline for the current repository.

## [0.1.2] - 2026-12-12

`0.1.2` is the first public release. It is published as an annotated GitHub tag
and a GitHub Release from this commit; mooncakes publication is deferred by the
owner. The generic-core refactor was developed before the first public release
and was never separately tagged or published; `0.1.2` is the first public
version line.

### Added

**P3.3**

- Host-injectable text measurement in `p5`: `Surface::measure_width` and
  `Surface::text_metrics` return real advances and font-wide ascent, descent,
  and line gap. `FontSpec` carries letter spacing; `TextMetrics` carries
  `line_gap`; the deterministic `Recorder`/`NullSurface` fallback is documented
  as an approximation, not real font measurement.
- `Sketch::measure_text`, `text_width`, `text_metrics`, `text_height`,
  `text_line_gap`, and `Sketch::layout_text`, plus the pure `layout_text`
  function. Layout preserves explicit LF/CRLF lines, wraps words or characters
  under a maximum width, supports left/center/right alignment, line height,
  letter spacing, empty text, overlong words, whitespace, and max-height
  truncation.
- `examples/typography_playground`: Canvas2D `measureText` provides real browser
  metrics to MoonBit, which lays out wrapping, alignment, line height, and
  tracking while the browser draws with local font stacks. The page has
  editable text and typography controls, explicit empty-text/font-stack
  states, accessible keyboard controls, and browser PNG export; it is labeled
  `host font metrics, no MoonBit shaping`.
- A tenth showcase entry under `_site/demos/typography-playground/` without
  changing the existing nine URLs; manifest, packaging, screenshots, README
  gallery, dynamic smoke/performance/accessibility checks, and
  [`docs/typography.md`](docs/typography.md) now cover all ten entries.

**P3.2**

- Real RGBA filters on `p5.Image`: BT.601 grayscale, invert, normalized
  threshold, separable box blur with rounded radius and clamped edges, plus
  opaque, posterize, erode, and dilate. `Image::filter` and named wrappers
  return independent copies; `Image::filter_in_place` mutates; invalid
  parameters raise `ImageError::InvalidFilter` before any pixel changes.
- `examples/image_playground`: the browser fetches and decodes a committed PNG
  with `loadImageRgba` (`createImageBitmap`, `<img>` fallback, Canvas2D RGBA
  extraction, 64 MiB bound), uploads RGBA8 through the chunk ABI, and MoonBit
  applies the selected filter and draws the result. The page provides filter
  selection, strength, reset, reduced-motion behavior, and accessible PNG
  export controls.
- A reusable browser `loadImageRgba(url)` helper in
  `examples/creative_canvas/image-loader.js`; it is host code, not a MoonBit
  decoder.
- Native/wasm-gc filter tests with known 2×2/3×3 results, parameter boundaries,
  alpha handling, blur edges, copy semantics, and atomic failure, plus a native
  image-playground synthetic host-frame test that asserts filtered
  `draw_image` pixels.
- A self-generated 640×360 indexed PNG asset (21,845 bytes), a reproducible
  Playwright/Node generator, and provenance/license notes. CI uses the committed
  asset and never downloads external images.
- A ninth showcase entry under `_site/demos/image-playground/`; the existing
  eight URLs and Toy paths are unchanged. Manifest, packaging, screenshots,
  README gallery, dynamic smoke/perf/a11y coverage, and [`docs/image.md`](docs/image.md)
  now cover all nine entries.

**P3.1**

- `examples/video_player`: a real browser-video demo where a hidden,
  `muted`/`playsinline`/`loop` `<video>` element decodes a local VP9 WebM with
  `requestVideoFrameCallback` (rAF fallback), samples RGBA frames, and sends
  them through the existing chunk ABI into `p5.Image` /
  `Surface.draw_image`. There is no MoonBit decoder or media file access.
- Play/pause, seek, loop, autoplay-blocked, reduced-motion, codec/load error,
  PNG snapshot, and WebM recording behavior with accessible controls and
  keyboard paths.
- A self-generated 3.2 second, 480×270 VP9 WebM asset (36,176 bytes, no audio)
  plus `scripts/generate-video-asset.mjs` and provenance/license/reproduction
  notes. CI uses the committed asset and does not require FFmpeg.
- An eighth showcase entry under `_site/demos/video-player/`; the existing
  seven URLs and Toy packaging paths are unchanged. Manifest, package
  validation, the shared Range-capable static server, and the gallery now cover
  all eight entries.
- Dynamic browser smoke, performance, and accessibility coverage for all eight
  entries, including video `readyState`, playback progress, seek, loop,
  export controls, hidden-source semantics, focus, and reduced motion.
- `docs/video.md` now documents both host paths (procedural frames and browser
  `<video>` decode), codec/autoplay/static-hosting boundaries, the frame ABI,
  and the remaining no-decoder/no-audio limitations.

**P2.1**

- Real RGBA8 pixel support for `p5.Image`: `Image::from_rgba`, `to_rgba`,
  `get_pixel`, `set_pixel`, `Rgba`, validated sizes/lengths, deep-copy
  independence, and explicit `ImageError` variants.
- `Sketch::image` and `Surface::draw_image` now carry actual image pixels,
  scaling, opacity, and tint parameters instead of a placeholder handle.
- `examples/frame_player`: a non-game host-frame player with browser-generated
  RGBA upload, play/pause, speed, pattern, and frame-size controls, plus
  deterministic native/wasm-gc tests.
- Reusable browser export helpers for PNG snapshots and WebM recording, with
  capability detection and explicit unsupported-browser reasons.
- A seventh showcase entry under `_site/demos/frame-player/`; the existing four
  game URLs and two sketch URLs are unchanged. The manifest now includes a
  `demos` array, and browser smoke reads all seven entries dynamically.
- `docs/video.md`, frame-player documentation, screenshots, and updated
  README/README.mbt capabilities and limitations.

**P2.2**

- Added Playwright performance smoke coverage for all showcase entries with
  frame-interval statistics, sustained frame-player and particle runs, request
  and page-error checks, forced-GC heap sampling where Chromium exposes it, and
  `artifacts/perf-smoke.json`; CI floors are documented in
  [`docs/performance.md`](docs/performance.md).
- Added deterministic native/wasm-gc soak coverage for 100k particle updates,
  2,000 image churn cycles including the 64 MiB boundary, and 100k recorder
  commands.
- Added an accessibility gate with pinned `@axe-core/playwright`, zero
  serious/critical violations, landmarks, one page heading, skip links, canvas
  names/descriptions, keyboard metadata, focus-visible/tab order, and
  reduced-motion behavior; methodology and limits are in
  [`docs/accessibility.md`](docs/accessibility.md).

**P0.1**

- Two non-game creative sketches, Generative Orbit and Particle Type, with
  independent Toy hosts, packaging scripts, and native/wasm-gc tests.
- 40 unit tests for the in-repository p5-style drawing layer.
- Playwright Chromium smoke coverage for the showcase index and all six
  showcase entries.
- Cross-platform CI for Ubuntu, macOS, and Windows, including native/wasm-gc
  tests, Toy packaging, showcase construction, and browser smoke.
- README screenshots and a six-entry showcase for the two creative sketches
  and four playable examples.

**P0.2**

- A generic creative core at the module root: geometry, math helpers, camera,
  fixed-step timing, deterministic RNG, particles, and portable input events.
- Layered Moon Runner packages under `examples/moon_runner/`: game rules in
  `game/`, p5 paint in `sketch/`, and the wasm Toy composition root in
  `toy_wasm/`.
- `docs/migration-0.1.2.md` with the old-to-new symbol map and migration
  examples.

**P1**

- Added release and community surface: changelog, contributing guide, code of
  conduct, issue and pull-request templates, API/install/compatibility/release/
  roadmap docs, CI and Pages badges, and a manual draft-only release workflow.

### Changed

- The root package no longer contains Moon Runner game rules. It is now a
  game-independent creative core.
- `sketch/` now exposes only the host-facing fixed-step `FrameClock`; Moon
  Runner's `Runner` and `paint` moved to the Moon Runner example packages.
- `ParticleKind::Crystal` is now the reusable `ParticleKind::Glow`.
- Root input mapping now uses `InputEvent`, `key_event`, `pointer_event`, and
  `normalize_key`; semantic runner actions live in the Moon Runner example.
- The module and npm tooling versions were set to `0.1.2` for the first
  public release.

### Removed

- `Game`, `Player`, `LevelGenerator`, `ScoreState`, `GameConfig`, `GamePhase`,
  `Obstacle`, `Crystal`, `Chunk`, and `ObstacleKind` from the root public API.
- `InputCode` and `InputAction` from the root public API.

### Breaking changes

- `0.1.2` is the first public release and includes the generic-core refactor
  developed before that release. Code written against the pre-release root
  game-engine API must move to
  `examples/moon_runner/game` and `examples/moon_runner/sketch`, as documented
  in [`docs/migration-0.1.2.md`](docs/migration-0.1.2.md).
- `0.1.2` does not provide compatibility aliases for the old root symbols.
  The old names fail at compile time instead of silently changing behavior.
- See [`docs/compatibility.md`](docs/compatibility.md) for the 0.x versioning
  and deprecation policy.
