# Roadmap

This is a planning snapshot, not a promise of a schedule. Priorities and scope
can change after owner review, user feedback, platform constraints, or new
MoonBit capabilities. No dates are promised.

## Completed

### P0.1: Creative product surface

- Two non-game creative sketches: Generative Orbit and Particle Type.
- p5 unit tests, including color, paths, transforms, lifecycle, and recorder
  behavior.
- Playwright browser smoke coverage for the showcase and all seven entries.
- Cross-platform CI on Ubuntu, macOS, and Windows.
- README screenshots, showcase entries, Toy packaging, and browser evidence.

### P0.2: Generic creative core

- Removed Moon Runner-specific rules from the root package.
- Introduced the generic creative core: geometry, math, camera, fixed step, RNG,
  particles, and portable input events.
- Split Moon Runner into `examples/moon_runner/game/` and
  `examples/moon_runner/sketch/`.
- Reduced `sketch/` to the host-facing fixed-step `FrameClock`.
- Set the module version to `0.1.2` for the first public release and added the
  migration guide.

### P2.1: Host frames, real image pixels, and export

- Replaced the placeholder `Image` handle with a CPU-backed RGBA8 pixel
  container: validated construction, pixel reads/writes, independent copies,
  and real `Surface.draw_image` content.
- Added `examples/frame_player`, where the browser host generates every frame
  and MoonBit draws it through `p5.Image`; there is no built-in decoder.
- Added reusable browser PNG snapshot and WebM recording helpers, with explicit
  capability detection and unsupported-browser messaging.
- Added the seventh showcase entry, manifest category, native/wasm-gc tests,
  browser smoke coverage, screenshots, and [`video.md`](video.md).

### P2.2: Performance and accessibility quality gates

- Added the Playwright performance smoke for all seven entries, with frame
  interval statistics and 600-frame sustained runs for Particle Type and Host
  Frame Player.
- Added forced-GC heap sampling where Chromium exposes it, plus explicit
  unavailable-memory reporting instead of fabricated measurements.
- Added deterministic particle, image-boundary, and recorder soak coverage in
  the root package and `p5/`, run under native and wasm-gc.
- Added `scripts/memory-smoke.mjs` (`npm run memory`) to gate isolated native
  soak peak RSS through `/usr/bin/time` OS accounting (16 MiB for bounded
  soaks, 80 MiB for the 64 MiB image boundary) and to audit all thirteen built
  wasm-gc modules' memory declarations, imports, and exports. The 2026-12-20
  local run measured 2.50/2.75/66.75/3.75 MiB peak RSS and found 13 unexported
  one-page unbounded internal memories with zero memory imports or exports.
  `scripts/perf-smoke.mjs` recorded linear-memory growth as unavailable at that
  time while documenting that the V8 heap gate includes wasm-gc GC objects;
  P2.19 makes the internal linear memory observable through a standard wasm
  memory export.
- Added landmarks, one page heading, skip links, canvas names and descriptions,
  keyboard paths, visible focus styles, and reduced-motion handling across the
  seven showcase pages.
- Added the axe serious/critical gate and structural accessibility assertions,
  with `artifacts/a11y-smoke.json` uploaded by CI.
- Skip links on the showcase home and all thirteen entries now move focus to
  `main#main-content` instead of only scrolling, and the shared runtime leaves
  Enter/Space/arrow keys to native controls when focus is on a link, button,
  input, or select.
- The performance smoke now records the mobile showcase home's initial decoded
  payload, fails above 240 KiB, if a deferred poster image is requested, or if
  the guarded hero fetches its iframe before activation. It also scrolls the
  home and requires nine WebP posters, no PNG poster requests, and at most
  160 KiB of decoded poster payload, with one responsive candidate requested
  per poster. The 2026-12-19 mobile shell baseline is 88,279 B across 3
  requests; all nine posters decoded 102,750 B of 640w WebP at 390×844 DPR1
  instead of 255,984 B of full-size WebP or 1,597,945 B of PNG after scrolling.
  Browser smoke verifies 1280×720 DPR1 desktop candidate mixing (128,128 B) and
  mobile DPR2/DPR3 selection of 960w and 1280w; link smoke parses all 27 poster
  WebP headers against their width descriptors.
- The GitHub README gallery uses the WebP-first `<picture>` pattern for all
  fourteen screenshots, with PNG fallbacks and `npm run images:webp` for
  regeneration. The Mooncakes README stays on plain PNG Markdown because
  Mooncakes rejects raw HTML. The fourteen WebP files total 847,504 B, 86%
  smaller than the 5,886,771 B PNG originals; the full-page showcase screenshot
  drops from 2,798,033 B to 441,416 B. PNG fallbacks remain committed. Link smoke
  validates each GitHub picture's WebP source, PNG fallback, alt text, and
  files, plus Mooncakes Markdown image coverage.
- Documented the methodology and limits in [`performance.md`](performance.md)
  and [`accessibility.md`](accessibility.md).

### P3.1: Browser `<video>` decode and export

- Added `examples/video_player`: a hidden, muted, inline, looping `<video>`
  element decodes a committed VP9 WebM while MoonBit receives only RGBA frames
  through the existing `p5.Image` + `Surface.draw_image` path.
- Added play/pause, seek, loop, autoplay-blocked, reduced-motion, codec/load
  failure, PNG snapshot, and WebM recording behavior, with no MoonBit decoder or
  file access.
- Added a self-generated 480×270 VP9 WebM asset, a reproducible FFmpeg generator,
  and explicit provenance/codec/hosting documentation in
  [`video.md`](video.md).
- Added the eighth showcase entry under `_site/demos/video-player/` without
  changing the existing seven URLs; manifest, Toy packaging, screenshots, and
  README gallery now cover all eight entries.
- Browser smoke, performance, and accessibility checks read the dynamic manifest,
  assert the eight-entry URL contract, and cover the video source, playback,
  seek, loop, controls, focus, export, and reduced-motion behavior.

### P3.2: Host image loading and `p5.Image` filters

- Added `examples/image_playground` and a reusable browser `loadImageRgba(url)`
  helper that fetches a PNG/JPEG, decodes it with `createImageBitmap` or an
  `<img>` fallback, extracts straight RGBA8 through Canvas2D, validates a
  64 MiB bound, and uploads it through the existing chunk ABI.
- Implemented real CPU filters on `p5.Image`: BT.601 grayscale, invert,
  normalized threshold, separable box blur with clamped edges, plus opaque,
  posterize, erode, and dilate. `filter`/named wrappers return copies;
  `filter_in_place` mutates; invalid parameters raise
  `ImageError::InvalidFilter` before mutation.
- Added native/wasm-gc filter tests with known 2×2/3×3 pixel results, parameter
  boundaries, alpha preservation/blur, edge handling, copy semantics, and
  atomic failure. The image playground also has a native synthetic host-frame
  test that asserts real filtered `draw_image` pixels.
- Added filter selection, strength, reset, reduced-motion behavior, and browser
  PNG export, with keyboard-reachable accessible controls.
- Added a self-generated 640×360 indexed PNG asset (21,845 bytes), a
  reproducible Playwright/Node generator, and provenance/license notes. CI uses
  the committed asset and never downloads external images.
- Added the ninth showcase entry under `_site/demos/image-playground/` without
  changing the existing eight URLs; manifest, Toy packaging, screenshots,
  README gallery, smoke, performance, and accessibility coverage now include
  all nine entries. [`image.md`](image.md) documents the host contract.

### P3.3: Host text metrics and typography playground

- Added host-injectable text measurement to `p5.Surface`: `measure_width` and
  `text_metrics`, with `FontSpec`/`TextMetrics` carrying font size, weight,
  leading, letter spacing, ascent, descent, and line gap.
- Added `Sketch::measure_text`, `text_width`, `text_metrics`, `text_height`,
  `text_line_gap`, and `Sketch::layout_text`. The shared pure layout function
  preserves explicit LF/CRLF lines, wraps by word or character under a maximum
  width, supports left/center/right alignment, line height, letter spacing,
  empty text, overlong words, whitespace, and max-height truncation.
- Added deterministic native/headless fallback metrics and advances for
  `Recorder`/`NullSurface`; the fallback is explicitly documented as not being
  real font measurement.
- Added `examples/typography_playground`: Canvas2D `measureText` delivers real
  browser metrics to MoonBit, which lays out the text while the browser draws
  it with local system font stacks. The page has text, font size, alignment,
  letter spacing, line height, wrap width, family, and weight controls plus PNG
  snapshot export, with empty-text and font-stack statuses.
- Added the tenth showcase entry under `_site/demos/typography-playground/`
  without changing the existing nine URLs; manifest, Toy packaging, screenshot,
  README gallery, smoke, performance, and accessibility coverage now include
  all ten entries. [`typography.md`](typography.md) documents the host ABI,
  fallback, browser/font differences, and the no-complex-shaping limitation.
- Exact whole-candidate width reuse now removes duplicate text measurements
  without approximating glyph advances; near-full-width word wrapping measured
  45–46% lower in the native benchmark while kerning and letter-spacing
  semantics remain exact. The browser host joins text-handle arrays once, and
  browser smoke applies a 1,200-word long-text fixture while recording its
  end-to-end latency.

### P3.4: Host audio features and Audio Reactive Visualizer

- Added `examples/audio_reactive`: the browser generates an oscillator and
  seeded-noise graph, analyses it with Web Audio `AnalyserNode`, and sends RMS,
  peak, bass/mid/treble, spectral centroid, and 32 log-spaced FFT bins through
  a staged Toy ABI. MoonBit receives only normalized numbers.
- Added `AudioFeatures` and `AudioReactiveVisualizer`: feature clamping,
  copied/normalized 32-bin input, smoothing, bass-transient detection,
  pulse/energy history, intensity/palette controls, and p5 drawing.
- Added a deterministic synthetic fallback for the period before the user
  enables sound or when Web Audio is unavailable, so the visualizer remains
  testable without autoplay permission or loading an audio fixture.
- Added a self-generated deterministic 2.0 second PCM16 WAV fixture at
  `examples/audio_reactive/assets/sample.wav` (176,444 B, generated by
  `scripts/generate-audio-asset.mjs`). The browser host fetches it, decodes it
  with `decodeAudioData`, and loops an `AudioBufferSourceNode` through the
  existing `AnalyserNode`; `#audio-source` switches between the procedural
  oscillator/noise graph and the WAV loop. Browser smoke covers lazy fixture
  selection, decode/loop diagnostics and normalized features, cached restart,
  source switching, mute/fallback, and re-enable; native tests add a
  fixture-like loop spectrum case. Packaging stages `assets/sample.wav`, and
  [`audio.md`](audio.md) documents the fixture boundary, provenance, license,
  and no-MoonBit-decoder rule without changing MoonBit APIs.
- Added the eleventh showcase entry under
  `_site/demos/audio-reactive-visualizer/` without changing the existing ten
  URLs; packaging, manifest, browser smoke, performance, accessibility, and
  README gallery now cover all eleven entries.
- [`audio.md`](audio.md) documents the analyser mapping, feature packet,
  fallback, accessibility behavior, and the no-MoonBit-decoder boundary.

### P3.5: Generic p5 migration and P5 Playground

- Moved host-independent p5 capabilities into `p5/`: p5 pixel accessors,
  `create_image`, sticky tint, `create_graphics` vector recording/replay, and
  generic `ImageSource` drawing. PNG/JPEG codecs, `FilePorts`, HTTP image
  loading, and the MoUI surface adapter remain out of scope.
- Added `examples/p5_playground` as the twelfth showcase entry, combining the
  MoUI Shapes, Flow, Bouncing Balls, and Introduction sketches behind one Toy
  with keyboard/button switching and the existing `examples/browser_canvas` host.
- Added [`p5.md`](p5.md), gallery/showcase packaging entries, native and
  wasm-gc tests, and browser accessibility coverage without changing the
  existing eleven URLs.

### P3.6: Reusable platformer motion kernel and Platformer Lab

- Added `motion/`, a pure fixed-tick platformer motion kernel with gravity,
  terminal fall speed, swept axis-by-axis tile movement, sub-pixel
  accumulators, coyote time, jump buffering, variable jump height, and optional
  camera clamping. The caller supplies only `solid_at(tile_x, tile_y)`; level
  bounds, coins, hazards, goals, respawning, rendering, and input mapping stay
  in examples.
- Added `examples/platformer_lab`, the first consumer: a 72×17 level, coins,
  fall respawn, a goal portal, a 120 Hz fixed step, keyboard/touch input, a
  coyote/buffer HUD, and p5 drawing. Game and sketch tests run on native and
  wasm-gc, and the example packages as an independent Toy.
- Added the thirteenth showcase entry under `_site/games/platformer-lab/` without
  changing the existing twelve URLs; manifest, packaging, browser smoke,
  performance, accessibility, screenshots, README gallery, and CI now include
  all thirteen entries.
- [`moengine-motion.md`](moengine-motion.md) records the authorized source
  commit and the generic-motion-only boundary. No MoEngine assets, levels, RPG
  rules, `.pak` cartridges, Python generators, or `vendor/MoUI` were copied.

### P3.7: Host asset contract, budgets, and failure handling

- Added `examples/creative_canvas/asset-loader.js` with shared browser
  `fetchAssetBytes` and `loadAudioBuffer` helpers, `ASSET_BUDGETS`,
  `ASSET_ERROR_CODES`, and `AssetLoadError`. URL and limit validation happens
  before fetch; numeric `Content-Length` is checked before reading; readable
  response streams are capped and cancelled on overflow; empty bodies and
  invalid decoded `AudioBuffer`s are rejected; errors carry stable codes and
  size/status metadata.
- Added `scripts/asset-contract.mjs` with image 8 MiB, audio 2 MiB, video
  8 MiB, and generic 8 MiB budgets mapped by media extension. Packaging
  validates assets against these budgets and records per-asset `path`, `bytes`,
  `sha256`, `kind`, `mediaType`, and `maxBytes` plus `limits.assetBudgets` and
  `verified.assetBudgets`; showcase build validates staged assets, records
  `assets` in build evidence, and fails if the Node and browser budgets diverge.
- `loadImageRgba` fetches through the shared helper, adds `maxImageBytes`
  (8 MiB default) and `signal`, preserves the response `Content-Type`, keeps
  the `loadImageRgba:` prefix and 64 MiB RGBA bound, and attaches stable error
  codes and causes. Audio fixture loading uses `loadAudioBuffer` with the
  shared 2 MiB budget and publishes `fixtureErrorCode`.
- Browser smoke probes the loader's budgets, URL/limit prechecks, HTTP,
  network, and abort failures, streaming cancellation, exact-limit acceptance,
  empty responses, audio decode failures, and image compressed limits. It also
  routes HTTP 404 and invalid WAV fixture responses to verify error UI,
  diagnostics, synthetic fallback, and recovery.
- Image Playground and Audio Reactive Visualizer Toys stage `asset-loader.js`;
  showcase build validates per-asset budgets and package report metadata.
  [`assets.md`](assets.md) records the helper contract, error codes, packaging
  metadata, and limitations. No MoonBit decoder or asset loader, `.mbti`,
  showcase URL, state key, or Toy ABI changed.

### P4.1: Yiren Autochess moved to a private repository

- The fan-made 《异人棋局·一人之下》 autochess moved out of the public showcase
  into the separate private repository `wzzc-dev/yiren-autochess`, which
  vendors MoCreative as a `moon.work` submodule and proposes reusable upstream
  changes as PRs.
- The public showcase and `_site/` restored the thirteen 0.1.4 URLs, ids,
  titles, state keys, and default behavior.
- Additive browser-host capabilities used during the game experiment
  (`new_sized`, `publish_state`, `announce`, `prefers_reduced_motion`, runtime
  size/state attributes) remain in this repository for opt-in pages.
- Packaging, showcase manifest, browser smoke, performance/accessibility/link
  harnesses, CI, README/README.mbt, API docs, compatibility/changelog, and
  screenshots cover the thirteen public entries; the game's rules, paint,
  content, balance, and roadmap live in the private repository.

### P2.3: Unified browser runtime and MoonBit input

- Renamed the former Toy Canvas example to `examples/browser_canvas/`, renamed
  the MoonBit surface to `BrowserCanvasSurface`, and moved the shared browser
  runtime to `examples/browser_canvas/runtime.js`.
- Deleted Moon Runner's duplicate 645-line Canvas2D host and switched it to
  `examples/browser_canvas` with the `moon_game_canvas` import module.
- Replaced the pre-release `toy_*` exports with the raw input ABI
  `runtime_tick`, `runtime_key`, `runtime_pointer_down/move/up`,
  `runtime_pointer_cancel`, and `runtime_blur`. Star Merge, Meteor Break, Moon
  Snake, Platformer Lab, and Moon Runner map keys and gestures in MoonBit
  `input.mbt` packages instead of game JavaScript.
- The shared runtime owns wasm loading, Canvas2D imports, the rAF driver, Web
  Audio/image/video boundaries, raw event forwarding, lifecycle cleanup, and
  export hooks. The five game `toy.js` files are one-line runtime imports; all
  thirteen Toys stage the same `runtime.js`.
- Lifecycle work stores/cancels the rAF id, uses one `AbortController` for
  pointer/key/resize listeners, calls `runtime_blur` on focus loss and
  `pagehide`, and keeps pause/resume plus `prefers-reduced-motion` behavior.
  Browser smoke asserts that `runtime_tick` stops after `pagehide`.
- Rebuilt and verified all thirteen Toys without changing their showcase URLs,
  entry names, `_site/games/*`, or `_site/demos/*`.

### P2.4: Showcase first-load and card layout

- Replaced the nine eager demo iframes with one live hero canvas and nine
  generated poster runners that load on click or near-viewport intersection.
- Reduced the desktop first-load reference from 9 iframes and 50 requests
  (947,939 B) to 1 iframe and 8 requests (133,405 B); mobile transfer dropped
  from 850,762 B to 133,405 B.
- Fixed wide frame-card stages overlapping their copy column by centering and
  width-constraining the stage and stacking the card below 1100 px.
- Added browser-smoke assertions for the one-iframe initial state, five
  primary nav links, nine poster runners, modifier-click behavior, mobile
  visibility, and zero stage/copy overlap.

### P2.5: Responsive showcase gallery and screenshot integrity

- Reworked the showcase into a six-column bento gallery: three sketches share
  the first desktop row, host demos pair into two-column rows, and the last
  audio demo keeps a wide stage with a side column.
- Added responsive gallery checks at 1440, 1280, 1100, 1000, 960, 760, and
  390 px for horizontal overflow, half-row gaps, stage/copy overlap, and nav
  visibility. The wrapped mobile header scrolls away instead of covering
  anchor targets.
- Added Open Graph/Twitter share metadata and a screenshot pass that loads and
  decodes all nine deferred posters, waits for the live hero, and captures the
  full-page showcase.
- Added a dismiss control to each activated inline demo; closing it removes the
  iframe, restores the poster link, and returns keyboard focus instead of
  requiring a page reload. Activating another demo dismisses the previous one,
  so only one iframe runs at a time.
- Extended the accessibility gate to the showcase home at desktop and mobile
  widths, including poster names, hero title, and axe serious/critical checks.

### P2.6: Image upload cache and full-rate frame playback

- Added `p5.Image::content_digest()`, a lazy 64-bit RGBA fingerprint whose low
  32 bits match the existing frame/video/image-playground FNV-1a digests. Writes,
  resize, and in-place filters invalidate it, and `copy` preserves it.
- The shared Canvas2D host caches up to eight uploaded images or 32 MiB by
  digest, with LRU eviction and dedicated committed canvases. Unchanged images
  no longer repeat `to_rgba()` or 28,800 chunk calls per 640×360 frame.
- Local Image Playground runs improved from roughly 35 FPS to roughly 40 FPS.
  A follow-up audit found the remaining 33.4 ms p95 came from Canvas2D
  `imageSmoothingQuality = "high"` resampling, not frame generation or upload:
  generation averaged about 3.5 ms and the 32-byte upload about 0.3 ms per
  240×135 frame. Switching the shared host to `medium` moved Host Frame Player
  to 59.90 FPS / 16.7 ms p95 and Image Playground to 60.00 FPS / 16.7 ms p95
  locally. A temporary 128-byte chunk experiment produced no meaningful gain
  and was removed; the 32-byte ABI is unchanged.

### P2.7: Showcase interaction and link hardening

- Inline demos expose a dismiss control so only one high-frame-rate iframe runs
  at a time, show a polite loading status with `aria-busy`, and turn a 12-second
  load timeout into an alert with a focusable retry action that re-requests the
  demo and restores focus.
- Mobile controls keep 44 px touch targets across the header, navigation, hero,
  frame bars, and card links. Entry-page inputs, selects, and buttons meet the
  24×24 floor; browser smoke measures both sets at 390 px and on every entry.
- The five game control hints use a 12 px minimum, a 1.5 line-height floor, and
  normal wrapping at 390 px. Star Merge, Meteor Break, and Moon Snake fit on
  one line; Moon Runner and Platformer Lab wrap to two beside or above the
  motion toggle without horizontal overflow; browser smoke gates font size,
  line height, element scroll width, and document width.
- At 360 px and below, the home navigation compacts to a 13 px label and the
  hero copy tightens its padding and line spacing. At 320×667 all five nav links
  fit in two rows, retain 44 px targets, avoid horizontal overflow, and leave
  79 px of the guarded hero above the fold. Browser smoke gates those states.
- All thirteen entries have a 320×667 layout gate. Browser smoke requires no
  horizontal overflow, a canvas of at least 280×160 with 160 px visible, the
  24×24 control floor, and readable game hints through the existing 12 px and
  1.4 line-height checks.
- On short landscape screens between 480 and 960 px wide, the home uses a
  compact two-column hero with a single-row nav and 44 px touch targets. At
  568×320 and 844×390 the guarded demo stays side by side with the copy and
  keeps 130 px / 198 px visible above the fold; browser smoke uses a
  coarse-pointer context and gates both sizes, and the accessibility smoke
  scans the home at 568×320.
- The live hero starts behind a scroll-safe activation guard on coarse pointers
  and mobile widths, so swipes scroll the page instead of being captured by the
  demo canvas. Tapping enables interaction and exposes a close control that
  restores the guard. The guarded iframe is also `inert` until activation, so
  keyboard focus cannot land on content hidden under the
  overlay. It also leaves the iframe `src` unset until activation, shows a
  lightweight CSS orbit placeholder, announces loading while the real frame
  arrives, and removes the source again on close so the wasm animation stops.
  Desktop still loads the live hero eagerly. The guard follows 760 px viewport
  changes and pointer capability, removes its overlay and inert state on
  desktop, and re-arms without duplicate controls when the page returns to
  mobile. Browser smoke dispatches real CDP touch swipes at 390 px: swiping over
  the guarded hero must scroll more than 200 px, an activated demo must keep
  intentional touch capture, and closing the demo must restore page scrolling.
  It also performs a 390 → 1280 → 390 px resize round trip, requiring
  357 / 0 / 352 px before, during, and after interaction and 335 px after the
  guard returns on resize.
- `npm run links` checks every local URL and page anchor across the home page
  and thirteen entries and runs in the browser quality CI job. The same job
  still runs browser, performance, and accessibility smoke and uploads all four
  reports.

### P2.8: Entry-page chrome, readable controls, and layout gates

- All thirteen entry pages now show a visible `page-header` with the favicon
  mark, `Mo Creative`, the `可玩示例`/`创意示例` category line, and the `h1`,
  plus a visible `page-footer` outside short landscape. Header, footer, and
  stage share the width constraint; at 1280×720 header height moved from 0 to
  48 px, the `h1` moved from a 1×1 sr-only box to 25 px desktop / 18 px mobile
  / 17 px landscape text, and header/stage/footer widths align at 995.5 px
  (games) and 1260 px (demos), narrowing together at 1280×560.
- The six host-control panels sit in right-side cards at 861 px and wider
  and stack below the canvas at 860 px and narrower with zero overlap; desktop
  canvases normalize to 900×505 px. Typography Playground's desktop scroll
  height drops 895 → 720 px; worst game canvas tops improve from 453 to
  300–309 px at 390×844 and 336–349 to 230–248 px at 320×667; Audio Reactive
  Visualizer grows 255×143 → 371×208 px with 208 px visible at 568×320. The
  stacked mobile typography card scrolls vertically at 1,045 px (390×844) and
  1,089 px (320×667) with no horizontal overflow.
- Visible controls, host labels, status lines, hints, buttons, selects, inputs,
  textareas, and footers use a 12 px minimum (sketch hints 11 → 12 px), host
  labels use 12–13 px, and the 24×24 target floor holds at 1280×720, 1280×560,
  390×844, 320×667, and 568×320. Browser smoke adds `entryChrome` gates for
  visible header/brand/title/footer geometry, aligned chrome/stage widths,
  panel placement and overlap, label fonts, and the sketch hint readability
  checks; accessibility smoke records the same chrome metrics in
  `structure.chrome` and enforces the visible-landmark/readability thresholds.
- Refreshed the fourteen screenshots and eighteen poster WebP variants after the
  chrome/layout changes. Current totals: 128,832 B for nine 640w posters,
  226,504 B for 960w, 329,284 B for 1280w, 847,504 B for all fourteen README
  WebPs (86% smaller than 5,886,771 B PNG), `showcase.webp` 441,416 B (down
  from 2,798,033 B PNG), and the cleanup `_site` totals 5,223,514 B across 129
  files with a 90,577 B mobile home shell across 3 requests and a 44,134 B
  showcase index. All thirteen Toys repackaged byte-identically across two
  runs; browser, accessibility (axe serious/critical=0), performance (60 fps),
  link smoke (14 pages, 27 poster candidates), `moon fmt --check`, and
  `moon check` pass. No MoonBit package symbol, `.mbti`, showcase URL, state
  key, or Toy ABI changed.

### P2.9: 12 px entry subtitles and 24 px home links

- Raised the `可玩示例`/`创意示例` category subtitle from 11 px to 12 px across
  all thirteen entry CSS sources (the twelve per-entry stylesheets plus the
  shared `creative_canvas/style.css` used by Generative Orbit and Particle
  Type), and tightened browser smoke and accessibility smoke to reject
  subtitles below 12 px. Entry headers remain 48 px at desktop and measure
  42.7–61.2 px across mobile, compact, and landscape in the 2026-12-21 run.
- Gave the home frame `全屏试玩` and `在独立标签页打开` links an inline-flex
  24 px minimum height while keeping the 44 px mobile floor. Browser smoke adds
  `inspectHomeReadability`: every visible enabled link, button, input, select,
  textarea, or tabbable element must measure at least 24×24, and every visible
  text node outside `aria-hidden` decorations and `.sr-only` must render at
  12 px or larger, across 1280×720, the 1440–390 responsive widths, 390×844,
  320×667, 568×320, and 844×390. The 2026-12-21 run measured 50 visible home
  targets at 1280×720 with zero undersized targets or small text.
- Refreshed the fourteen screenshots and eighteen poster WebP variants after the
  subtitle and link changes. Current totals: 128,832 B for nine 640w posters,
  226,504 B for 960w, 329,284 B for 1280w, 2,473,745 B for the nine poster
  PNGs, 847,504 B for all fourteen README WebPs (86% smaller than 5,886,771 B
  PNG), `showcase.webp` 441,416 B (down from 2,798,033 B PNG), and the cleanup
  `_site` at 129 files / 5,223,514 B with a 44,134 B showcase index and a
  90,577 B mobile home shell across 3 requests.
- All thirteen Toys repackaged byte-identically across two runs after the
  stylesheet change; ZIPs span 30,057–218,495 B. Browser smoke (13 entries and
  the real Typography host), accessibility smoke (axe serious/critical=0),
  performance smoke (local averages 59.8–60 fps), link smoke (14 pages, 27
  poster candidates), `moon fmt --check`, and `moon check` pass. No MoonBit
  package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed.

### P2.10: 44 px entry touch targets

- Seven entry stylesheets now raise control targets to at least 44×44 under
  `max-width: 760px`, `pointer: coarse`, and short-landscape
  `(orientation: landscape) and (max-width: 960px) and (max-height: 480px)`:
  `creative_canvas/style.css` targets `.motion-toggle`; frame, image, typography,
  audio, and video stylesheets target ranges, selects, and `.button`; P5 targets
  `.demo-button` and `.button`; video keeps the checkbox's 24×24 native visual
  while its `.control-loop` label carries the 44×44 hit area. Desktop
  fine-pointer controls remain compact (24–36 px heights) with the 24×24 floor.
- Browser smoke adds the 844×390 entry-chrome viewport, raises the compact
  320×667 gate and mobile/short-landscape views to 44×44 (checkbox targets
  measured through the wrapping label), and adds a 1024×768 coarse-pointer
  context asserting `(pointer: coarse)`, no horizontal overflow, and 44×44
  targets on all thirteen entries. The 2026-12-21 run measured every visible
  enabled creative control at 44×44 or larger across 390×844, 320×667, 568×320,
  844×390, and the coarse tablet; headers stayed 42.7–61.2 px (48 px desktop),
  titles 25 / 18 / 17 px, and the minimum label 12 px. Typography Playground
  scrolls vertically to 1,165 px at 390×844, 1,209 px at 320×667, 1,116 px at
  568×320, and 949 px at 844×390 with no horizontal overflow.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files: the 390×844 home shell is 90,577 B across 3 requests and the showcase
  index is 44,134 B. All thirteen Toys
  repackaged reproducibly; ZIPs span 30,115–218,550 B. Five game ZIPs are
  unchanged; eight creative ZIPs grew 52–60 B: Generative Orbit 33,179 B
  (`1e9f599b…`), Particle Type 33,478 B (`98538e22…`), P5 Playground 46,132 B
  (`da993afe…`), Host Frame Player 30,115 B (`a3a01e2e…`), Video Player
  67,631 B (`4cb758be…`), Image Playground 57,962 B (`49d71b1c…`), Typography
  Playground 44,603 B (`52ccd46f…`), and Audio Reactive Visualizer 218,550 B
  (`6ad602c1…`).
- Browser smoke (13 entries, coarse-pointer loop, and the real Bilibili
  Typography host), accessibility smoke (axe serious/critical=0), performance
  smoke (13 entries, local averages 59.9–60 fps), link smoke (14 pages, 13
  local links, 14 GitHub README pictures, 14 Mooncakes images, 27 poster
  candidates), `package-all-toys.mjs`, `moon fmt --check`, and `moon check` pass.
  No screenshot, poster, WebP, MoonBit package symbol, `.mbti`, showcase URL,
  state key, or Toy ABI changed.

### P2.11: Game restart controls match advertised inputs

- Platformer Lab's victory overlay promises `R / TAP CENTER TO RUN AGAIN`, but
  a touch press in the middle third still followed the jump path after the goal
  was reached. `PlatformerPointer::down` now treats a fresh middle-third press
  while the game is `Won` as a restart, ignores that tap's movement and release
  so the new run starts still without an extra jump, and leaves left/right
  third presses unable to restart a won run. The game package tests cover the
  victory path, center-tap restart/no-jump, and side-tap non-restart on native
  and wasm-gc.
- Moon Runner's `R` action only restarted from `Attract` or `GameOver`, so
  pressing `R` during `Playing` or `Paused` did nothing even though the page
  hint and accessibility table advertise `R` as restart. `Game::handle` now
  runs `begin_run()` for `Restart` in any phase; a game test resets an active
  run and resumes from pause.
- Platformer Lab (12 tests) and Moon Runner (11 tests) pass on native and
  wasm-gc; `moon fmt --check` and `moon check` pass. The current thirteen-entry
  cleanup build totals 5,223,514 B across 129 files, with a 44,134 B showcase
  index and a 90,577 B 390×844 home shell across 3 requests; Moon Runner
  repackages at 41,503 B
  (`b0071d46…`), Platformer Lab at 37,076 B (`fbc9cec6…`), and the other eleven
  Toys stay byte-identical across two reproducible packaging runs. Browser smoke
  (13 entries, coarse-pointer targets, real Bilibili Typography host),
  accessibility smoke (axe serious/critical=0 across home and 13 entries),
  performance smoke (Platformer Lab 60 fps; local averages 59.5–60 fps), and
  link smoke (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes
  images, 27 poster candidates) pass. No screenshot, poster, WebP, public MoonBit
  package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed; root
  `README.md` remains untouched.

### P2.12: Visible reduced-motion resume controls

- Moon Runner, Star Merge, Meteor Break, Moon Snake, Platformer Lab, and
  Typography Playground now expose a visible pause/play control. The five game
  entries wrap `#game-hint` and a `<button id="motion-toggle"
  class="motion-toggle" aria-pressed="true" data-motion-toggle>` in a
  `.hint-row`; the shared runtime's existing `[data-motion-toggle]` click
  handler switches `播放`/`暂停` and resumes or stops the rAF loop without
  runtime changes. Typography Playground adds the same button as the first
  `.controls` child. `aria-describedby` descriptions mention the control, and
  Moon Runner distinguishes in-game `P`/`Escape` pause from the canvas-loop
  button. Compact landscape and the mobile/coarse/short-landscape 44×44 rules
  cover the new button, and the game hints wrap without clipping.
- Accessibility smoke requires a visible paused control on every entry:
  `[data-motion-toggle]` on the sketches, Image/Typography Playground, and five
  games, and `#play-toggle` on Frame Player, Video Player, and Audio Reactive
  Visualizer. It checks the initial `播放`/`aria-pressed="false"` state,
  clicks to verify resume (`paused === false`, advancing runtime ticks over
  300 ms, and video resume where present), then clicks again to verify pause
  (zero tick delta, static canvas, `播放`/`aria-pressed="false"`, and video
  paused). The 2026-12-21 run recorded 18–19 resumed ticks per 300 ms across all
  thirteen entries, zero paused ticks, static paused canvases, Video Player
  paused/resumed with the control, and axe serious/critical=0. Browser smoke
  now subtracts vertical padding and border before counting hint lines,
  reporting Moon Runner and Platformer Lab as two lines and Star Merge, Meteor
  Break, and Moon Snake as one line at 390 px. Typography Playground now
  exposes ten controls and scrolls to
  1,217 px at 390×844, 1,261 px at 320×667, 1,168 px at 568×320, and 1,001 px
  at 844×390 (720 px at 1280×720, 701 px at 1280×560) without horizontal
  overflow. Home readability measured 50 visible targets and zero undersized
  targets.
- Refreshed the screenshots affected by the new controls after removing the
  Yiren entry: 40 of the 46 retained image files changed (13 PNG and 27 WebP;
  all four Image Playground files and Typography Playground's 640w/960w
  variants stayed unchanged). Current totals: 14 PNG files total 5,886,771 B
  and 32 WebP files total 1,202,840 B; nine poster PNGs total 2,473,745 B,
  nine full-size poster WebPs 329,284 B, 128,832 B for 640w, 226,504 B for
  960w, and 847,504 B for all fourteen README WebPs (86% smaller than
  5,886,771 B PNG). `showcase.webp` is 441,416 B (down from 2,798,033 B PNG),
  and the thirteen-entry `_site` totals 5,223,514 B across 129 files with a
  44,134 B showcase index and a 90,577 B 390×844 mobile home shell across 3
  requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts). The
  removed entry's two image files account for the 942 B index reduction from
  45,076 B.
- All thirteen Toys repackaged reproducibly; ZIPs span 30,115–218,550 B. Six
  ZIPs changed with the visible controls: Moon Runner 41,882 B (`29789c22…`),
  Star Merge 35,328 B (`e27eaca4…`), Meteor Break 36,556 B (`f79eb8be…`), Moon
  Snake 35,357 B (`2fe0334a…`), Platformer Lab 37,441 B (`b13730e3…`), and
  Typography Playground 44,679 B (`5bb2249d…`); the other seven are unchanged:
  Generative Orbit 33,179 B
  (`1e9f599b…`), Particle Type 33,478 B (`98538e22…`), P5 Playground 46,132 B
  (`da993afe…`), Host Frame Player 30,115 B (`a3a01e2e…`), Video Player 67,631 B
  (`4cb758be…`), Image Playground 57,962 B (`49d71b1c…`), and Audio Reactive
  Visualizer 218,550 B (`6ad602c1…`).
- Browser smoke (13 entries, coarse-pointer loop, real Bilibili Typography
  host), accessibility smoke (axe serious/critical=0 across home and 13
  entries), performance smoke (13 entries, local averages 59.31–60 fps), link
  smoke (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes
  images, 27 poster candidates), `package-all-toys.mjs`, `moon fmt --check`,
  and `moon check` pass. No MoonBit package symbol, `.mbti`, showcase URL,
  state key, or Toy ABI changed; root `README.md` remains untouched.

### P2.13: Frame Player export lifecycle

- Fixed Frame Player's persisted `pagehide` → `pageshow` (bfcache) WebM path:
  `pagehide` disposed the recorder without clearing `webmRecording`, restoring
  `录制 WebM`, or updating status, so the UI kept `停止并下载 WebM` and
  `正在录制 WebM…` while the next click failed with
  `WebM 录制失败：WebM recorder has been disposed`. The host now disposes and
  nulls the recorder, clears the recording flag, restores the label and
  capability-based disabled state, and reports
  `页面隐藏或卸载，WebM 录制已中止` (`data-state="limited"`) when a recording
  was active. Persisted `pageshow` resets `lastFrameNow`/`lastUploadMs`,
  refreshes export controls, preserves the interrupted message, and clears the
  interruption flag; idle hide/show restores the capability summary without a
  stale interrupted message, and a retry creates a fresh recorder/capture
  stream.
- Browser smoke adds `frameExportLifecycle` for Frame Player: a dedicated page
  installs a fake VP9 `MediaRecorder` before load and drives the real
  `#export-webm` control through start, persisted `pagehide`, frozen
  frame/runtime ticks over 260 ms, persisted `pageshow`, fresh restart, stop and
  download as `host-frame-player.webm`, and idle hide/show. The recorder is
  required to become inactive after one stop call with its capture track ended
  and zero downloads, the button to return to `录制 WebM`, status text/state to
  report the interruption, runtime state to return to `running` with advancing
  frame count/ticks (14 → 16 frames, 29 → 32 ticks in the 2026-12-21 run), and
  the 4-byte fake recording download plus clean idle capability summary. Zero
  uncaught page errors are required. Actual recording remains browser-dependent.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests; Host Frame Player repackages at 30,291 B
  (`b4a8bed7…`, +176 B over 30,115 B). The other twelve Toys repackage
  byte-identically across two runs. Browser smoke (13 entries), accessibility
  smoke (axe serious/critical=0), performance smoke (13 entries), link smoke,
  `moon fmt --check`, `moon check`, and native/wasm-gc tests pass. No MoonBit
  package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed; root
  `README.md` remains untouched.

### P2.14: Video Player live reduced-motion handling

- Video Player previously captured `prefers-reduced-motion: reduce` only once
  at startup, so changing the preference at runtime stopped the shared rAF loop
  while the source `<video>` and `requestVideoFrameCallback` chain kept
  uploading frames, ticking, and showing `正在播放`/`暂停` with a hidden gate.
  The Toy now listens to `change`, serializes preference and visibility/pagehide
  transitions through the existing promise queue, cancels frame callbacks and
  pauses active playback when reduce activates, shows the reduced-motion gate
  and limited status, and publishes `motionPaused`/`resumeAfterMotion`.
  Explicit play under reduce hides the gate and allows playback; clearing the
  preference auto-resumes motion-paused playback unless the user paused it, and
  playback the user started under reduce continues when the preference clears.
  If reduce activates while a playing video is hidden, lifecycle resume intent
  is converted so returning visible under reduce stays paused; clearing the
  preference resumes once visible.
- Browser smoke adds a dedicated `videoReducedMotion` page probe covering
  no-preference playback (9 frames/16 ticks) → live reduce freeze (10 frames,
  10 perf samples, 18 ticks, `currentTime` 0.4958 over 280 ms) → explicit
  resume under reduce (13 frames/24 ticks) → clear while playing (15
  frames/30 ticks) → user pause and reduce/clear remaining paused (19
  frames/42 ticks) → auto-pause/auto-resume (23 frames/49 ticks) → hidden
  preference handoff frozen at 24 frames/51 ticks, visible under reduce still
  paused, then clear resumes to 25 frames/53 ticks, with zero uncaught page
  errors. The current thirteen-entry cleanup build totals 5,223,514 B across
  129 files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests; Video Player repackages at 68,132 B
  (`f8bfe734…`, +501 B over 67,631 B), while the other twelve Toys stay
  byte-identical across two runs. Browser smoke (13 entries), accessibility
  smoke, performance smoke, link smoke, `moon fmt --check`, and `moon check`
  pass. No MoonBit package symbol, `.mbti`, showcase URL, state key, or Toy ABI
  changed; root `README.md` remains untouched.

### P2.15: Frame Player pattern generation performance

- Host Frame Player previously recomputed `Math.sin`, `Math.cos`, `Math.atan2`,
  and `Math.hypot` for every pixel of every frame. Its browser host now factors
  Gradient and Plasma wave terms through column/row trig identities, uses a
  4096-entry sine table, a 2048-step quadrant-aware atan table, and 2048-step
  interpolated Orbit distance color tables, replaces `Math.hypot` with cached
  `dx²`/`dy²` and `Math.sqrt`, and allocates column scratch arrays only when
  the frame size changes. The 32-byte chunk ABI, Toy imports, and MoonBit side
  are unchanged.
- A 240×135 Chromium benchmark over 90 frames reduced average generation from
  3.47 → 0.58 ms (Gradient), 10.71 → 1.53 ms (Plasma), and 10.04 → 2.13 ms
  (Orbit). Across 160×90, 240×135, 320×180, and eight timestamps, Gradient had
  0 differing channel bytes while Plasma and Orbit differed by at most 1 byte.
- Browser smoke adds a 320×180 pattern gate: each pattern must keep the
  selected value and size, advance frame count and runtime ticks, average
  generation below 12 ms across 12 fresh samples, and average total below 25
  ms before Gradient is restored. Local averages were Gradient 1.42/2.92 ms,
  Plasma 3.08/5.08 ms, and Orbit 2.33/3.50 ms.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests; Host Frame Player repackages at 31,260 B (`289ab3e9…`,
  +969 B over 30,291 B) while the other twelve Toys repackage byte-identically
  across two runs. Browser smoke (13 entries), accessibility smoke (axe
  serious/critical=0), performance smoke (13 entries), link smoke, memory
  smoke, `moon fmt --check`, `moon check`, and native/wasm-gc tests pass. No
  MoonBit package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed;
  root `README.md` remains untouched.

### P2.16: Frame Player host upload fast path

- The three frame-upload Toy bridges (`examples/frame_player`,
  `examples/video_player`, `examples/image_playground`) validate the staging
  offset once per `runtime_frame_chunk` call. Full chunks (`0 <= offset <=
  length - 32`) write the eight little-endian words through
  `bridge.buffer.unsafe_set` (`write_word_fast`); partial tails and negative
  or out-of-range offsets keep the guarded per-byte fallback, preserving the
  existing partial/no-op semantics and the 32-byte Toy ABI.
- The shared Canvas2D host reads full image chunks with
  `Bytes::unsafe_read_uint32_le` only after checking `base + 32 <= length`,
  partial tails keep the guarded `rgba_word_or_zero`, and `p5.Image`'s digest
  loop reads validated bytes through `FixedArray::unsafe_get`.
- A controlled 320×180 Chromium microbenchmark against the pre-change build
  lowered the chunk-only upload loop (7,200 calls per frame) from 0.645 → 0.410
  ms median (about 36%), `runtime_frame_begin` + chunks from 0.620 → 0.420 ms
  (about 32%), `runtime_frame_end` from 0.515 → 0.500 ms (about 3%), and the
  cache-miss full frame from 1.835 → 1.605 ms (about 12.5%); cache-miss draw
  alone moved 0.705 → 0.685 ms. A 4-way digest unroll stayed at about 0.50 ms
  for `runtime_frame_end` and added roughly 2.5 KiB to the shared modules, so
  it was reverted.
- Browser smoke gates chunk upload in all three Toys: a 31×2 partial-tail frame
  (248 B, 7 full chunks plus a 24 B tail), a 24×2 exact-boundary frame (192 B,
  last chunk offset 160 = `length - 32`), and invalid offsets `-32`, `-64`,
  `-1000`, `192`, `224`, `999999999` must keep `frame_end` ok, no non-zero
  error, frame-count delta 1, and zero pixel mismatches. Image Playground runs
  the fresh-page probe under `chunkUpload`; Frame Player stores
  `framePlayer.chunkUpload`; Video Player exposes `partial`/`boundary`.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests. Host Frame Player repackages at 31,343 B (`7cad80e3…`,
  +83 B), Video Player at 68,209 B (`6df08615…`, +77 B), and Image Playground
  at 58,043 B (`ca1e9786…`, +81 B); all 13 packages changed because the shared
  `p5`/`browser_canvas` modules
  compile into every `app.wasm`, and `npm run package:toys` produced identical
  bytes across two runs. `moon fmt --check`, `moon check`, native/wasm-gc tests
  (278/279), browser smoke (13 entries), accessibility smoke, performance
  smoke (13 entries), link smoke, and memory smoke pass. No MoonBit package
  symbol, `.mbti`, showcase URL, state key, or Toy ABI changed; root
  `README.md` remains untouched.

### P2.17: Shared live reduced-motion recovery

- Shared pages and Host Frame Player previously left live
  `prefers-reduced-motion` recovery stuck: reducing while running paused the
  rAF loop and MoonBit Frame playback, but clearing reduce kept `paused: true`,
  the button at `播放`, and ticks/frames frozen because the runtime did not
  distinguish a preference pause from a user pause. P5, Image, and Typography
  Playgrounds also published stale `reducedMotion: false` under reduce, and
  P5's `paused` snapshot was stale. The runtime now records whether a pause came
  from a live preference change: clearing auto-resumes only that pause,
  explicit user pauses survive reduce/clear, explicit playback under reduce
  continues after clear,
  and pages that start under reduce remain paused after clear. Host Frame
  Player mirrors this in MoonBit by toggling `runtime_is_playing()`, resetting
  host-frame timing, and refreshing startup preference state; P5/Image/
  Typography publish live media-query state, and Audio Reactive Visualizer
  updates its pause/reduced snapshots.
- Browser smoke adds `sharedMotionRecovery` across the twelve entries except
  Video Player, driving no-preference startup (ticks
  3–13), live reduce freeze (ticks frozen, Host Frame Player frames frozen with
  `runtime_is_playing() = 0`), auto-resume on clear (ticks 7–19, Frame frames
  10), explicit resume under reduce surviving clear (ticks 10–24, Frame frames
  12), explicit pause frozen (representative Moon Runner 13/13 ticks, Frame
  32/32 ticks), and preserving a user pause across reduce/clear (toggle returns
  `播放`), with zero page errors. Video Player's existing `videoReducedMotion`
  probe continues to pass.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests. All 13 Toys repackage reproducibly with the
  shared `runtime.js` change: nine packages grow 66 B and four modified bridges
  grow 79–141 B (975 B total); Moon Runner 42,486 B (`09179085…`), Star
  Merge 35,974 B (`5ccc15a7…`), Meteor Break 37,274 B (`4409afb5…`), Moon
  Snake 35,988 B (`b8942968…`), Platformer Lab 38,084 B (`808ecb91…`),
  Generative Orbit 33,840 B (`911d8a40…`),
  Particle Type 34,124 B (`5dc05b05…`), P5 Playground 46,807 B (`bd21552d…`),
  Host Frame Player 32,022 B (`84264299…`), Video Player 68,811 B
  (`b410de31…`), Image Playground 58,673 B (`8f0fc4d6…`), Typography
  Playground 45,385 B (`21fbac5d…`), and Audio Reactive Visualizer 219,165 B
  (`ce32eb50…`). `node --check`, `moon fmt --check`, `moon check`, native
  tests (280/280), wasm-gc tests (281/281), browser smoke (13 entries),
  accessibility smoke (axe serious/critical=0), performance smoke (13 entries,
  59.9–60 fps), link smoke, and memory smoke pass. Updated
  `docs/accessibility.md`, `docs/compatibility.md`, `docs/image.md`,
  `docs/audio.md`, `docs/roadmap.md`, and `README.mbt.md`. No MoonBit package
  symbol, `.mbti`, showcase URL, lifecycle state key, or Toy ABI changed; root
  `README.md` remains untouched.

### P2.19: Observable wasm linear memory

- MoonBit wasm-gc output declares one internal 1-page unbounded memory but
  exports no handle for it, so `instance.exports.memory` was absent and
  `scripts/perf-smoke.mjs` recorded `memory.wasmLinearMemory` as unavailable.
  `scripts/package-toy-lib.mjs` now rewrites each built Toy `app.wasm` before
  staging: it parses the wasm sections, verifies one declared memory and no
  conflicting `memory` export, appends a standard export named `memory`
  (kind memory, index at the declared memory's slot), re-encodes the export
  section, and validates the rewritten module with `WebAssembly.Module`.
  Toy function imports/exports remain unchanged; the change is additive host
  observability. Package reports add `verified.wasmMemoryExport` plus
  `wasmModule` name/bytes/SHA-256, and `scripts/build-showcase.mjs` requires the
  report flag.
- `scripts/memory-smoke.mjs` now records exported memory indices and gates
  every module to declare exactly one memory, import zero memories, and export
  exactly one internal handle named `memory` at the declared memory index;
  `summary.allModulesExportMemoryHandle` confirms 13/13. `scripts/perf-smoke.mjs`
  samples `instance.exports.memory.buffer` before and after each measured
  window, records `before`/`after`/`growthBytes`/`growthPages` with a 65,536 B
  page size, fails when the handle is unavailable or growth exceeds 8 MiB
  (128 pages), and keeps the existing 24 MiB post-GC V8 heap gate for the
  two 600-frame soak entries.
- The 2026-12-21 local perf run sampled 65,536 B (one page) initially and
  65,536 B after the window for all 13 entries: 0 B growth (0 pages), including
  the 600-frame Host Frame Player (0 B) and Particle Type (0 B) soaks; all
  entries stayed at 58.0–60 fps with 16.7–16.8 ms p95. Every rewritten
  `app.wasm` grows by 9 bytes (117 bytes total across the thirteen staged
  modules).
- All 13 Toys repackage byte-identically across two packaging passes. ZIP bytes
  total 730,000 B (+121 B over 729,879 B; each archive grows 8–12 B after
  DEFLATE while the raw wasm rewrite adds 117 B): Moon Runner
  42,631 B (`967cc7c2…`), Star Merge 36,171 B (`edf14fc9…`), Meteor Break
  37,355 B (`d006d9d8…`), Moon Snake 36,132 B (`3a902526…`), Platformer Lab
  38,236 B (`35b18ab4…`), Generative Orbit 33,953 B (`34fecf18…`), Particle
  Type 34,268 B (`c62c6e9f…`), P5
  Playground 46,976 B (`376bd2b0…`), Host Frame Player 32,031 B
  (`1235a6ea…`), Video Player 68,819 B (`58b1f5d3…`), Image Playground 58,682 B
  (`9d0262e0…`), Typography Playground 45,532 B (`35b58da0…`), and Audio
  Reactive Visualizer 219,214 B (`1796abbb…`).
- Updated `CHANGELOG.md`, `docs/performance.md`, `docs/roadmap.md`, and
  `README.mbt.md`; `docs/compatibility.md` notes the additive wasm memory
  export. `node --check` on changed scripts, `git diff --check`,
  `moon fmt --check`, and `moon check` pass; native tests pass 285/285 and
  wasm-gc tests pass 286/286 (root; p5 passes 123/123 on both targets);
  `npm run smoke`, `npm run a11y`, `npm run perf`, `npm run links`, and
  `npm run memory` pass; all 13 Toys package reproducibly and the showcase
  rebuild is verified. No public MoonBit package symbol, `.mbti`, showcase URL,
  lifecycle state key, or Toy ABI changed; root `README.md` remains untouched.

### P2.18: Bounded text truncation early stop

- `p5.layout_text` previously wrapped and measured every explicit line and
  every wrapped candidate before dropping lines past `max_height`, so a long
  paragraph retained only three lines while still paying for all of its words.
  The layout now computes the finite line budget
  `floor(max_height / line_height).max(1)` before wrapping, stops explicit
  lines and wrapped candidate production once that budget is filled and one
  extra line is proven, and measures final widths only for retained lines.
  `WordWrapCursor` streams words as boundaries are reached instead of building
  a unit array for the whole line; `split_chars_by_width` stops at the line
  limit and reports whether more pieces exist; `split_explicit_lines` avoids
  copying content without LF/CR. Exact whole-candidate measurement,
  kerning/ligature decisions, non-monotonic first-overflow breaks, whitespace
  handling, and `truncated` semantics stay unchanged.
- `p5/text_layout_test.mbt` updates the existing truncated char-wrap call count
  from `11` to `4` and adds word/character truncation call bounds (`5` and
  `10` calls for two retained words and three retained character lines
  respectively), a fitting wrapped paragraph that sets `truncated=false`,
  non-monotonic first-overflow truncation (`5` calls), all-space truncation
  (`4` calls), and CR behavior in explicit-newline coverage.
  `p5/text_layout_bench_test.mbt` adds a 3,600-word × 10-character truncated
  paragraph case at the final benchmark index.
- Three pinned (`taskset -c 31`) native benchmark runs against the `7b7f4f5`
  baseline reduced the 3,600-word × 10-character truncated paragraph with font
  size 42, leading 58, `max_width=680`, and `max_height=230` (three retained
  lines) from a 1.70 ms median (1.68–1.84 ms) to 161.78 µs (156.44–171.09 µs),
  about 10.5× faster (90.5% lower). The 300-word and character controls lowered
  modestly (107.69 → 87.15 µs; 900 chars 134.50 → 121.91 µs) because
  no-newline content is no longer copied; near-full-width word cases stayed
  comparable (4.24 → 4.17 ms; 17.02 → 16.52 ms) and remain superlinear.
- Browser smoke gates the 1,200-word, 13,199 B Typography Playground fixture
  at `measuredDelta <= longTextBytes * 2` and records finite positive append,
  measure, reuse, and call deltas. The final local run measured 13,741
  characters (73% less than the previous 51,299), 14,067 appended code points,
  6 incremental reuses, 55 measure calls, and 49 ms end-to-end while retaining
  three truncated lines at 560.29×174 px.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests. The shared `p5` layout
  compiles into eleven `app.wasm` files, which grow by 191–1,414 B each
  (6,816 B total, exactly the staged site delta); Host Frame Player, Video
  Player, and Image Playground keep identical `app.wasm` bytes. All 13 Toys
  repackage byte-identically across two runs: Moon Runner 42,621 B
  (`1aae42dd…`, +135 B), Star Merge 36,162 B (`0de525d0…`, +188 B), Meteor
  Break 37,346 B (`50728841…`, +72 B), Moon Snake 36,122 B (`71bfdb8e…`,
  +134 B), Platformer Lab 38,227 B (`6e9bd947…`, +143 B), Generative Orbit
  33,943 B (`b01218b1…`,
  +103 B), Particle Type 34,259 B (`7b709358…`, +135 B), P5 Playground
  46,968 B (`3d75ea5b…`, +161 B), Host Frame Player 32,022 B (`84264299…`,
  unchanged), Video Player 68,811 B (`b410de31…`, unchanged), Image Playground
  58,673 B (`8f0fc4d6…`, unchanged), Typography Playground 45,523 B
  (`ad840a4a…`, +138 B), and Audio Reactive Visualizer 219,202 B
  (`a6abdab4…`, +37 B); ZIP bytes total 729,879 B (+1,246 B).
- `node --check scripts/browser-smoke.mjs`, `moon fmt --check`, `moon check`,
  and `git diff --check` pass. `moon test --target native` passes 285/285 and
  `moon test --target wasm-gc` passes 286/286. `npm run smoke` passes 13
  entries plus the coarse-pointer loop and the real Bilibili Typography host;
  `npm run a11y` passes the showcase home and 13 entries with axe
  serious/critical=0; `npm run perf` passes 13 entries at 59.9–60 fps with
  16.7–16.8 ms p95, home payload 90,577 B across 3 requests, 0 deferred
  posters, and 128,832 B of scrolled 640w WebP posters; `npm run links` passes
  14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes README
  images, and 27 poster candidates; `npm run memory` passes native soak peaks
  (2.50 / 2.75 / 66.75 / 3.75 MiB) and audits 13/13 wasm modules.
- Updated `CHANGELOG.md`, `docs/performance.md`, `docs/typography.md`,
  `docs/roadmap.md`, and `README.mbt.md`. No public MoonBit package symbol,
  `.mbti`, showcase URL, lifecycle state key, or Toy ABI changed; root
  `README.md` remains untouched.

### P2.20: Hero load timeout and recovery

- The showcase home hero previously preserved desktop direct interaction, but
  a stalled Generative Orbit iframe could leave `正在载入互动演示…` and
  `aria-busy` set indefinitely because no timeout or retry path followed
  activation. `showcase/showcase.js` now reuses `loadTimeoutMs = 12_000` for
  guarded activation and desktop immediate requests, clearing the timer on
  load, unload, close, and guard-mode changes. On timeout it marks the hero
  load errored, removes `aria-busy`, appends one `.run-loading.is-error`
  overlay inside `.hero-demo-frame` with an assertive `role="alert"`, visible
  `互动演示载入超时` text, and a focused `.run-retry` button labeled `重试` with
  `aria-label="重试载入互动演示"`, while keeping the guarded iframe `inert` and
  omitting `is-hero-loaded` and `is-interactive`. Retrying increments the retry
  count, requests the original source with `retry=N`, sets `aria-busy="true"`,
  switches the overlay to a polite `role="status"` reading `正在载入互动演示…`,
  and restarts the timer; load clears the timer and overlay, resets the label to
  `点按互动`, completes guarded activation with focus on the iframe, and returns
  desktop retry focus to the iframe. Closing or deactivating clears the timer,
  overlay, retry count, and label, removes `src` and all loaded/interactive/busy
  markers, and restores `inert` and focus to `.hero-activate`; mode changes
  reset the same state, desktop entry requests the exact initial source
  immediately, and guarded entry unloads the iframe. Late loads after timeout
  clear the alert normally, events with no `src` are ignored, and poster-run
  behavior is unchanged.
- `showcase/styles.css` reuses `.run-loading`, `.run-loading.is-error`, and
  `.run-retry` with hero-specific overrides: inset 1 px, radius 19 px, z-index 4
  above the deactivate control, safe padding, wrapping 14 px text, and a
  66×44 px retry target with a 3 px focus-visible outline. The target meets the
  44×44 px mobile/compact/landscape floor and 24×24 px desktop floor, and the
  overlay fits without overflow at 1280×720, 390×844, 320×667, 568×320, and
  844×390.
- Browser smoke adds `inspectHeroLoadRecovery`, recorded as
  `results.home.heroRecovery`, holding the first hero request and advancing a
  simulated clock 13 seconds. Guarded 390×844 timeout shows the assertive alert
  with focused 66×44 retry, cleared `aria-busy`, no loaded/interactive markers,
  intact guard, and `inert` iframe; retry issues the initial source and
  `?retry=1` (two requests), clears the overlay, restores focus and interaction,
  and deactivation restores the guard, clears `src`, and focuses `.hero-activate`.
  The 390 → 1280 → 390 resize path replaces the stale error with a fresh exact
  desktop request, reports no visible guard/error controls, clears `aria-busy`,
  and unloads on guarded return; desktop initial-only, retry, and late-load
  paths pass with focus and zero page errors. Held routes abort in `finally`.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B 390×844 mobile home
  shell across 3 requests (44,134 B documents, 33,200 B stylesheets, 13,243 B
  scripts). All 13 Toys remain byte-identical across two `npm run package:toys`
  runs, totaling 790,669 B with
  unchanged imports/exports, reports, and hashes. The local performance run
  keeps all 13 entries at 60 fps with 16.7–16.8 ms p95, 16.8 ms maximum,
  except one 33.4 ms sample in Image Playground, 0 B wasm linear-memory growth,
  zero guarded-hero shell requests, and the 128,832 B 640w poster
  payload.
- Validation passes `node --check` for `showcase/showcase.js`,
  `scripts/browser-smoke.mjs`, and `scripts/build-showcase.mjs`; `git diff
  --check`, `moon fmt --check`, `moon check`, and `moon doc`; root tests 285/285
  native and 286/286 wasm-gc; `p5` 123/123 on both targets; and the full native
  and wasm-gc package matrix. Browser smoke passes 13 entries plus the
  coarse-pointer loop and Typography host; accessibility smoke passes the home
  at desktop/mobile/landscape and 13 entries with axe serious/critical=0;
  link smoke passes 14 pages, 13 local links, 14 GitHub README pictures, 14
  Mooncakes README images, and 27 poster candidates; memory smoke passes native
  peaks of 2.50 / 2.75 / 66.75 / 3.75 MiB and audits 13/13 wasm modules.
- Updated `CHANGELOG.md`, `docs/accessibility.md`, `docs/performance.md`,
  `docs/roadmap.md`, and `README.mbt.md`. No public MoonBit package symbol,
  `.mbti`, showcase URL, lifecycle state key, or Toy import/export changed; root
  `README.md` remains untouched.

### P2.21: Frame Player visibility lifecycle

- Host Frame Player now tracks `visibilityHidden = Boolean(document.hidden)`
  and `pageHideSuspended`, and both `hostFrame` and `renderHostFrame` return
  without uploading or calling `runtime_tick` while `visibilityHidden ||
  pageHideSuspended`. Hidden `visibilitychange` and `pagehide` reset
  `lastFrameNow`/`lastUploadMs`, abort an active WebM recording through the
  existing disposal path, clear `webmRecording`, restore `录制 WebM` with its
  capability-based disabled state, and report a `limited` interruption only
  when a recording was active; MoonBit `playing` and `resumeAfterMotion` stay
  untouched. Visible `visibilitychange` and persisted `pageshow` refresh export
  controls, reset host-frame timing, preserve the interrupted status once before
  clearing `exportInterrupted`, and allow a fresh recorder and capture stream;
  resumed frames advance zero hidden-gap time instead of the capped 250 ms
  delta, and a user-paused or reduced-motion-paused player does not auto-resume.
  `pagehide` never overwrites or duplicates an interruption already recorded by
  hidden visibility. Additive example-local diagnostics at
  `window.__framePlayerLifecycle` report `visibilityHidden`,
  `pageHideSuspended`, `lifecycleHidden`, `exportInterrupted`, and `playing`
  while `window.__framePlayerState` remains the shared runtime string.
- Browser smoke adds `inspectFrameVisibilityLifecycle`, recorded as
  `results["frame-player"].frameVisibilityLifecycle`, on a fresh page with a
  fake VP9 `MediaRecorder` installed before load and descriptor-preserving
  mocks for `document.hidden`/`document.visibilityState` that dispatch
  `visibilitychange`. The 2026-12-21 local run kept playing at 8 frames / 8
  perf samples / 17 runtime ticks over 260 ms hidden, then advanced to 9 / 9 /
  19 after visible restore; user pause stayed frozen at 12 / 12 / 26 through
  hidden and visible 260 ms periods with `播放` and `playing=false`; active WebM
  recording hidden teardown left the recorder inactive after one stop call with
  ended capture tracks, zero downloads, enabled `录制 WebM`, and
  `页面隐藏或卸载，WebM 录制已中止`/`limited` while counts stayed 16 / 16 / 36,
  then visible restore advanced to 17 / 17 / 38 with the status preserved once
  and no stale `正在录制 WebM…`; retry created a second fresh recorder/stream
  and stopped to one 4-byte `host-frame-player.webm` download (`WebM 已下载`/
  `ready`); idle hide/show froze at 21 / 21 / 49, resumed to 22 / 22 / 51,
  kept no new download or interrupted message, and restored the capability
  summary. The probe restored visibility descriptors and observed zero page
  errors.
- The current thirteen-entry cleanup build totals 5,223,514 B across 129
  files, with a 44,134 B showcase index and a 90,577 B mobile home shell across
  3 requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts). All
  13 ZIPs are byte-identical across two `npm run package:toys` runs, totaling
  790,669 B against the 788,624 B prior baseline; only Host Frame Player
  changes, repackaging at 36,900 B (SHA-256
  `219ba8626f229560aa7a6de924b3a9d5ffdfa9ad6d3ae225d72e6ca2d063b7e3`, +2,045 B),
  and the other 12 ZIPs remain byte-identical.
- Validation passes `node --check` for both JavaScript files, `git diff
  --check`, `moon fmt --check`, `moon check`, root tests 285/285 native and
  286/286 wasm-gc, Frame sketch 4/4 on both targets, the full native/wasm-gc
  package matrix (`p5` 123/123 and `sketch` 3/3 on both targets,
  `browser_canvas` wasm-gc 1/1), and all 13 examples. Browser smoke passes 13
  entries plus the coarse-pointer loop and real Bilibili Typography host;
  accessibility smoke passes the home at desktop/mobile/landscape and 13
  entries with axe serious/critical=0; performance smoke passes 13 entries
  (all 60 fps with 16.7–16.8 ms p95 and 16.8 ms max; Host Frame Player 60 fps /
  16.7 ms p95 / 16.8 ms max, 0 B wasm linear-memory growth across all 13); link
  smoke passes 14 pages, 13 local links, 14 GitHub README pictures, 14
  Mooncakes README images, and 27 poster candidates; memory smoke
  passes native peaks of 2.50 / 2.75 / 66.75 / 3.75 MiB and audits 13/13 wasm
  modules.
- Updated `CHANGELOG.md`, `docs/video.md`, `docs/performance.md`,
  `docs/compatibility.md`, `docs/roadmap.md`, `README.mbt.md`, and
  `examples/frame_player/README.md`. No public MoonBit package symbol, `.mbti`,
  showcase URL, lifecycle state key, or Toy import/export changed; root
  `README.md` remains untouched.

### P2.22: Shared host score lifecycle and optional host smoke coverage

- The shared `examples/browser_canvas/runtime.js` now tracks `pageHideSuspended`
  beside `pageHidden` and treats `pageHidden || pageHideSuspended` as
  lifecycle-hidden. Hidden `visibilitychange` and `pagehide` stop the ambient
  score interval, reset `scoreNextTime = 0`, and suspend a running
  `AudioContext` while preserving `scoreState.started`, `scoreStep`, the one
  score bus/master, and its three drones. Visible `visibilitychange` and
  persisted `pageshow` resume only a previously started score when lifecycle is
  not hidden, restoring the suspended context and exactly one interval without
  duplicate contexts, graphs, drones, or timers; persisted `pageshow` while
  `document.hidden` remains true stays suspended until a later visible
  transition. Non-persisted `pagehide` stops/suspends audio and aborts lifecycle
  listeners so synthetic later events cannot resume. First
  `pointerdown`/`keydown` autoplay, finite `music_level` clamping/default 0.4,
  and mute silence keep their semantics; hidden `play_sound`/`playCue` no-op and
  `ensureAudio` never creates or resumes a context while hidden.
  `window.__moCreativeScore` keeps its exact `kind`/`started`/`gain`/`level`
  fields, and additive `window.__moCreativeScoreLifecycle` publishes
  `pageHidden`, `pageHideSuspended`, `hidden`, `timerActive`, `contextState`,
  and `started`.
- Browser smoke adds `inspectSharedScoreLifecycle` on Moon Runner (recorded as
  `results["moon-runner"].sharedScoreLifecycle`), with route-intercepted
  `data-ambient-score`, fake Web Audio/timer globals, and controlled visibility
  descriptors. The 2026-12-21 run recorded one context, one audio master, three
  drones, 17 oscillator nodes (three drones plus 14 tones), 23 gain nodes, four
  filters, three buffers, 161 runtime ticks, four resume/four suspend calls,
  four timer creates/clears, zero active intervals at final `pagehide`, and zero
  page/console errors; hidden visibility froze at 49 ticks and `currentTime`
  0.515 over 260 ms, persisted `pagehide` froze at 65 ticks / 0.776, hidden
  `play_sound(2)` deltas were 0, mute kept level/gain at 0 with an active timer
  and zero new tones, persisted `pageshow` restored one interval to 82 ticks /
  nine tones with one graph, and all mocks restored. `inspectSharedHostAbi` on
  Moon Runner recorded one context/master, a kind-2 cue's three tones (six after
  suspended visible resume), storage key `918273645` stored raw `"42"` at
  `moCreative:__moonRunnerState:918273645` and read back as 42, fallback 271828
  for missing/`NaN`/`Infinity`/blocked reads, non-throwing blocked writes,
  restored descriptors keeping raw 42, and zero errors. `inspectSharedPageTools`
  on Moon Runner injected the command deck and fullscreen toggle, seeded a
  published `title` screen, proxied all nine packaged WebAssembly exports
  (eight runtime functions plus `memory`) with smoke-only `runtime_command`,
  and recorded accepted commands `[7, 9, 8]`, three deck commands, two
  suppressed hidden/disabled clicks, seeded title → planning Enter sync,
  request/exit 1/1 and two `fullscreenchange` syncs, unsupported toggle hiding
  with zero calls, nine proxied exports, restored descriptors, and zero errors.
- Rebuilt `_site` totals 5,244,912 B across 129 files (+21,398 B over the
  5,223,514 B post-#65 baseline; 13 staged `runtime.js` copies grow
  58,523 → 60,169 B). The showcase index stays 44,134 B and the mobile home
  shell stays 90,577 B across three requests (44,134 B documents, 33,200 B
  stylesheets, 13,243 B scripts), with 128,832 B of scrolled 640w posters and 13
  entries at 60 fps / 16.7–16.8 ms p95 / 0 B wasm linear-memory growth. All 13
  Toys package byte-identically across two `npm run package:toys` runs and total
  794,504 B (+3,835 B over the 790,669 B baseline; every archive grows 295 B
  and changes hash): Moon Runner 47,576 B (`017107fc…`), Star Merge 41,116 B
  (`fa79e77f…`), Meteor Break 42,300 B (`96f41b57…`), Moon Snake 41,077 B
  (`ac91bfb4…`), Platformer Lab 43,181 B (`bfc64cca…`), Generative Orbit
  38,898 B (`d74a7f0b…`), Particle Type 39,213 B (`571d231a…`), P5 Playground
  51,921 B (`bc4c59f3…`), Host Frame Player 37,195 B (`94b04e51…`), Video
  Player 73,764 B (`22bf66de…`), Image Playground 63,627 B (`adea0ba6…`),
  Typography Playground 50,477 B (`6ec54096…`), and Audio Reactive Visualizer
  224,159 B (`d52d582f…`).
- Validation passed `node --check` for both JavaScript files, `git diff
  --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests 270/270
  native and 276/276 wasm-gc, `p5` 123/123 on both targets,
  `examples/browser_canvas` 6/6 wasm-gc, the full native and wasm-gc package
  matrix, browser smoke (13 entries plus coarse-pointer and real Bilibili
  Typography host), accessibility smoke (home desktop/mobile/landscape plus 13
  entries, axe serious/critical=0), link smoke (14 pages, 13 local links, 14
  GitHub README pictures, 14 Mooncakes README images, 27 poster candidates),
  performance smoke (13 entries), and memory smoke (native peaks
  2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules). Updated `CHANGELOG.md`,
  `docs/api.md`, `docs/compatibility.md`, `docs/performance.md`,
  `docs/roadmap.md`, `README.mbt.md`, and `docs/audio.md`. No showcase URL,
  lifecycle/game-state key, MoonBit package symbol or `.mbti`, or Toy
  import/export changed; root `README.md` remains untouched.

### P2.23: Typed-word image chunk upload fast path

- The shared Canvas2D host (`examples/browser_canvas/runtime.js`) detects host
  endianness once at module scope and derives every staging entry's storage
  through `imageStorageFrom`: existing `data`, `length`, and
  `new DataView(data.buffer)` are preserved, while little-endian hosts add
  `new Uint32Array(data.buffer, data.byteOffset, data.length >>> 2)` as
  `wordView` (`null` on big-endian hosts). Reused staging entries keep the same
  backing buffer and word view; `trimFreeImageEntries` nulls `wordView` with
  the dropped entry's other references. Full chunks in `image_chunk(handle,
  chunk, w0..w7)` write eight `wi | 0` words through the word view on
  little-endian hosts; big-endian hosts keep the eight little-endian
  `DataView.setInt32` writes, and the final partial chunk keeps the guarded
  DataView word-list loop. The ten-parameter signature, lookup/validation
  bounds, 32-byte ABI, cache limits/eviction, zero-fill and recycling behavior
  are unchanged. `window.__moCreativeImageCacheStats` adds only the diagnostic
  boolean `littleEndianWordView`.
- Image Playground's `uploadImage` creates one `Uint32Array` view per
  little-endian upload, sends full eight-word chunks through
  `runtime_frame_chunk(word * 4, words[word], ..., words[word + 7])`, and pads
  at most one tail chunk at `fullChunkWords * 4` with `?? 0` for missing words;
  big-endian hosts keep the existing `packWord(rgba, offset)` loop. The
  additive `window.__imagePlaygroundUpload` diagnostic refreshes
  `littleEndianWordView`, `mode`, `wordCount`, and `chunkCount` after each
  successful upload; `window.__imagePlaygroundState`, filter/reset controls,
  PNG export, reduced-motion behavior, cache behavior, and Toy
  imports/exports stay unchanged.
- Browser smoke spies on `DataView.prototype.setInt32` only around direct
  `image_chunk` calls (descriptor restored in `finally`) and records
  `imageHostAbi`: `image640x360Chunks: 28800`, `littleEndianWordView: true`,
  `fullChunkDataViewCalls: 0` (8 on big-endian fallback), `fullChunkPixelsMatch:
  true` for a 4×2 full chunk, and `partialFallbackDataViewCalls: 4` for a 2×2
  partial tail, with all existing gates preserved. A fresh-page
  `imageWordViewUpload` probe records host/runtime/Toy endianness agreement,
  initial `mode: "typed-word-view"`, 230,400 words, 28,800 chunks, 0 DataView
  `setInt32` calls for the initial upload and host draw, and 0 growth after
  selecting filter `"2"` while `chunkCount` remains 28,800 and `uploads`
  advances 1 → 2; the spy restores cleanly and page errors fail the probe.
  Existing `chunkUpload`, image/cache, asset-loader, and lifecycle probes pass.
- A controlled headless Chromium benchmark against `af75701` (three alternating
  rounds, five warm-ups plus nine samples per case/build) was neutral for the
  shared host 28,800-call loop (2.3 → 2.3 ms median, not reliably positive)
  and reliably faster for the full Toy-style upload (5.8 → 5.1 ms, -12.1%) and
  its chunk loop (2.7 → 1.9 ms, -29.6%). All 54 Case A samples matched the
  deterministic pattern digest and all 54 Case B samples shared one rendered
  digest with `runtime_frame_end` ok/error 0; the local pixel/path smoke checks
  are CI gates while the wall-clock medians are not.
- Rebuilt `_site` totals 5,259,909 B across 129 files (+14,997 B over the
  5,244,912 B baseline; thirteen `runtime.js` copies 60,169 → 61,200 B and
  Image Playground `toy.js` 7,325 → 8,919 B). Showcase index stays 44,134 B,
  mobile home shell stays 90,577 B across three requests (44,134 B documents,
  33,200 B stylesheets, 13,243 B scripts), and scrolled 640w posters stay
  128,832 B across nine WebPs. All 13 Toys package reproducibly across two
  runs and total 798,767 B (+4,263 B over 794,504 B): twelve grow 296 B and
  Image Playground grows 711 B to 64,338 B (`b1b618d5…`). Validation passed
  `node --check`, `git diff --check`, `moon fmt --check`, `moon check`, `moon doc`,
  root tests 270/270 native and 276/276 wasm-gc, `p5` 123/123 on both targets,
  `examples/browser_canvas` 6/6 wasm-gc, the full native/wasm-gc package matrix,
  browser smoke (13 entries plus coarse-pointer and real Bilibili Typography
  host), accessibility smoke (home desktop/mobile/landscape plus 13 entries,
  axe serious/critical=0), performance smoke (13 entries), link smoke (14 pages,
  13 local links, 14 GitHub README pictures, 14 Mooncakes README images, 27
  poster candidates), and memory smoke (native peaks 2.50/2.75/66.75/3.75 MiB,
  13/13 wasm modules with exported memory handles). Updated `CHANGELOG.md`,
  `docs/image.md`, `docs/performance.md`, `docs/compatibility.md`,
  `docs/roadmap.md`, and `README.mbt.md`. No showcase URL, lifecycle/game-state
  key, MoonBit package symbol or `.mbti`, or Toy import/export changed; root
  `README.md` remains untouched.

### P2.24: Image Playground on-demand redraw

- Image Playground's Toy now schedules rendering on demand instead of keeping
  the shared sketch looping. `examples/image_playground/toy_wasm/main.mbt` calls
  `sketch.no_loop()` in `_start` before the initial `draw_frame(0.0)`, moves
  `surface.begin_frame()` / `surface.end_frame()` into a `draw_scene` callback
  passed to `sketch.draw`, and leaves exported `runtime_tick(now_ms)` as only
  `ignore(sketch.frame(now_ms))`. A private `request_draw()` calls
  `sketch.request_redraw(frames=1)` followed by synchronous `draw_frame(0.0)`;
  successful `runtime_set_filter` and `runtime_reset_filter` use it so filter,
  strength, and reset updates draw immediately even while shared-runtime motion
  is paused or reduced. A successful `runtime_frame_end` marks one pending
  redraw for the Toy's synchronous `runtime_tick(performance.now())`; invalid
  frames do not request redraw. Settled idle shared ticks still call
  `runtime_tick` cheaply but no longer enter `draw_scene`, call `player.draw`, or
  look up the host image cache. `player.draw` output, background color, filter
  semantics, PNG snapshots, `window.__imagePlaygroundState` fields, the additive
  `window.__imagePlaygroundUpload` diagnostics, and shared
  visibility/reduced-motion lifecycle are unchanged; every Toy import/export
  name and signature is unchanged.
- Browser smoke's existing 700 ms settled cache gate now requires uploads,
  drawImage calls, and cache hits to stay stable during idle while enforcing
  cache bounds and preserving the initial upload/hit failures. Fresh-page
  `inspectImageIdleRedraw` records `idleRedraw` with a pre-load `#game`-only
  `CanvasRenderingContext2D.prototype.drawImage` spy restored in `finally`:
  400 ms idle windows require uploads/hits/drawImage calls/hash to stay stable;
  filter `"2"` performs one synchronous draw, commits one new digest, and
  changes pixels with hits flat (cache miss), then settles; reset hits the cached
  Grayscale digest, performs one synchronous draw with no upload, restores the
  initial hash, then settles again; page errors and spy-restore failures fail.
  Existing cache-eviction, `imageHostAbi` DataView-count, `imageWordViewUpload`,
  chunk-upload, asset-loader, PNG export, reduced-motion, and lifecycle probes
  remain passing.
- A controlled headless Chromium benchmark against PR #113 merge `896ab412`
  (three alternating rounds, five warm-ups plus nine measured samples per
  case/build, 2,000 ms idle windows) measured baseline → modified idle:
  `drawImage` calls 121 (121–122) → 0 (0–0), cache hits 121 (121–122) → 0
  (0–0), and runtime ticks 121 (121–122) → 121 (120–121). Filter `"2"`
  dispatch-to-result response 33.1 → 11.5 ms median and reset 27.9 → 6.6 ms
  median were lower in all three alternating rounds; synchronous turn work was
  4.8 → 11.5 ms and 6.3 → 6.6 ms because the modified turn performs the draw
  baseline defers to the next rAF, so no turn reduction is claimed. All 54
  measured idle and 54 measured filter samples (168 validated including
  warm-ups) matched deterministic digests (idle/reset SHA-256 `ebc31716…`,
  filter-2 `3eaa7503…`) with uploads 1 → 2 → 2 and one draw per filter/reset.
  Wall-clock medians are local diagnostics, not CI gates.
- Rebuilt `_site` totals 5,259,998 B across 129 files (+89 B over 5,259,909 B at
  `896ab412`; only Image Playground `app.wasm` 26,804 → 26,893 B changes, plus
  normalized `games.json` digest). Showcase index stays 44,134 B, mobile home
  shell stays 90,577 B across three requests (44,134 B documents, 33,200 B
  stylesheets, 13,243 B scripts), and scrolled 640w posters stay 128,832 B
  across nine WebPs. All 13 Toys package reproducibly across two runs and total
  798,807 B (+40 B over 798,767 B): only Image Playground changes to 64,378 B
  (`b2611e1a…`), while the other twelve ZIPs keep their sizes and hashes.
  Validation passed `node --check`, `git diff --check`, `moon fmt --check`,
  `moon check`, `moon doc`, root tests 270/270 native and 276/276 wasm-gc,
  `p5` 123/123 both targets, `examples/browser_canvas` 6/6 wasm-gc,
  `examples/image_playground/sketch` 7/7 both targets,
  `examples/p5_playground/sketch` 8/8 both targets, the full native/wasm-gc
  package matrix, browser smoke (13 entries, coarse-pointer, real Bilibili
  Typography host), accessibility smoke (home desktop/mobile/landscape plus 13
  entries, axe serious/critical=0), performance smoke (13 entries; Image
  Playground 59.5 fps, p95 16.8 ms, max 33.3 ms, 0 B wasm growth), link smoke
  (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes README
  images, 27 poster candidates), and memory smoke (native peaks
  2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported memory handles).
  Updated `CHANGELOG.md`, `docs/image.md`, `docs/performance.md`,
  `docs/compatibility.md`, `docs/roadmap.md`, and `README.mbt.md`. No showcase
  URL, lifecycle/game-state key, MoonBit package symbol or `.mbti`, shared host
  ABI, or Toy import/export changed; root `README.md` remains untouched.

### P2.25: Frame Player and Video Player on-demand redraw

- Host Frame Player and Video Player now stop the shared sketch loop. Both Toy
  `main.mbt` files call `sketch.no_loop()` in `_start` before the initial
  `draw_frame(0.0)`, move `surface.begin_frame()` / `surface.end_frame()` into a
  `draw_scene` callback passed to `sketch.draw`, and leave `draw_frame(now_ms)`
  as only `ignore(sketch.frame(now_ms))`. A successful `runtime_frame_end` marks
  one pending redraw with `sketch.request_redraw(frames=1)`; invalid dimensions,
  lengths, and `set_frame` errors leave the previous frame intact, report the
  existing failure flags/errors, and request no redraw.
- Frame Player draws on the next shared tick after each 30 Hz host upload and
  synchronously through `renderHostFrame(true)` for initial readiness, pattern
  changes, and frame-size changes, so paused or shared-motion-paused updates
  still draw immediately. Video Player's `uploadDecodedFrame()` draws
  synchronously through `api.runtime_tick(performance.now())` for initial
  readiness, seeks, resumed playback, `requestVideoFrameCallback`, and the
  throttled rAF fallback; its example-local `handleSourceReady()` guard uploads
  on initial readiness and while playing, skipping later paused
  `loadeddata`/`canplay` re-uploads so a paused seek commits and draws once.
  Settled paused direct ticks and idle shared ticks do not enter `draw_scene`,
  call `player.draw`, or invoke host `#game` `drawImage`; shared tick counting
  may continue cheaply.
- Fresh-page deterministic browser smoke
  `results["frame-player"].hostFrameOnDemand` and
  `results["video-player"].hostFrameOnDemand` probes (written under `entries` in
  JSON) install a pre-load `#game`-only
  `CanvasRenderingContext2D.prototype.drawImage` spy restored and verified in
  `finally`. Eight paused direct `runtime_tick` calls and a 400 ms idle window
  must draw nothing while uploads/frame counts/hashes remain stable;
  pattern/frame-size/seek wakes must commit one upload and one synchronous draw
  with changed non-blank pixels; a 600 ms playing window must show
  `drawImageDelta === samplesDelta`, positive samples/ticks, and changed pixels
  with at least six distinct colors; spy-restore failures and page errors fail.
- A controlled headless Chromium benchmark against PR #114 merge `0a6054b1`
  (three alternating rounds, five 500 ms warm-ups plus nine 2,000 ms windows per
  playing case/build/round; nine paused/wake samples per build/round) measured
  Frame playing `#game` `drawImage` calls 121 (121–122) → 44 (43–47) and Video
  121 (120–122) → 61 (59–62), both following committed uploads while shared ticks
  stayed about 121 (no tick reduction claimed). Twelve paused idle ticks drew 12
  (12–12) baseline → 0 (0–0) modified in both players; paused wakes drew once for
  Frame and once for Video (baseline Video drew twice after delayed
  `loadeddata`/`canplay` re-uploads) with one new upload/frame. Video's fixed
  2.2 s seek matched pixels across all baseline/modified samples (`2355528459`,
  1,456 colors), while Frame pattern hashes vary with pause-time host phase so
  cross-build parity is not claimed. All 27 playing windows per build/case
  ended non-blank after bounded observation, every spy restored, and page errors
  stayed zero; baseline Video's immediate end snapshot was non-blank only 13/27
  because legacy `begin_frame` cleared the canvas on skipped draws, while
  modified Video was 27/27. Wall-clock medians and ranges are local diagnostics,
  not CI gates.
- Rebuilt `_site` totals 5,260,238 B across 129 files (+240 B over 5,259,998 B at
  `0a6054b1`: Frame Player `app.wasm` 21,836 → 21,924 B, Video Player
  `app.wasm` 21,896 → 21,974 B, Video Player `toy.js` 25,418 → 25,492 B, plus
  normalized `games.json` digest), with unchanged 44,134 B showcase index,
  90,577 B mobile home shell across three requests (44,134 B documents,
  33,200 B stylesheets, 13,243 B scripts), and 128,832 B scrolled 640w posters
  across nine WebPs. All 13 Toys package byte-identically across two runs and
  total 798,895 B (+88 B over 798,807 B): Frame Player 37,491 → 37,528 B
  (`3594f488…`, +37) and Video Player 74,060 → 74,111 B (`6ea6695d…`, +51);
  the other eleven ZIPs keep their P2.24 sizes and hashes.
- Validation passed `node --check`, `git diff --check`, `moon fmt --check`,
  `moon check`, `moon doc`, root tests 270/270 native and 276/276 wasm-gc,
  `p5` 123/123 both targets, `examples/browser_canvas` 6/6 wasm-gc,
  `examples/frame_player/sketch` and `examples/video_player/sketch` 4/4 both
  targets, the full native/wasm-gc package matrix, browser smoke (13 entries,
  coarse-pointer, real Bilibili Typography host), accessibility smoke (home
  desktop/mobile/landscape plus 13 entries, axe serious/critical=0), performance
  smoke (13 entries; Frame and Video 60 fps shared rAF, p95 16.8 ms, max 16.8
  ms, 0 B wasm growth), link smoke (14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, 27 poster candidates), and memory smoke
  (native peaks 2.25/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported
  memory handles). Updated `CHANGELOG.md`, `docs/video.md`,
  `docs/performance.md`, `docs/compatibility.md`, `docs/roadmap.md`,
  `README.mbt.md`, and both example READMEs. No showcase URL, lifecycle/game
  state key, MoonBit package symbol or `.mbti`, shared host ABI, or Toy
  import/export changed; root `README.md` remains untouched.

### P2.26: Showcase copy integrity and readable controls

- Added `.no-break { white-space: nowrap; }` to the owning stylesheets and
  wrapped only the exact audited phrases without changing visible text,
  accessible descriptions, controls, URLs, state keys, or runtime behavior.
  The home wraps `宇宙。`, `月面尘埃。`, and `也能逐帧生成。`; Moon Runner wraps
  `P 暂停` and `R 重开`; Platformer Lab wraps `触屏左右移动`, `中间跳跃`, and
  `R 重开`; Star Merge wraps `星核`; Moon Snake wraps `月壤补给`; Generative
  Orbit wraps `random / transform`; Particle Type wraps `particles / lifecycle`.
- P5 Playground raises `.demo-index` to 12 px/1.1, protects static keyboard
  phrases `点击重置粒子`, `滚轮调整速度`, `点击或空格加球`, and
  `自动循环播放`, and builds dynamic `#demo-status` text with text nodes and
  `<span class="no-break">` elements through `replaceChildren` rather than
  `innerHTML`. Shapes protects `触发一次粒子爆发`, Flow protects
  `滚轮调整速度` and `R 重置`, Bouncing Balls protects `点击或空格加球` and
  `指针`, and Introduction protects `宿主边界`, so normalized `textContent`
  stays byte-for-byte equal while loading/error messages remain plain text.
  Typography Playground changes its default `#text-input` from `rows="2"` to
  `rows="4"` without changing `min-height`, `resize`, font size, padding, or
  default text.
- Deterministic browser smoke runs copy-integrity probes at 1280×800,
  390×844, 320×667, and 844×390 for the home and every page with `.no-break`
  spans, checking normalized text equality, one client rect and container fit
  for every visible `.no-break` span, no element/document horizontal overflow,
  and the clipped hero gradient. Fresh-page P5 probes click all four buttons
  and require exact statuses, at least one single-line span per status, single-line
  static keyboard phrases, computed indices >= 12 px, and zero page errors;
  Typography requires `clientHeight > 0`, `scrollHeight <= clientHeight + 1`,
  intact default text, and no overflow through fill/apply/restore cycles.
  `.demo-index` joins `readableSelectors` in both browser and accessibility
  smoke. The 2026-12-22 run measured hero groups
  `用 MoonBit， / 画一个可交互的 / 宇宙。` at 1280/390/320 and
  `用 MoonBit， / 画一个可交互的宇宙。` at 844×390; runner groups
  `一次点击，跑进月面尘埃。` at 1280/844×390 and
  `一次点击，跑进 / 月面尘埃。` at 390/320; sketches groups
  `不是游戏，也能逐帧生成。` at 1280/390/844×390 and
  `不是游戏， / 也能逐帧生成。` at 320. Every protected span kept one rect,
  all tested document widths equaled the viewport, P5 statuses were exact with
  1–2 single-line spans, `.demo-index` rendered 12 px with zero undersized
  labels, and Typography measured 87/87 client/scroll px (88.75 px rendered) at
  all four viewports with input-safety/export/performance gates preserved.
- Refreshed screenshots and WebPs after rebuilding; 40 of 46 image files change,
  totaling 6,532,185 B (-2,344 B from baseline), with scrolled 640w posters at
  128,694 B across nine WebPs (-138 B). Rebuilt `_site` totals 5,263,160 B
  across 129 files (+2,922 B over 5,260,238 B), with showcase index 44,224 B
  (+90 B), stylesheet 33,238 B (+38 B), and mobile home shell 90,705 B across
  three requests (44,224 B documents + 33,238 B stylesheets + 13,243 B scripts,
  +128 B). All 13 Toys package byte-identically across two runs and total
  799,429 B (+534 B); eight ZIPs change (Moon Runner, Star Merge, Moon Snake,
  Platformer Lab, Generative Orbit, Particle Type, P5 Playground, Typography
  Playground) and five keep their P2.25 sizes and hashes; the full table is in
  `docs/performance.md`.
- Validation passed `node --check` for all three JavaScript files,
  `git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
  270/270 native and 276/276 wasm-gc, `p5` 123/123 both targets,
  `examples/browser_canvas` 6/6 wasm-gc, the full native/wasm-gc package matrix,
  browser smoke (13 entries, coarse-pointer, real Bilibili Typography host),
  accessibility smoke (home desktop/mobile/landscape plus 13 entries, axe
  serious/critical=0), performance smoke (13 entries; home shell and scrolled
  posters as above), link smoke (14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, 27 poster candidates), and memory smoke
  (native peaks 2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported
  memory handles). Updated `CHANGELOG.md`, `docs/accessibility.md`, `docs/p5.md`,
  `docs/typography.md`, `docs/performance.md`, `docs/compatibility.md`,
  `docs/roadmap.md`, and `README.mbt.md`; the existing P5 example README stayed
  accurate. No MoonBit source or wasm build, public MoonBit package symbol or
  `.mbti`, showcase URL, lifecycle/game-state state key, shared host ABI, or Toy
  import/export changed; root `README.md` remains untouched.

### P2.27: Compact landscape host panels

- Added one scoped
  `@media (orientation: landscape) and (max-height: 480px) and (min-width: 600px) and (max-width: 960px)`
  block to each of the six panel-bearing Toy stylesheets after the existing
  `max-width: 860px` and short-landscape rules. The compact rule shares
  `--panel-width: clamp(280px, 36vw, 320px)` across `--stage-width`,
  `.page-header`, `.stage`, `.sketch-shell`, and `.entry-panel`, lays out
  `minmax(0, 1fr) var(--panel-width)` with a 6 px gap and top alignment, and
  makes `.sketch-shell` sticky at 8 px with `align-self: start`; Typography
  Playground collapses `.control-grid` to one column inside the same block.
  Desktop widths above 960 px, portrait views, widths below 600 px, and
  stacked 568×320 keep their existing layouts.
- Browser smoke sweeps 600×360, 667×375, 768×360, 844×390, 900×420, and
  960×430 for the six panel-bearing entries. It records geometry at scroll top
  0, requires side-by-side top-aligned shell/panel columns filling `.stage`
  with zero overlap, 280–321 px panels, header/stage/footer alignment, 12 px
  labels, 44×44 targets, no horizontal overflow or control clipping, and
  Typography `rows="4"` with `87/87` client/scroll px. It also scrolls to the
  document bottom, requires the sticky 8 px shell to stay fully visible and
  pin after the threshold, and restores scroll top 0 in `finally`.
- The 2026-12-22 run measured shell widths 298 / 365 / 444.4 / 497.8 / 551.1 /
  568.9 px, panel widths 280 / 280 / 280 / 303.8 / 320 / 320 px, 6 px gaps,
  zero overlap, and sticky y ≈ 8 px after bottom scrolling; at 600/667/768 all
  six entries pinned after crossing the threshold, Typography pinned at all six
  sizes, control counts were 5–11 with zero overlap or overflow, and 568×320
  stayed stacked with a 373.3 px panel.
- Rebuilt `_site` totals 5,266,749 B across 129 files (+3,589 B over PR #116),
  with unchanged showcase index 44,224 B, stylesheet 33,238 B, mobile home
  shell 90,705 B, and scrolled 640w posters 128,694 B. All 13 Toys package
  byte-identically and total 800,004 B (+575 B); only the six panel ZIPs change
  (+92 to +97 B each) and the other seven keep their PR #116 hashes. Validation
  passed the full native/wasm-gc matrix (root 270/270 native and 276/276
  wasm-gc, `p5` 123/123 both, 37 legs zero failures), browser smoke, a11y
  (axe serious/critical=0), perf, links, and memory; no MoonBit source, wasm,
  URL, state key, public API/.mbti, host ABI, or Toy import/export changed.

## Release

### P1: Publish 0.1.2

- The release-readiness work includes the changelog, release runbook, manual
  release workflow for draft assets, install guidance, compatibility policy,
  and community files.
- The annotated `v0.1.2` tag and GitHub Release publish the ten Toy packages,
  package reports, and `SHA256SUMS`.
- `0.1.2` is not on mooncakes.
- Uploading the Bilibili Toy and publishing its video remain owner actions.

### P1.1: Publish the 0.1.3 registry snapshot

- `0.1.3` was published to mooncakes on 2026-12-12 from the Audio Reactive
  Visualizer snapshot: eleven entries and the old `toy_*` Toy ABI.
- It has no `v0.1.3` tag or GitHub Release.
- It is superseded by `0.1.4` and is not the API baseline for the current
  repository.

### P1.2: Release 0.1.4

- Align `moon.mod`, npm tooling, changelog, README, install, API, compatibility,
  and release docs to `0.1.4`.
- Record the actual `0.1.3` registry snapshot so the repository no longer
  claims that all post-0.1.2 work is unpublished.
- Keep the thirteen showcase URLs, public API, host boundary, and Toy manifest
  unchanged.
- Released on 2026-12-18 with the annotated `v0.1.4` tag, a public
  [GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4),
  and a [mooncakes](https://mooncakes.io/moui-mbt/mo_creative) version.

## Later

These items are candidates, not commitments. Their order is indicative.

### Yiren Autochess follow-ups (private)

- Game content expansion, seed balance, audio, touch polish, and the
  `moui_3d`/WebGPU battle theater are tracked in the private
  `wzzc-dev/yiren-autochess` repository rather than this public roadmap.

### Remaining host work

- Future host-panel edits must keep the six panel-bearing entries side by side
  in compact landscape (`600–960 px` wide, at most `480 px` tall) with a
  `280–320 px` panel and `6 px` gap, a sticky `8 px` canvas fully visible at
  scroll top and after scrolling, unclipped controls and the four-row
  Typography textarea, and unchanged desktop, mobile, portrait, and `568×320`
  stacked paths.
- Future copy/CSS edits must keep protected phrases single-line through
  `.no-break`, keep the Typography Playground textarea unclipped (four-row
  default), retain 12 px readable `.demo-index` labels, and rerun the
  deterministic copy/textarea/index gates plus the screenshot refresh
  (`npm run smoke:screenshots`, `npm run images:webp`, `npm run links`) before
  merging.
- Future home-demo changes must preserve the same 12-second timeout/retry
  contract as poster runs: clear timers and overlays on load, unload, close, and
  mode changes; keep guarded and desktop states mutually exclusive; and avoid
  duplicate guard or error controls.
- Host Frame Player still generates and uploads a full RGBA frame per host
  update, while canvas draws now follow successful frame commits rather than
  every shared tick; generation uses precomputed trig/atan2/distance tables
  (240×135 Chromium averages 0.58/1.53/2.13 ms for Gradient/Plasma/Orbit), the
  32-byte chunk upload now takes an unchecked full-chunk fast path with a
  guarded partial-tail/out-of-range fallback (controlled 320×180 microbench
  chunk-only 0.645 → 0.410 ms median, cache-miss full frame 1.835 → 1.605
  ms), and the earlier 33.4 ms p95 was traced to Canvas2D resampling and fixed
  by `medium` smoothing. Frame Player now matches Video Player and Audio
  Reactive Visualizer's visibility lifecycle, so future frame timing, pattern,
  cache, or redraw work must preserve `no_loop()` scheduling and
  `runtime_frame_end` pending-redraw semantics, synchronous paused
  pattern/frame-size wakes, `visibilitychange`/`pagehide`/`pageshow` guards,
  timestamp resets, WebM interruption/recovery, and user-pause plus
  reduced-motion intent. Keep the 32-byte ABI unless a batched replacement has
  a clear measured gain; any new import must keep explicit size/error contracts
  and update every Canvas2D host and Toy package together.
- Video Player still uploads decoded frames on source readiness, `seeked`,
  `requestVideoFrameCallback`, and the throttled rAF fallback, while canvas
  draws now follow successful upload commits instead of every shared tick.
  Future video changes must preserve `no_loop()` and pending-redraw scheduling,
  initial-readiness and seeked synchronous draws, the paused
  `loadeddata`/`canplay` upload guard, reduced-motion gate/auto-resume and user
  pause, `lifecycleHidden`/`lifecyclePaused`/`resumeAfterLifecycle`, WebM/PNG
  export behavior, and Toy imports/exports.
- Shared host full-chunk image writes and Image Playground `uploadImage`
  packing now use one typed `Uint32Array` word view on little-endian hosts,
  while partial tails and big-endian hosts keep the guarded
  `DataView.setInt32` / `packWord` fallbacks. Future image-host changes must
  preserve the fixed ten-parameter `image_chunk` signature, safe-integer
  validation, the 32-byte ABI, 64 MiB host / 32 MiB cache / free-list bounds,
  zero-fill and recycling behavior, cache counter semantics, and the additive
  `window.__moCreativeImageCacheStats.littleEndianWordView` and
  `window.__imagePlaygroundUpload` diagnostics. Keep all 13 showcase URLs,
  state keys, and Toy imports/exports unchanged.
- Image Playground now settles to zero idle image draws and zero idle cache-hit
  growth while shared runtime ticks continue cheaply. Future changes must
  preserve the upload-completion pending-redraw wake, the synchronous
  filter/strength/reset `request_draw()` wake, and the shared
  visibility/reduced-motion lifecycle; keep all 13 showcase URLs, state keys,
  and Toy imports/exports unchanged.
- The shared Canvas2D ambient score lifecycle (#68), cue/storage ABI (#61), and
  command deck/fullscreen bindings (#71) now have deterministic Moon Runner
  browser-smoke coverage alongside the existing viewport (#76) and local-date
  (#95) diagnostics. Future host work must preserve
  hidden/pagehide/persisted-pageshow suspend and resume, hidden cue suppression,
  the one context/timer/graph invariant, the additive
  `window.__moCreativeScoreLifecycle` diagnostic, and descriptor/route
  restoration. Frame Player, Video Player, and Audio Reactive Visualizer
  lifecycle wording above stays accurate: those examples suspend their own
  playback or audio graphs, while the shared optional score uses the same
  lifecycle visibility conditions without changing example-local contracts or
  adding a MoonBit audio backend.
- Host text measurement now keeps one live browser text handle and appends only
  the new suffix for prefix-extending candidates, while Canvas2D still measures
  every exact whole candidate (a controlled 300/900/1800-word Chromium probe
  recorded 37,341,034 measured characters against 110,500 appended code
  points). Finite `max_height` truncation now stops at the retained-line budget
  and measures only retained lines (the 1,200-word Typography fixture measured
  13,741 characters with 55 calls, down from 51,299 characters). Near-full-width
  word wrapping remains superlinear; additive width caching alone would change
  kerning/ligature decisions, so further asymptotic gain needs a host-provided
  incremental measurement contract that accounts for shaping.
- Native soak peak RSS is now gated by `scripts/memory-smoke.mjs`;
  allocator-internal profiling, real-device memory pressure, and long-running
  native process residency remain future work. Packaged wasm modules now export
  a standard `memory` handle, so `scripts/perf-smoke.mjs` samples and gates
  linear-memory growth; retention beyond page-boundary byteLength sampling and
  allocator/GC internals remain future work.
- Add native export design and dedicated H.264/other-container fixtures only if
  owner review decides the asset-size and browser-support tradeoff is worth it.
- Keep image/video decoding optional and outside the root simulation API;
  MoonBit still has no built-in decoder, player, audio, or native encoder.

### Audio and assets

- Extend the shared host asset contract to additional formats, decoded-buffer
  budgets, or richer asset-pack metadata only when browser-support and
  asset-size tradeoffs justify it; loader, image, audio, and packaging contracts
  now live in `docs/assets.md`, `docs/image.md`, `docs/audio.md`, and
  `docs/video.md`.
- The audio example now ships a deterministic self-generated WAV fixture
  decoded by the browser host and looped through `AnalyserNode`, with browser
  and native coverage beyond the synthetic fallback; extend fixtures to other
  formats only when browser-support and asset-size tradeoffs justify it.
- Keep audio optional so the kit remains renderer-neutral and does not acquire
  a MoonBit codec or native audio backend.

### Motion and scene data

- Evaluate `InputMap`, `AnimTable`, and `AudioCue` as a small scene-data layer
  that reuses the root `InputEvent`, `Vec2`, `Aabb`, `Camera`, `FixedStep`, and
  `Rng` contracts instead of duplicating them.
- Keep `motion/` focused on character movement; add a second consumer before
  promoting any new abstraction into the root package.

### Community growth

- Maintain the issue and pull-request templates, contributing guide, code of
  conduct, compatibility policy, and release notes.
- Add focused good-first-issue work once the project has maintainers available
  to review it.
- Grow documentation around reusable sketches and host integration.

## How priorities are decided

Owner decisions, contributor interest, platform constraints, and testability
determine what moves next. A roadmap item is not a compatibility promise and
does not reserve an API shape. Breaking changes still follow
[`docs/compatibility.md`](compatibility.md).
