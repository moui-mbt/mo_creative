# Changelog

All notable changes to Mo Creative are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project follows the 0.x compatibility policy in
[`docs/compatibility.md`](docs/compatibility.md).

## [Unreleased]

### Added

- Experimental MoUI migration checkpoint:
  `wzzc-dev/moui@0.11.4` and `wzzc-dev/moui_web_renderer@0.11.4` are pinned in
  `moon.mod` under `moonc v1.0.0-rc3+59b6157b9`. Their full transitive closure
  adds `moon_accesskit@0.4.2`, `moon_zeno@0.1.5`, `svg@0.6.0`, `async@0.22.5`,
  `x@0.5.6`, `window@0.5.4-0.2.13`, `windowing@0.1.2`, `css@0.6.0`, and
  `xml@0.6.0`; these are external dependencies requiring owner approval before
  merge. Root `package.json` drops `"type": "module"` so rc3 can execute the
  dependency's CommonJS `window/build.js`; Node emits a
  `MODULE_TYPELESS_PACKAGE_JSON` warning in build logs. The example-side
  `examples/moui_host` package implements all 17 `p5.Surface` methods as MoUI
  draw commands without changing p5 core imports/public symbols; 13 tests cover
  every method, explicit text-metric fallbacks, PNG data URLs/tint/opacity,
  clipping, blend, smoothing, and non-finite sanitization. A separate
  `examples/_moui_probe` verifies WebGPU primary rendering through texture
  readback and automatic/forced Canvas2D fallback with explicit provider status
  and zero page errors. Validation passed `moon fmt --check`, `moon check`
  (54 warnings, 0 errors), `moon doc` (27 warnings, 0 errors), native/wasm-gc
  release builds, root tests 283/283 native and 289/289 wasm-gc, the full
  native/wasm-gc package matrix, and the unchanged baseline npm gates. Phase 1
  is nevertheless blocked before the P5 vertical slice: MoUI web drops text
  stroke, degrades path clips to bounds, ignores stroke cap/join, loads images
  asynchronously through a placeholder, lacks smoothing, maps several WebGPU
  blends to alpha fallback, omits `aria-pressed`/`aria-keyshortcuts` and the
  original DOM focus structure, and lacks WebView/iframe overlay support.
  Scoped clears and baseline text placement also remain adapter limitations.
  No MoUI P5 app, runtime bundle, Toy ZIP, showcase entry, or MoUI perf/a11y
  measurement was produced; the recorded browser evidence is the old
  HTML/CSS/JS + shared Canvas2D baseline. The runtime asset minimum is 293,290 B
  of JS plus the 735,020 B probe wasm (1,028,310 B), leaving 20,266 B below a
  whole-entry 1 MiB assumption, while the current build contract limits only
  `index.html` to 1 MiB and the package to 50 MiB. See
  [`docs/moui-ui-migration.md`](docs/moui-ui-migration.md).
- Image Playground now draws on demand instead of looping the shared sketch.
  `examples/image_playground/toy_wasm/main.mbt` moves
  `surface.begin_frame()` / `surface.end_frame()` into a `draw_scene` callback
  passed to `sketch.draw`, makes `draw_frame(now_ms)` only call
  `ignore(sketch.frame(now_ms))`, and calls `sketch.no_loop()` in `_start`
  before the initial `draw_frame(0.0)`. A private `request_draw()` calls
  `sketch.request_redraw(frames=1)` followed by synchronous `draw_frame(0.0)`:
  successful `runtime_set_filter` and `runtime_reset_filter` use it so filter,
  strength, and reset updates draw immediately even when shared-runtime motion
  is paused or prefers reduced motion. A successful `runtime_frame_end` marks
  one pending redraw for the Toy's subsequent `runtime_tick`, and invalid frames
  never request one. Settled idle shared rAF ticks still call the cheap exported
  `runtime_tick`, but `sketch.frame` no longer enters `draw_scene`, so
  `player.draw` and `host_begin_cached_image` stop; `player.draw` output,
  background color, filter semantics, PNG snapshot contents,
  `window.__imagePlaygroundState` fields, the additive P2.23
  `window.__imagePlaygroundUpload` diagnostics, and the shared
  visibility/reduced-motion lifecycle are preserved. Browser smoke's existing
  700 ms settled cache gate now requires cache hits not to grow while idle while
  enforcing uploads and cache bounds, and a fresh-page `idleRedraw` probe
  installed before load spies only `#game` draws through
  `CanvasRenderingContext2D.prototype.drawImage` (descriptor restored in a
  `finally`): 400 ms idle windows must keep uploads, cache hits, drawImage calls,
  and canvas pixels stable; filter `"2"` must perform one synchronous draw,
  commit one new digest, and change pixels (a cache miss, so hits stay flat),
  then settle; reset must hit the cached Grayscale digest, perform one
  synchronous draw, and restore the initial canvas hash, then settle again;
  page errors and spy-restore failures fail the probe. A controlled headless
  Chromium benchmark against PR #113 merge `896ab412` (three alternating rounds,
  five warm-ups plus nine samples per case/build, 2,000 ms idle windows)
  measured baseline → modified idle `drawImage` calls 121 (121–122) → 0 (0–0),
  cache hits 121 (121–122) → 0 (0–0), and shared runtime ticks 121 (121–122) →
  121 (120–121); filter `"2"` dispatch-to-result response 33.1 → 11.5 ms median
  and reset 27.9 → 6.6 ms median, while synchronous turn work was 4.8 → 11.5 ms
  and 6.3 → 6.6 ms because the modified turn performs the draw baseline defers
  to the next frame. All samples matched deterministic pixels (idle/reset
  SHA-256 `ebc31716…`, filter-2 `3eaa7503…`) with uploads 1 → 2 → 2 and one draw
  per filter/reset. Rebuilt `_site` totals 5,259,998 B across 129 files (+89 B
  over 5,259,909 B at `896ab412`; only `demos/image-playground/app.wasm` changes
  26,804 → 26,893 B, plus normalized `games.json` digest), with an unchanged
  44,134 B showcase index, 90,577 B mobile home shell across three requests
  (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts), and 128,832 B
  scrolled posters. All 13 Toys package reproducibly across two runs and total
  798,807 B (+40 B over 798,767 B): only Image Playground changes, 64,338 →
  64,378 B (`b2611e1a…`), while the other twelve ZIPs keep their P2.23 sizes and
  hashes. Validation passed `node --check`, `git diff --check`,
  `moon fmt --check`, `moon check`, `moon doc`, root tests 270/270 native and
  276/276 wasm-gc, `p5` 123/123 on both targets, `examples/browser_canvas` 6/6
  wasm-gc, `examples/image_playground/sketch` 7/7 both targets,
  `examples/p5_playground/sketch` 8/8 both targets, the full native/wasm-gc
  package matrix, browser smoke (13 entries, coarse-pointer, real Bilibili
  Typography host), accessibility smoke (home desktop/mobile/landscape plus 13
  entries, axe serious/critical=0), performance smoke (13 entries), link smoke
  (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes README
  images, 27 poster candidates), and memory smoke (native peaks
  2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported memory handles).
  No public MoonBit API or `.mbti`, showcase URL, lifecycle/game-state state key,
  shared Canvas2D host ABI, or Toy import/export changed; root `README.md`
  remains untouched.
- Host Frame Player and Video Player now render on demand instead of looping
  the shared sketch. Both Toy `main.mbt` files call `sketch.no_loop()` in
  `_start` before the initial `draw_frame(0.0)`, move
  `surface.begin_frame()` / `surface.end_frame()` into a `draw_scene` callback
  passed to `sketch.draw` (Frame keeps `player.advance(s.delta_time)` and
  `player.draw(s)` inside; Video keeps `player.draw(s)`), and make
  `draw_frame(now_ms)` only call `ignore(sketch.frame(now_ms))`. A successful
  `runtime_frame_end` marks one pending redraw with
  `sketch.request_redraw(frames=1)`; invalid dimensions or lengths and
  `set_frame` errors keep the previous frame intact, report the existing
  failure flags/errors, and request no redraw. Frame Player draws on the
  subsequent shared-runtime tick after each 30 Hz host upload, or synchronously
  through `runtime_tick(performance.now())` in `renderHostFrame(true)` for
  initial readiness, pattern changes, and frame-size changes, so those updates
  draw immediately even while playback or shared motion is paused. Video
  Player's `uploadDecodedFrame()` draws synchronously through
  `api.runtime_tick(performance.now())` for initial readiness, seeks, resumed
  playback, `requestVideoFrameCallback` frames, and the throttled rAF fallback;
  a small example-local `handleSourceReady()` guard uploads on initial readiness
  and while playing, skipping later `loadeddata`/`canplay` re-uploads while
  paused so a paused Chromium seek commits and draws once. Settled paused direct
  `runtime_tick` calls and idle shared ticks still count cheaply but do not enter
  `draw_scene`, call `player.draw`, or invoke the host `#game` `drawImage`.
  Pattern/frame-size/seek synchronous wakes, pointer/blur handlers, export
  support, WebM interruption/recovery, visibility/lifecycle and reduced-motion
  behavior, `window.__framePlayerState`, `window.__framePlayerFrameCount`,
  `window.__framePlayerPerfStats`, `window.__framePlayerLifecycle`,
  `window.__videoPlayerState`, `window.__videoPlayerFrameCount`,
  `window.__videoPlayerPerfStats`, and `window.__videoPlayerExportSupport` remain
  unchanged. Browser smoke adds fresh-page deterministic `hostFrameOnDemand`
  probes under `results["frame-player"].hostFrameOnDemand` and
  `results["video-player"].hostFrameOnDemand` (written as `entries[...]` in the
  JSON artifact): each installs a pre-load `#game`-only
  `CanvasRenderingContext2D.prototype.drawImage` spy restored and verified in
  `finally`, requires eight direct paused `runtime_tick` calls and a 400 ms idle
  window to draw nothing while uploads/frame counts/hashes stay stable, requires
  pattern/frame-size/seek wakes to commit one upload and one synchronous draw
  with changed non-blank pixels, and requires a ~600 ms playing window to show
  `drawImageDelta === samplesDelta`, positive samples/ticks, and changed pixels
  with at least six distinct colors; spy-restore failures or page errors fail.
  A controlled headless Chromium benchmark against PR #114 merge `0a6054b1`
  (three alternating rounds, five 500 ms warm-ups plus nine 2,000 ms windows per
  playing case/build/round, and nine paused/wake samples per build/round)
  measured playing `#game` `drawImage` calls Frame 121 (121–122) → 44 (43–47)
  and Video 121 (120–122) → 61 (59–62), both tracking committed uploads while
  shared ticks stayed about 121 (no tick reduction claimed). Twelve paused idle
  ticks drew 12 (12–12) baseline → 0 (0–0) modified in both players; paused
  wakes drew once for Frame and once for Video (baseline Video drew twice after
  delayed `loadeddata`/`canplay` re-uploads) with one new upload and frame.
  Video's fixed 2.2 s seek matched pixels across all baseline/modified samples
  (`2355528459`, 1,456 colors), while Frame pattern hashes vary with pause-time
  host phase and cross-build parity is not claimed. Every one of the 27 playing
  windows per build/case ended non-blank after bounded observation, every spy
  restored, and page errors stayed zero; baseline Video's immediate end snapshot
  was non-blank only 13/27 because legacy `begin_frame` cleared the canvas on
  skipped draws, while modified Video was 27/27. Rebuilt `_site` totals
  5,260,238 B across 129 files (+240 B over 5,259,998 B at `0a6054b1`: Frame
  Player `app.wasm` 21,836 → 21,924 B (+88), Video Player `app.wasm`
  21,896 → 21,974 B (+78), Video Player `toy.js` 25,418 → 25,492 B (+74), plus
  normalized `games.json` digest), with an unchanged 44,134 B showcase index,
  90,577 B mobile home shell across three requests (44,134 B documents,
  33,200 B stylesheets, 13,243 B scripts), and 128,832 B scrolled 640w posters.
  All 13 Toys package byte-identically across two runs and total 798,895 B
  (+88 B over 798,807 B): Frame Player 37,491 → 37,528 B (+37, `3594f488…`),
  Video Player 74,060 → 74,111 B (+51, `6ea6695d…`), while the other eleven keep
  their P2.24 sizes and hashes. Validation passed `node --check` for the shared
  runtime, both Toy JS files, and browser smoke, `git diff --check`,
  `moon fmt --check`, `moon check`, `moon doc`, root tests 270/270 native and
  276/276 wasm-gc, `p5` 123/123 both targets, `examples/browser_canvas` 6/6
  wasm-gc, `examples/frame_player/sketch` and
  `examples/video_player/sketch` 4/4 on both targets, the full native/wasm-gc
  package matrix, browser smoke (13 entries, coarse-pointer, real Bilibili
  Typography host), accessibility smoke (home desktop/mobile/landscape plus 13
  entries, axe serious/critical=0), performance smoke (13 entries; Frame and
  Video 60 fps shared rAF, p95 16.8 ms, max 16.8 ms, 0 B wasm growth), link
  smoke (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes
  README images, 27 poster candidates), and memory smoke (native peaks
  2.25/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported memory handles).
  No public MoonBit package symbol or `.mbti`, showcase URL, lifecycle/game-state
  state key, shared Canvas2D host ABI (including
  `examples/browser_canvas/runtime.js`), or Toy import/export name or signature
  changed; root `README.md` remains untouched.
- Packaging now appends a standard wasm `memory` export to every built Toy
  `app.wasm` before staging. MoonBit wasm-gc declares one internal linear memory
  but exposes no handle for it, so the packager finds the module's memory and
  export sections, verifies one declared memory, adds an export named `memory`
  (kind memory, index at the declared memory's slot), re-encodes the export
  section, and validates the rewritten module with `WebAssembly.Module` before
  writing it. The rewrite adds 9 bytes per module (117 bytes across the
  thirteen built site modules) and leaves all Toy
  function imports/exports unchanged. Package reports add
  `verified.wasmMemoryExport` and `wasmModule` name/bytes/SHA-256, and showcase
  build requires the report flag. `scripts/memory-smoke.mjs` now requires all
  13 modules to declare one 1-page unbounded memory, import zero memories, and
  export exactly one internal memory handle named `memory` at the declared
  memory index; it records `exportedMemories` and
  `summary.allModulesExportMemoryHandle`. `scripts/perf-smoke.mjs` samples
  `instance.exports.memory.buffer` before and after each measured window,
  records `wasmLinearMemory.before/after/growthBytes/growthPages`, fails when
  the handle is unavailable or growth exceeds 8 MiB (128 pages), and documents
  that the V8 heap gate includes wasm-gc GC objects. The 2026-12-21 local run
  measured initial 65,536 B and 0 B growth (0 pages) across all 13 entries,
  including the 600-frame Host Frame Player and Particle Type soaks. No public
  MoonBit package symbol, `.mbti`, showcase URL, lifecycle
  state key, or Toy ABI changed.
- Browser smoke now gates the visible entry chrome, readable labels, and
  host-panel layout for all thirteen entries at 1280×720, a height-limited
  1280×560 desktop, 390×844, 320×667, and 568×320. Every entry must show a
  header at least 36 px high with a 24 px favicon mark, `Mo Creative` brand
  label, category subtitle (`可玩示例` for games, `创意示例` for sketches and
  demos), and an unclipped `h1` matching the page title at 16 px or larger;
  footer text must name the entry
  at 12 px or larger outside short landscape; header, footer, and stage widths
  must align; page scroll width must not exceed the viewport; visible labels,
  host labels, status lines, hints, buttons, selects, inputs, textareas, and
  footers must stay at least 12 px; and the existing 12 px / 1.4-line-height
  unclipped hint gate now covers the two sketch hints as well. Six panel-bearing
  entries must place `.entry-panel` right of the canvas shell at 861 px and
  wider and below it at 860 px and narrower, with zero overlap, at least 280 px
  panel width, stacked panels spanning the stage width, and all panel bounds
  inside `.stage`; game and sketch entries must not add `.entry-panel`.
  Accessibility smoke records the same visible header, brand, title, footer,
  and label-font geometry in `structure.chrome` at 1280×720 and fails when
  landmarks are screen-reader-only, the h1 is clipped or below 16 px, the
  footer is missing or below 12 px, header/stage/footer widths misalign, or
  visible labels fall below 12 px. Browser smoke, accessibility smoke (axe
  serious/critical=0), performance smoke, and link smoke pass all 13 entries.
- Added `scripts/memory-smoke.mjs` (`npm run memory`) to complement deterministic
  soaks with OS peak-RSS evidence: on Linux and macOS `/usr/bin/time` runs each
  isolated native soak executable, enforces 16 MiB peak RSS budgets (80 MiB for
  the 64 MiB image boundary), validates native test result records, and writes
  `artifacts/memory-smoke.json`; unsupported platforms report native RSS as
  unavailable and a missing `/usr/bin/time` fails. It also compiles and audits
  all thirteen built wasm-gc modules for memory declarations, imports, exports,
  SHA-256, and byte size, finding one unexported one-page unbounded memory per
  module with zero memory imports or exports. `scripts/perf-smoke.mjs` records
  `memory.wasmLinearMemory` explicitly, reports linear-memory growth as
  unavailable when no memory handle is exported, and documents that the V8 heap
  includes wasm-gc GC objects; the standard wasm memory export described above
  now makes that growth observable. CI runs memory smoke in the quality job, uploads
  `mo-creative-memory-report`, and exercises the macOS `/usr/bin/time -l` branch
  on the platform matrix; [`docs/performance.md`](docs/performance.md) records
  the method, local numbers, and limits. No public MoonBit package symbol,
  `.mbti`, showcase URL, state key, or Toy ABI changed.

- Added a reusable host asset contract. `examples/creative_canvas/asset-loader.js`
  exports `ASSET_BUDGETS`, `ASSET_ERROR_CODES`, `AssetLoadError`,
  `fetchAssetBytes`, and `loadAudioBuffer`; URL and limit validation happen
  before fetch, non-2xx and empty responses are rejected, numeric
  `Content-Length` is prechecked with body cancellation, readable streams are
  capped with reader cancellation on overflow, and environments without streams
  fall back to a capped buffered read. `scripts/asset-contract.mjs` maps media
  extensions to image 8 MiB, audio 2 MiB, video 8 MiB, and generic 8 MiB
  budgets. `image-loader.js` now fetches through the shared helper, adds
  `maxImageBytes` (8 MiB default) and `signal`, preserves the response
  Content-Type, keeps its `loadImageRgba:` prefix and 64 MiB RGBA cap, and
  attaches stable error codes and causes. The audio fixture uses
  `loadAudioBuffer` under the 2 MiB audio budget and publishes
  `fixtureErrorCode`; browser smoke routes HTTP 404 and invalid WAV bodies to
  verify error UI, synthetic fallback, and recovery, and probes the loader's
  budgets, streaming cancellation, exact-limit acceptance, decode failures,
  and image compressed limit. Packaging validates per-asset budgets and emits
  sorted `assets` metadata (`path`, `bytes`, `sha256`, `kind`, `mediaType`,
  `maxBytes`) plus `limits.assetBudgets` and `verified.assetBudgets`; showcase
  build verifies Node/browser budget parity, validates staged assets, records
  `assets`, and stages `asset-loader.js` for Image Playground and Audio Reactive
  Visualizer. [`docs/assets.md`](docs/assets.md) documents the helper contract,
  error codes, packaging metadata, and limitations. No MoonBit package symbol,
  `.mbti`, showcase URL, state key, or Toy ABI changed.
- Audio Reactive Visualizer now ships a self-generated deterministic 2.0 second
  PCM16 mono WAV fixture (`examples/audio_reactive/assets/sample.wav`,
  176,444 B, SHA-256
  `24fabde4b1170de0c2e12e5ac54fc381f7b215090e7de304b00ac21d06e8aa82`)
  generated by `scripts/generate-audio-asset.mjs`. `#audio-source` switches
  between `Oscillator + seeded noise` (default) and `assets/sample.wav loop`;
  the browser host fetches the fixture, decodes it with `decodeAudioData`, and
  plays a looping `AudioBufferSourceNode` through the existing `AnalyserNode`
  graph, while MoonBit still has no decoder and receives only normalized
  features within the running `AudioContext` sample rate (browsers may resample
  the 44,100 Hz WAV during `decodeAudioData`). Selecting the fixture while
  sound is disabled stays silent and does not fetch; decoded buffers are cached
  across source switches and mute/unmute, muting stops the fixture source,
  source switches clear the previous enable error, and decode failures surface
  an error without replacing the running oscillator/noise signal. Browser smoke
  covers lazy selection before enabling, decode/loop metadata and normalized
  features, cached restart, source switching, mute/fallback, and re-enable;
  native tests add a fixture-like loop spectrum case. Packaging stages
  `assets/sample.wav` (`.wav` is served as `audio/wav`), and `docs/audio.md`,
  the example README, roadmap, provenance README, and CHANGELOG document the
  fixture format, size, license, regeneration, and no-MoonBit-decoder
  boundary. No public MoonBit API, signature, `.mbti`, showcase URL, state key,
  or Toy ABI changed.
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
  fallbacks for all fourteen screenshots; the Mooncakes README keeps plain PNG
  Markdown because Mooncakes rejects raw HTML. The fourteen WebP files total
  847,504 B, 86% smaller than the 5,886,771 B PNG originals, while the
  full-page showcase screenshot alone drops from 2,798,033 B to 441,416 B. All
  PNG fallbacks remain committed. `npm run images:webp` encodes every PNG in
  `docs/images/`; `npm run posters:webp` remains an alias. Link smoke verifies
  the GitHub picture sources, PNG fallbacks, alt text, and files, plus complete
  Markdown image coverage in the Mooncakes README.
- The performance smoke now measures the showcase home at 390×844 before the
  entry loop, records decoded response sizes by resource type, and fails above
  240 KiB, if any deferred poster image is requested, or if the guarded mobile
  hero fetches `/sketches/generative-orbit/` before activation. With the hero
  deferred, responsive poster candidates, and poster fallbacks in place, the
  2026-12-19 baseline was 88,279 B across 3 requests (44,883 B documents,
  32,735 B stylesheets, 10,661 B scripts) with zero hero or poster resources;
  the responsive markup and loader added 2,058 B over the previous 86,221 B
  shell, and the previous eager-hero payload was 158,673 B across 8 requests.
  The current thirteen-entry cleanup baseline measures 90,577 B across 3
  requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts), with
  zero hero or poster resources. Removing the former Yiren Autochess home card
  cuts 942 B from the previous 91,519 B shell, and the total remains well below
  the 240 KiB ceiling.
- Skip links on the showcase home and all thirteen entries now target
  `main#main-content` with `tabindex="-1"`, so keyboard focus moves to the main
  landmark instead of only scrolling. The shared runtime forwards game keys
  only when focus is on the canvas or page body, preserving native Enter,
  Space, and arrow behavior on links, buttons, inputs, and selects. The
  accessibility smoke presses Enter on every skip link and verifies the focus
  move.
- **Yiren Autochess moved to a separate private repository.** The public
  showcase keeps the 0.1.4 thirteen-entry contract; the fan-made
  《异人棋局·一人之下》 autochess now lives at `wzzc-dev/yiren-autochess`, with
  MoCreative vendored as a `moon.work` submodule and upstream changes proposed
  as PRs. Generic browser-host capabilities added for the game stay here.
- Additive browser-host capabilities: `BrowserCanvasSurface::new_sized`,
  `publish_state`, `announce`, and `prefers_reduced_motion`. The shared runtime
  accepts optional `data-logical-width`, `data-logical-height`, `data-max-dpr`,
  and `data-game-state-key`; the game-state key is separate from the lifecycle
  key. Existing Toys keep the 960×540 / DPR 2 defaults.
- Additive browser-host viewport API: `BrowserViewport`, `viewport()`, and
  `set_logical_size(width, height)` expose live CSS viewport/canvas-rect/
  coarse-pointer metrics and opt-in dynamic logical sizing with shared
  320–1920 / 240–1920 clamping and NaN/Inf fallback. The runtime clears the
  complete current backing store, maps pointer coordinates into the current
  logical dimensions, exposes `--mo-logical-width` / `--mo-logical-height` /
  `--mo-logical-aspect` on `document.documentElement.style`, and publishes
  `window.__moCreativeViewport` plus
  `window.__moCreativeRuntime.setLogicalSize(width, height)` /
  `window.__moCreativeRuntime.viewport()`. Pages that never call the new API
  keep historical logical size/aspect, pointer mapping, and 960×540 defaults;
  browser smoke covers a coarse-pointer touch context and live media toggle,
  live/hidden canvas-rect diagnostics, fractional-DPR backing dimensions,
  pixel clearing/content after resize, invalid fallbacks, and reversible
  720×1080 → 1280×720 restore.
- Additive browser-host local calendar date API: `local_date_key() -> Int32`
  returns the browser's current local `YYYYMMDD` key from one fresh
  `new Date()` call, validates Gregorian calendar month/day bounds including
  leap years and year `1970..9999`, and falls back to `19700101` for invalid,
  malformed, out-of-range, or missing values. The shared runtime adds the
  matching `moon_game_canvas.local_date_key` ABI import for every page and
  exposes `window.__moCreativeRuntime.localDateKey()` as the production
  diagnostic path; pages that never call the API remain unchanged and keep
  their historical defaults. No timezone override, caching policy, network
  call, or dependency is added. The capability returns a calendar key only;
  games own daily seed derivation and persistence. Browser smoke covers fixed
  and rotated local dates, invalid-Date fallback, and normal-Date restoration
  with zero page or console errors through a Playwright init-script mock.
- Showcase, packaging, browser smoke, performance/accessibility harnesses, link
  smoke, and CI cover the thirteen public entries.
- `p5.Image::content_digest()` returns a lazily computed 64-bit fingerprint of
  the current RGBA pixels. Its low 32 bits match the existing frame, video, and
  image-playground FNV-1a digests, while hosts can use the full value as an
  upload-cache key. Pixel writes, `resize`, and in-place filters invalidate the
  fingerprint; `copy` preserves it.

### Changed

- Raised the repository toolchain floor to `moonc` `1.0.0-rc3` and pinned
  `1.0.0-rc3+59b6157b9` in `.moonbit-toolchain`; Windows CI now parses the
  `moonc` pin from that file before running `moon version --all`. CI and
  release workflows explicitly build native and wasm-gc release packages,
  include `motion` in both package-test loops and native platform-matrix
  coverage, and include `examples/browser_canvas` in release wasm-gc tests.
  Refreshed the first header comment in 19 rc3-generated `pkg.generated.mbti`
  files without changing any package symbol or signature, and refreshed the
  acceptance map to the nine December 2026 checks. The native memory gate now
  reads rc3 test result records from combined stdout/stderr so the soak
  validation remains enforced.
- Shared host image-chunk writes and Image Playground uploads now take typed
  little-endian word-view paths without changing the 32-byte ABI.
  `examples/browser_canvas/runtime.js` detects host endianness once at module
  scope, derives every staging entry's storage from one helper over its
  `ImageData` buffer (preserving `data`, `length`, and `new DataView(data.buffer)`,
  plus a `Uint32Array` `wordView` on little-endian hosts or `null` on
  big-endian hosts), retains reused staging entries' word view, and nulls it
  when `trimFreeImageEntries` drops an idle entry. Full chunks write eight
  `wi | 0` words directly through `wordView[chunk * 8 + i]` on little-endian
  hosts; big-endian hosts keep the eight little-endian `DataView.setInt32`
  writes, and the final partial chunk keeps the guarded DataView word-list
  loop. `window.__moCreativeImageCacheStats` adds the diagnostic boolean
  `littleEndianWordView` while preserving every existing cache field, counter,
  and bound. Image Playground's `uploadImage` creates one `Uint32Array` view
  per upload, calls `runtime_frame_chunk` with eight typed words per full chunk
  and one `?? 0` padded tail chunk, and keeps the existing `packWord` loop on
  big-endian hosts; additive `window.__imagePlaygroundUpload` publishes
  `littleEndianWordView`, `mode`, `wordCount`, and `chunkCount` after
  successful uploads while `window.__imagePlaygroundState` stays unchanged.
  Deterministic browser smoke gates `imageHostAbi` DataView counts (0 full-chunk
  writes on little-endian hosts, 8 on big-endian fallback, 4 for a partial 2×2
  tail) and a fresh-page `imageWordViewUpload` probe (230,400 words, 28,800
  chunks, `typed-word-view`, 0 DataView calls on initial upload plus host draw
  and after filter `"2"` upload growth, restored spy); the local run recorded
  those values and all existing image/cache/chunk/asset probes passing.
  A controlled headless Chromium benchmark against `af75701` (three alternating
  rounds, five warm-ups plus nine samples per case/build) was neutral for the
  shared 28,800-call host loop (2.3 → 2.3 ms median, not reliably positive)
  and reliably faster for the full Toy-style upload (5.8 → 5.1 ms, -12.1%) and
  its chunk loop (2.7 → 1.9 ms, -29.6%) with identical pixels across 54 Case A
  and 54 Case B samples. Rebuilt `_site` totals 5,259,909 B across 129 files
  (+14,997 B over `af75701`: 13 staged `runtime.js` copies 60,169 → 61,200 B
  and Image Playground `toy.js` 7,325 → 8,919 B), with an unchanged 44,134 B
  showcase index, 90,577 B mobile home shell across three requests, and
  128,832 B scrolled posters. All 13 reproducible Toy ZIPs total 798,767 B
  (+4,263 B over 794,504 B; twelve grow 296 B, Image Playground grows 711 B to
  64,338 B, `b1b618d5…`). Validation passed `node --check`, `git diff --check`,
  `moon fmt --check`, `moon check`, `moon doc`, root tests 270/270 native and
  276/276 wasm-gc, p5 123/123 on both targets, browser_canvas 6/6 wasm-gc,
  the full native/wasm-gc package matrix, browser smoke (13 entries,
  coarse-pointer, real Bilibili Typography host), accessibility smoke (home
  desktop/mobile/landscape plus 13 entries, axe serious/critical=0),
  performance smoke (13 entries), link smoke (14 pages, 13 local links, 14
  GitHub README pictures, 14 Mooncakes README images, 27 poster candidates),
  and memory smoke (native peaks 2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules
  with exported memory handles). No public MoonBit package symbol or `.mbti`,
  showcase URL, lifecycle/game-state key, or Toy import/export/signature
  changed; root `README.md` remains untouched.
- `p5.layout_text` now stops finite `max_height` truncation before measuring or
  wrapping lines that cannot be retained. It computes the line budget
  `floor(max_height / line_height).max(1)` before wrapping, stops explicit
  lines and wrapped candidate production once that budget is filled and one
  extra line is proven, and measures final widths only for retained lines.
  `split_chars_by_width` stops at the limit and reports whether more pieces
  exist, `WordWrapCursor` streams word boundaries without building a unit
  array for the whole line, and `split_explicit_lines` avoids copying content
  without LF/CR. Exact whole-candidate measurement, kerning/ligatures,
  non-monotonic first-overflow breaks, whitespace, and `truncated` semantics
  stay unchanged. `p5/text_layout_test.mbt` updates the truncated character
  call count (11 → 4) and adds word/character truncation bounds, fitting
  non-truncation, non-monotonic truncation, all-space truncation, and CR
  coverage. Three pinned (`taskset -c 31`) native runs against `7b7f4f5`
  reduced the 3,600-word × 10-character truncated paragraph median from
  1.70 ms (1.68–1.84 ms) to 161.78 µs (156.44–171.09 µs), about 10.5× faster;
  word/char controls were 107.69 → 87.15 µs and 134.50 → 121.91 µs, and
  near-full-width controls stayed comparable (4.24 → 4.17 ms, 17.02 →
  16.52 ms). Browser smoke gates `measuredDelta <= longTextBytes * 2` and
  records positive append/measure/reuse/call deltas; the local 1,200-word
  fixture measured 13,741 characters (73% less than 51,299), 14,067 appended
  code points, 6 incremental reuses, 55 calls, and 49 ms while retaining
  three truncated lines. No public MoonBit package API, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- `p5` character wrapping now builds candidates by direct `String` concatenation
  instead of materializing a `StringBuilder` on every step. Three pinned
  (`taskset -c 31`) `moon bench --target native --release
  p5/text_layout_bench_test.mbt` runs reduced 900 / 1800 / 3600-character
  medians from 155.43 / 325.96 / 637.18 µs to 132.45 / 255.73 / 515.77 µs
  (15% / 22% / 19% lower); the 300-word fitting control stayed comparable
  (106.80 → 106.96 µs), and exact whole-candidate word wrapping is unchanged.
  `p5/text_layout_test.mbt` adds first-overflow coverage for non-monotonic
  word measurements. No public MoonBit package API, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- Browser text measurement and Typography Playground avoid redundant upload,
  join, layout, and redraw work without changing the host ABI or public API.
  `BrowserCanvasSurface::measure_width` keeps one live `TextMeasureSession`
  handle/font snapshot, returns cached width for exact duplicate text+font,
  appends only the suffix for prefix-extending candidates, and still calls
  Canvas2D `measureText` on the exact whole candidate so kerning, ligatures,
  and letter spacing remain exact. `examples/browser_canvas/runtime.js` stores
  appended handle parts, joins only new parts when needed, and adds
  `appendedCodePoints`, `measuredCharacters`, and `incrementalMeasureReuses`
  to `window.__moCreativeHostTextMetrics`. Typography Playground draws retained
  `layout.lines` directly instead of re-running whole-text layout, and its Toy
  uses `sketch.no_loop()` with request-redraws instead of redrawing every
  runtime tick. A controlled headless Chromium probe over 300 / 900 / 1800
  five-character words (three interleaved rounds, nine samples per input)
  reduced medians from 23.7 / 210.4 / 717.5 ms to 14.1 / 109.0 / 314.7 ms
  (41% / 48% / 56% lower); the modified probe sequence recorded 37,341,034
  measured characters, 110,500 code-point appends (about 338× fewer boundary
  uploads), and 9,044 incremental measure reuses. Canvas2D still measures whole
  candidates, so near-full-width cost remains superlinear; further asymptotic
  gain needs a host-provided incremental measurement contract. Browser smoke
  now gates incremental-handle width parity against fresh handles and positive
  incremental reuse diagnostics after the 1,200-word Typography layout.
- Host Frame Player now generates Gradient, Plasma, and Orbit frames with
  precomputed lookup tables and factored column/row terms instead of per-pixel
  `Math.sin`, `Math.cos`, `Math.atan2`, and `Math.hypot` calls. Gradient
  combines cached column/row sin and cos values through angle-addition
  identities; Plasma replaces the distance and color sine calls with a
  4096-entry sine table, factors the `(u + v) * 9.0` sine term, and uses
  `Math.sqrt` with cached per-column `dx²`; Orbit uses a 2048-step atan table
  with quadrant handling, 2048-step red/green/blue distance tables with linear
  interpolation and endpoint clamping, cached `dx²`, and sin/cos table lookups
  for the sweep. Column scratch arrays are reallocated only when the host frame
  size changes, and the 32-byte Toy ABI, runtime imports, and MoonBit drawing
  path are unchanged. A 240×135 Chromium benchmark over 90 frames reduced
  average generation from 3.47 → 0.58 ms (Gradient), 10.71 → 1.53 ms (Plasma),
  and 10.04 → 2.13 ms (Orbit). Across 160×90, 240×135, 320×180, and eight
  timestamps, Gradient produced 0 differing channel bytes, while Plasma and
  Orbit differed by at most 1 channel byte on some pixels. Browser smoke adds a
  320×180 pattern gate that selects each pattern, waits for 12 fresh samples,
  requires the selected pattern and size, advancing frame count and runtime
  ticks, average generation below 12 ms, and average generation/upload below 25
  ms, then restores Gradient; local averages were Gradient 1.42/2.92 ms,
  Plasma 3.08/5.08 ms, and Orbit 2.33/3.50 ms. The current thirteen-entry
  cleanup build totals 5,223,514 B across 129 files, with a 44,134 B showcase
  index and a 90,577 B 390×844 home shell. Host Frame Player repackages at
  31,260 B (`289ab3e9…`,
  +969 B over 30,291 B) while the other twelve Toys repackage byte-identically
  across two runs. No MoonBit package symbol, `.mbti`, showcase URL, state key,
  or Toy ABI changed; root `README.md` remains untouched.
- Host frame uploads now take a full-chunk fast path in all three Toy bridges
  (`examples/frame_player`, `examples/video_player`,
  `examples/image_playground`): `runtime_frame_chunk` validates the byte offset
  once (`0 <= offset <= length - 32`) and writes the eight little-endian words
  through unchecked `FixedArray` stores, while partial tail and out-of-range
  offsets keep the existing guarded per-byte fallback. The shared Canvas2D host
  `rgba_word` reads four RGBA bytes through `Bytes::unsafe_read_uint32_le`, and
  `p5.Image`'s internal digest loop uses `FixedArray::unsafe_get`. The 32-byte
  Toy ABI, import list, and partial-tail semantics are unchanged. A controlled
  320×180 Chromium benchmark against the pre-change build lowered the
  chunk-only upload loop (7,200 calls) from 0.645 → 0.410 ms median (about 36%),
  begin + chunks + end from 1.145 → 0.915 ms (about 20%), and the full frame
  with a cache-miss draw from 1.835 → 1.605 ms; cache-miss draw alone moved
  0.705 → 0.685 ms median and `runtime_frame_end` 0.515 → 0.500 ms. A 4-way
  digest unroll was measured and reverted because `runtime_frame_end` stayed
  at 0.50 ms while the unrolled build grew by 2,534 B across the 13 Toys.
  Browser smoke now gates a 31×2 partial-tail frame, a 24×2 exact
  `length - 32` boundary frame, and negative/out-of-range chunk offsets that
  must not alter pixels in all three Toys; the digest test now asserts both
  halves of the 64-bit value (`0xB5D3_AB59_5734_A87D`). The current
  thirteen-entry cleanup build totals 5,223,514 B across 129 files, with a
  44,134 B showcase index and a 90,577 B 390×844 home shell. Host Frame Player
  repackages at 31,343 B
  (`7cad80e3…`, +83 B), Video Player at 68,209 B (+77 B), and Image Playground
  at 58,043 B (+81 B) while all 13 Toy packages were byte-identical across two
  runs. `moon fmt --check`, `moon check`, native/wasm-gc tests (278/279),
  browser smoke (13 entries), accessibility smoke, performance smoke, link
  smoke, and memory smoke pass. No MoonBit package symbol, `.mbti`, showcase
  URL, state key, or Toy ABI changed; root `README.md` remains untouched.
- All thirteen entries now expose a visible pause/play control.
  Moon Runner, Star Merge, Meteor Break, Moon Snake, and Platformer Lab wrap
  `#game-hint` and a `#motion-toggle` `<button>` in a `.hint-row`; Typography
  Playground adds the same control as the first `.controls` child. The shared
  runtime's existing `[data-motion-toggle]` handler is unchanged, and existing
  `#play-toggle` controls on Frame Player, Video Player, and Audio Reactive
  Visualizer keep working. `aria-describedby` descriptions mention the button,
  and Moon Runner distinguishes in-game `P`/`Escape` pause from the canvas-loop
  control. Compact landscape and the mobile/coarse/short-landscape 44×44 rules
  cover the new button. Accessibility smoke now requires the visible control on
  every entry, checks the initial
  `播放`/`aria-pressed="false"` state, clicks it to verify resume (`paused ===
  false`, 18–19 recorded ticks per 300 ms across all thirteen entries, video
  resuming where present), and clicks again to verify pause (zero tick delta,
  static canvas, `播放`/`aria-pressed="false"`, video paused); axe
  serious/critical=0 across home and 13 entries. Browser smoke now subtracts
  vertical padding and border before counting hint lines, reporting Moon Runner
  and Platformer Lab as two lines and Star Merge, Meteor Break, and Moon Snake
  as one line at 390 px; Typography Playground has ten controls and scrolls to
  1,217 px at 390×844, 1,261 px at 320×667, 1,168 px at 568×320, and 1,001 px
  at 844×390 (720 px at 1280×720, 701 px at 1280×560) without horizontal
  overflow. Home readability still measures 50 visible targets with zero
  undersized targets.
- Seven entry stylesheets now enforce a 44×44 touch-target minimum under
  mobile widths (`max-width: 760px`), coarse pointers, and short landscape
  (`(orientation: landscape) and (max-width: 960px) and (max-height: 480px)`).
  `creative_canvas/style.css` enlarges `.motion-toggle`; frame, image,
  typography, audio, and video stylesheets enlarge ranges, selects, and
  `.button`; P5 enlarges `.demo-button` and `.button`; the video loop checkbox
  keeps its 24×24 native visual while its `.control-loop` label supplies a
  44×44 hit area. Desktop fine-pointer controls keep compact 24–36 px heights
  and the 24×24 floor. Browser smoke adds an 844×390 entry-chrome viewport,
  applies 44×44 floors on mobile, compact, short-landscape, and coarse-pointer
  views (measuring checkbox targets through the wrapping label), and adds a
  1024×768 coarse-pointer context across all thirteen entries. The 2026-12-21
  run measured every visible enabled creative control at 44×44 or larger
  across 390×844, 320×667, 568×320, 844×390, and the coarse tablet, with
  Typography Playground scroll heights of 1,165 px at 390×844, 1,209 px at
  320×667, 1,116 px at 568×320, and 949 px at 844×390 without horizontal
  overflow.
- The touch-target rules are staged into eight entry stylesheets (195–277 B per
  source; `creative_canvas/style.css` is staged for Generative Orbit and
  Particle Type). The current thirteen-entry cleanup build totals 5,223,514 B
  across 129 files, with a 90,577 B 390×844 mobile home shell across 3 requests
  and a 44,134 B showcase index.
  All thirteen Toys repackaged reproducibly; ZIPs span 30,115–218,550 B. Five
  game ZIPs stayed byte-identical, while eight creative ZIPs grew 52–60 B:
  Generative Orbit 33,179 B (`1e9f599b…`), Particle Type 33,478 B
  (`98538e22…`), P5 Playground 46,132 B (`da993afe…`), Host Frame Player
  30,115 B (`a3a01e2e…`), Video Player 67,631 B (`4cb758be…`), Image
  Playground 57,962 B (`49d71b1c…`), Typography Playground 44,603 B
  (`52ccd46f…`), and Audio Reactive Visualizer 218,550 B (`6ad602c1…`).
  Browser smoke (13 entries, the coarse-pointer loop, and the real Bilibili
  Typography host), accessibility smoke (axe serious/critical=0), performance
  smoke (local averages 59.9–60 fps), link smoke (14 pages, 13 local links, 14
  GitHub README pictures, 14 Mooncakes images, 27 poster candidates),
  `package-all-toys.mjs`, `moon fmt --check`, and `moon check` pass. No
  screenshot, poster, WebP, MoonBit package symbol, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- All thirteen entry pages now render the `可玩示例`/`创意示例` category subtitle
  at 12 px instead of 11 px, matching the 12 px readable-label floor; browser
  smoke and accessibility smoke now reject subtitles below 12 px rather than
  11 px. The home frame `全屏试玩` and `在独立标签页打开` links gain a 24 px
  minimum height through inline-flex, while the 44 px mobile floor remains.
  Browser smoke adds an `inspectHomeReadability` gate requiring every visible
  enabled link, button, input, select, textarea, or tabbable element to measure
  at least 24×24 and every visible text node outside `aria-hidden` decorations
  and `.sr-only` to render at 12 px or larger across 1280×720, the 1440–390
  responsive widths, 390×844, 320×667, 568×320, and 844×390. The 2026-12-21
  run measured 50 visible home targets at 1280×720 with zero undersized targets
  or small text, both frame links at 24 px, and a 12 px category subtitle on all
  thirteen entries with headers still 48 px at desktop and 42.7–61.2 px across
  mobile, compact, and landscape.
- Refreshed the fourteen screenshots and eighteen responsive poster WebP variants
  after the subtitle and link changes. Current totals are 128,832 B for nine
  640w posters, 226,504 B for 960w, 329,284 B for full-size poster WebPs,
  2,473,745 B for the nine poster PNGs, 847,504 B for all fourteen README WebPs
  (86% smaller than the 5,886,771 B PNG originals), and 441,416 B for
  `showcase.webp` (down from 2,798,033 B PNG); the cleanup `_site` totals
  5,223,514 B across 129 files, with a 44,134 B showcase index and a 90,577 B
  mobile home shell across 3 requests (44,134 B documents, 33,200 B stylesheets,
  13,243 B scripts). All thirteen Toys repackaged reproducibly with two byte-identical
  runs; the entry stylesheet change produced Moon Runner 41,511 B
  (`4228b9be…`), Star Merge 34,961 B (`0006e509…`), Meteor Break 36,191 B
  (`5ba4584a…`), Moon Snake 34,991 B (`b8c67755…`), Platformer Lab 37,065 B
  (`a8c96c88…`), Generative Orbit
  33,127 B (`60d18e6e…`), Particle Type 33,426 B (`cfe90230…`), P5 Playground
  46,078 B (`8a70ea92…`), Host Frame Player 30,057 B (`59cc3586…`), Video
  Player 67,571 B (`425d183e…`), Image Playground 57,906 B (`bd8160a3…`),
  Typography Playground 44,546 B (`fe68de79…`), and Audio Reactive Visualizer
  218,495 B (`de251e34…`). Browser smoke (13 entries plus the real Typography
  host), accessibility smoke (axe serious/critical=0), performance smoke (local
  averages 59.8–60 fps), link smoke (14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, 27 poster candidates),
  `moon fmt --check`, and `moon check` pass. No MoonBit package symbol, `.mbti`,
  showcase URL, state key, or Toy ABI changed.
- All thirteen entry pages now share a visible dark grid/glow chrome instead of
  screen-reader-only headings and footers, while preserving each entry's accent
  palette. Each `page-header` shows the
  favicon mark, `Mo Creative`, the `可玩示例`/`创意示例` category line, and the
  `h1` title; `page-footer` stays visible outside short landscape. Header,
  footer, and stage use the same width constraint, so a baseline probe to the
  2026-12-20 build moved the header from 0 to 48 px at 1280×720 (41.6–61.2 px
  across mobile, compact, and landscape) and the `h1` from a 1×1 sr-only box to
  visible 25 px desktop / 18 px mobile / 17 px landscape text. At 1280×720
  header/stage/footer widths align at 995.5 px for games and 1260 px for demos,
  narrowing together at 1280×560. Six control panels move to right-side cards at 861 px and
  wider and stack below the canvas at 860 px and narrower with zero overlap;
  desktop demo canvases normalize to 900×505 px. Typography Playground's
  desktop scroll height drops from 895 to 720 px while its stacked mobile card
  remains scrollable at 1,045 px (390×844) and 1,089 px (320×667) without
  horizontal overflow. Worst game canvas tops improve from 453 to 300–309 px
  at 390×844 and from 336–349 to 230–248 px at 320×667, and Audio Reactive
  Visualizer grows from 255×143 to 371×208 px with 208 px visible at 568×320.
  Visible controls, host labels, status lines, hints, buttons, selects, inputs,
  textareas, and footers use a 12 px minimum (Generative Orbit and Particle
  Type hints go from 11 to 12 px), host labels use 12–13 px, and 24×24 targets
  remain across all five viewports.
- After the chrome and panel layout changes, the fourteen committed screenshots
  and eighteen responsive poster WebP variants were regenerated. Current totals
  are 128,832 B for the nine 640w posters, 226,504 B for 960w, 329,284 B for
  1280w, 847,504 B for all fourteen README WebPs (86% smaller than the
  5,886,771 B PNG originals), and
  441,416 B for the full-page showcase WebP (down from 2,798,033 B PNG); the
  cleanup `_site` directory totals 5,223,514 B across 129 files with a 44,134 B
  showcase index and a 90,577 B mobile home shell across 3 requests. All
  thirteen Toys repackaged reproducibly with two
  byte-identical runs; the six panel-bearing ZIPs changed with the panel and
  `--stage-width` CSS to P5 Playground 46,078 B (`5fbad8cf…`), Host Frame
  Player 30,059 B (`ed0dfb80…`), Video Player 67,570 B (`8f2b8fdd…`), Image
  Playground 57,906 B (`93af7b51…`), Typography Playground 44,550 B
  (`803d5337…`), and Audio Reactive Visualizer 218,496 B (`c44af1f4…`); the
  seven remaining game/sketch ZIPs stayed byte-identical.
  `moon fmt --check` and `moon check` pass. No
  MoonBit package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Video Player now uploads 320×180 RGBA frames by viewing the Canvas2D
  `ImageData` buffer as a `Uint32Array` and passing eight little-endian words
  per `runtime_frame_chunk` call, replacing the per-byte `packWord` loop for
  full chunks and padding the final partial chunk. `window.__videoPlayerPerfStats`
  records sample count plus capture, upload, commit, and total timings; browser
  smoke fails above a 25 ms average total during the initial frame and playback,
  requires playback to advance `frameCount`, and sends a 31×2 synthetic frame
  through the typed-word sequence to verify exact RGBA channel order and tail
  padding. A local headless Chromium microbenchmark measured the 320×180 full
  upload median at 1.24 ms before and 1.13 ms after (about 9% lower), with the
  7,200-call chunk loop at 0.71 ms before and 0.62 ms after (about 13% lower).
  Updated `docs/performance.md`, `docs/video.md`, and the example README. No
  MoonBit package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed.
- `createWebmRecorder` now removes recorder listeners and stops capture stream
  tracks on every terminal stop path. Normal completion and empty-output
  failure previously settled `stop()` while leaving the canvas capture stream
  active and reusing it for the next recording; all terminal paths now tear
  down the recorder so subsequent `start()` calls allocate a fresh
  `captureStream(fps)` stream and `MediaRecorder`. Browser smoke's fake
  recorder probe creates distinct tracks per capture call and asserts one
  post-stop track stop, a second `captureStream` call with a new recorder and
  stream on restart, and empty-output rejection without download followed by a
  clean retry. Updated `docs/video.md`, `docs/performance.md`, and
  `docs/compatibility.md`. No MoonBit package symbol, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- The showcase hero guard now unloads the iframe when a desktop viewport
  resizes back into the guarded mobile or coarse-pointer state, removing `src`,
  `is-hero-loaded`, and `aria-busy` and resetting activation state instead of
  leaving a loaded wasm demo animating behind the inert overlay. Browser smoke's
  390 → 1280 → 390 resize round trip asserts the source and loaded marker are
  cleared after the guard returns, alongside the existing scroll, hit-target,
  and inert checks. No MoonBit package symbol, `.mbti`, showcase URL, state
  key, or Toy ABI changed.
- Shared Canvas2D image uploads again bind the fixed eight-word `image_chunk`
  signature for full chunks, with a word-list fallback only for the final
  partial chunk. Full-chunk calls therefore avoid a rest-parameter array and
  ignore extra words beyond the eighth argument so they cannot overwrite the
  next chunk. Images larger than the 32 MiB cache budget but within the 64 MiB
  host limit use one transient staging entry instead of violating persistent
  cache bounds; recycled staging buffers are cleared before reuse so partial
  chunks retain blank-buffer semantics. `BrowserCanvasSurface::draw_image`
  releases transient handles through the additive `release_image` runtime
  import (`host_release_image`), preserving `end_image` disposal semantics
  while cached handles stay owned by the digest LRU cache. Browser smoke adds
  probes for a ninth chunk word, oversized cache bypass, stale free-list
  reuse, transient-release retention, and `end_image` disposal. A local
  browser microbenchmark of 28,800 calls did not isolate a stable throughput
  gain from the fixed signature, so no performance improvement is claimed. No
  MoonBit package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Browser host export and runtime input handling now fail closed on invalid
  transitions and values. `createWebmRecorder` clamps finite `fps` to `1..120`
  and falls back to `30` for non-finite values; `stop()` rejects when
  `recorder.stop()` throws, treats `MediaRecorder` errors as failed recordings
  without downloading partial chunks, and `dispose()` is idempotent and
  terminal—removing recorder listeners and capture tracks, rejecting pending
  `stop()` promises, and suppressing queued final events so `pagehide` cannot
  trigger a partial WebM download or leave a promise unsettled. The shared
  Canvas2D runtime ignores invalid Unicode scalar values in `text_append`,
  normalizes non-finite color channels to `0` instead of retaining stale
  Canvas2D fill styles, uses the `1px` fallback for non-finite font sizes,
  requires finite positive geometry for `draw_image`, and returns `null` from
  `localPoint` for zero, negative, or non-finite canvas rectangles or client
  coordinates so invalid pointerdowns are not captured and `NaN` is not
  forwarded to MoonBit. `window.__moCreativeRuntime.localPoint` exposes the
  mapping probe. Browser smoke adds deterministic fake-`MediaRecorder` probes
  for normal stop/download, repeated recording chunk reset, fps clamping,
  error/stop-throw recovery, disposal during active and pending stops, and
  unsupported states, plus shared-runtime text, color, tint, `draw_image`, and
  pointer-boundary probes. No MoonBit package symbol, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- `loadImageRgba` now applies an 8 MiB compressed-image budget before decoding
  and preserves the fetched Content-Type on the decoded Blob. Existing callers
  that need larger compressed images must pass `maxImageBytes` explicitly; the
  64 MiB decoded RGBA bound, `loadImageRgba:` error prefix, and returned
  `{ width, height, rgba, sourceType }` shape are unchanged. Audio fixture
  failures now publish stable `fixtureErrorCode` values and record decoded or
  streamed byte counts when available; HTTP and decode failures keep the
  running oscillator/noise signal or synthetic fallback instead of partially
  replacing the observation.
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
- The shared runtime supports compact state publishing, exposes reduced motion
  to MoonBit, and can freeze presentation clocks under reduced motion for pages
  that opt in. Existing showcase URLs, ids, titles, and lifecycle behavior
  remain unchanged.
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
  dispatches both rejected pointerdown variants on every entry canvas and
  checks they are not consumed.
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
  390 px. The playable section copy now correctly says five games and introduces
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
  visible input, select, and button on all thirteen entries.
- Mobile game hints now use a 12 px minimum size, at least 1.5 line height, and
  normal wrapping instead of a 10 px no-wrap label. At 390 px the Star Merge,
  Meteor Break, and Moon Snake hints fit on one line while Moon Runner and
  Platformer Lab wrap to two lines beside or above the motion toggle without
  horizontal overflow. Browser smoke checks the font size, line height, element
  scroll width, and document width for all five game entries.
- At 360 px and below, the home navigation uses a 13 px label with tighter
  spacing and the hero copy uses compact padding and line spacing. At 320×667
  the five nav links now fit in two rows instead of three, keep their 44 px
  targets and full-width visibility, and expose 79 px of the guarded hero demo
  above the fold instead of none. Browser smoke gates the row count, target
  height, overflow, visible hero area, and guard state at that viewport.
- All thirteen entry pages now have an explicit 320×667 layout gate. Browser
  smoke requires no horizontal page overflow, a canvas of at least 280×160 with
  at least 160 px visible above the fold, visible inputs/selects/buttons at the
  24×24 floor, and the five game hints at a 12 px minimum with healthy line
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
  in addition to the thirteen entry pages.
- `npm run links` checks every local link and page anchor across the home page
  and thirteen entries, writes `artifacts/link-smoke.json`, and runs in the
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

### Fixed

- Shared Canvas2D ambient score and cue playback now follow visibility and
  bfcache lifecycle state. The runtime tracks `pageHideSuspended` beside
  `pageHidden` and treats `pageHidden || pageHideSuspended` as
  lifecycle-hidden. Hidden `visibilitychange` and `pagehide` stop the score
  interval, reset `scoreNextTime = 0`, and suspend a running `AudioContext`
  while preserving `scoreState.started`, `scoreStep`, the one score bus/master,
  and its three drones; visible `visibilitychange` and persisted `pageshow`
  resume only when the score was already started and lifecycle is not hidden,
  restoring the suspended context and exactly one interval without duplicating
  contexts, graphs, drones, or timers. Persisted `pageshow` while
  `document.hidden` remains true stays suspended until a later visible
  `visibilitychange`; non-persisted `pagehide` stops/suspends audio and aborts
  lifecycle listeners so synthetic later events cannot resume. The first
  `pointerdown`/`keydown` autoplay policy remains, with those listeners attached
  to `lifecycleController.signal`; finite `music_level` remains clamped to 0–1
  with default 0.4, and muted or non-positive level keeps `level`/`gain` at 0
  while the timer may stay active. `play_sound`/`playCue` no-ops while
  lifecycle-hidden and `ensureAudio` never creates or resumes a context while
  hidden. `window.__moCreativeScore` keeps its exact `kind`, `started`, `gain`,
  and `level` fields, and the additive example-local diagnostic
  `window.__moCreativeScoreLifecycle` publishes `pageHidden`,
  `pageHideSuspended`, `hidden`, `timerActive`, `contextState`, and `started`.
  The deterministic Moon Runner fake-context/timer/visibility probe recorded
  one context, one audio master, three drones, four `resume` and four `suspend`
  calls, four interval creates/clears with zero active intervals at final
  `pagehide`, 17 oscillator nodes (three drones plus 14 tones), 23 gain nodes,
  four filters, three buffer nodes, 161 runtime ticks, and 0.8 level/gain;
  hidden scheduling stayed frozen at 49 ticks / 0.515 context time over 260 ms
  and persisted `pagehide` froze at 65 ticks / 0.776, hidden `play_sound(2)`
  changed resume, suspend, oscillator, and tone counts by 0, mute kept the
  timer active with a 0.0001 bus target and zero new tones, persisted
  hide/show restored scheduling to 82 ticks / nine tones with no duplicate
  graph, and non-persisted `pagehide` left zero active intervals and no
  resume on a later synthetic `pageshow`. Audio, timer, and visibility mocks
  were restored with zero page or console errors.
- Browser smoke adds deterministic coverage for the optional host tools from
  #61/#68/#71 on fresh pages. The shared host ABI probe on Moon Runner records
  one fake context and audio master for a kind-2 cue (three tones), verifies a
  suspended visible context resumes for a second cue (six total tones, two
  resume and one suspend call), and exercises direct `storage_get`/
  `storage_set`: key 918273645 stores raw `"42"` at
  `moCreative:__moonRunnerState:918273645`, reads 42, returns fallback 271828
  for missing, `NaN`, `Infinity`, and blocked reads, does not throw on blocked
  writes, restores descriptor functions, and still reads the original 42. The
  Moon Runner page-tool probe injects a route-intercepted command deck and
  Fullscreen toggle, seeds a published `title` screen, proxies all nine
  packaged WebAssembly exports (eight runtime functions plus `memory`) with a
  smoke-only `runtime_command` returning 1, and records title deck buttons
  `开始试炼`/`始终`/`禁用`, planning button hidden, two suppressed
  hidden/disabled clicks (commands 0), accepted commands `[7, 9, 8]` through
  three deck invocations, Enter moving title → planning through the runtime
  publishers with visible `迎战`/`始终`/`禁用`, Fullscreen toggling request/exit
  once each with two `fullscreenchange` syncs and labels
  `全屏`/`aria-pressed="false"` ↔ `退出全屏`/`aria-pressed="true"`, unsupported
  Fullscreen hiding the toggle while the runtime stays running, and descriptor
  restoration with zero page or console errors. `play_sound` kind-2 cue,
  storage, and deck/fullscreen behavior therefore have deterministic probes in
  addition to the existing local-date, viewport, reduced-motion, Frame/Video
  lifecycle, and accessibility gates. Validation passed `node --check` for both
  JavaScript files, `git diff --check`, `moon fmt --check`, `moon check`,
  `moon doc`, root tests 270/270 native and 276/276 wasm-gc, `p5` 123/123 on
  both targets, `examples/browser_canvas` 6/6 wasm-gc,
  `examples/p5_playground/sketch` 8/8 on both targets, the full native and
  wasm-gc package matrix, two reproducible `npm run package:toys` runs, and
  `npm run smoke` (13 entries plus coarse-pointer and real Typography host),
  `npm run a11y` (home desktop/mobile/landscape plus 13 entries with axe
  serious/critical=0), `npm run perf` (13 entries at 60 fps, p95 16.7–16.8 ms,
  0 B wasm growth), `npm run links` (14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, 27 poster candidates), and
  `npm run memory` (native soak peaks 2.50/2.75/66.75/3.75 MiB and 13/13 wasm
  modules). The rebuilt `_site` totals 5,244,912 B across 129 files (+21,398 B
  over the 5,223,514 B post-#65 baseline, 13 staged `runtime.js` copies growing
  58,523 → 60,169 B); the showcase index stays 44,134 B and the mobile home
  shell stays 90,577 B across three requests (44,134 documents, 33,200
  stylesheets, 13,243 scripts). All 13 ZIPs are byte-identical across two
  packaging runs and total 794,504 B (+3,835 B over the 790,669 B baseline;
  every archive grows 295 B and changes hash). No showcase URL,
  lifecycle/game-state key, MoonBit package symbol or `.mbti`, or Toy
  import/export changed; root `README.md` remains
  untouched.
- Frame Player now honors the host visibility lifecycle. `visibilitychange`
  hidden resets `lastFrameNow = -1` and `lastUploadMs = 0`, aborts an active
  WebM recording through the existing recorder disposal path, restores the
  `录制 WebM` label and its capability-based disabled state, marks
  `exportInterrupted`,
  and shows `页面隐藏或卸载，WebM 录制已中止` with `data-state="limited"` only
  when a recording was active; it leaves MoonBit `playing` and
  `resumeAfterMotion` unchanged. Visible restore clears visibility suspension,
  resets timestamps, refreshes export controls from `exportSupport`, preserves
  the interrupted status once before clearing the flag, and resumes frames only
  while playback intent remains active and reduced motion has not paused it, so
  a user-paused player stays paused. `pagehide` sets `pageHideSuspended`,
  refreshes `visibilityHidden`, resets timestamps, and aborts an active
  recording without overwriting or duplicating a visibility interruption; a
  persisted `pageshow` clears `pageHideSuspended`, refreshes visibility and
  timestamps, preserves the interrupted status once, and allows a fresh
  recorder and capture stream. `hostFrame` and `renderHostFrame` refuse uploads
  and `runtime_tick` while lifecycle-hidden, and timestamp resets make the
  first visible frame advance zero time instead of the capped 250 ms gap.
  Additive example-local diagnostics are published at
  `window.__framePlayerLifecycle` with `visibilityHidden`,
  `pageHideSuspended`, `lifecycleHidden`, `exportInterrupted`, and `playing`;
  the shared `window.__framePlayerState` string, MoonBit APIs, `.mbti`,
  showcase URL, and Toy imports/exports are unchanged. Browser smoke adds
  `results["frame-player"].frameVisibilityLifecycle` on a fresh page with a
  fake VP9 `MediaRecorder` installed before load: playing remained at 8 frames
  / 8 perf samples / 17 runtime ticks over 260 ms hidden, then resumed to 9 /
  9 / 19; user pause stayed frozen at 12 / 12 / 26 across hidden and visible;
  hidden recording disposal produced one stop call, ended capture tracks, zero
  downloads, restored `录制 WebM`, and a `limited` interruption while frames
  stayed at 16 / 16 / 36, then visible restore resumed to 17 / 17 / 38, kept
  the interruption text, and a second fresh recorder downloaded
  `host-frame-player.webm`; idle hide/show froze at 21 / 21 / 49, resumed to 22
  / 22 / 51, retained no stale interrupted text, and restored the capability
  summary, with restored visibility descriptors and zero page errors. The
  current thirteen-entry cleanup build totals 5,223,514 B across 129 files,
  with a 44,134 B showcase index and a 90,577 B 390×844 mobile home shell
  across 3 requests (44,134 B documents, 33,200 B stylesheets, 13,243 B
  scripts). All 13 ZIPs are reproducible across two `npm run package:toys` runs,
  totaling 790,669 B; Host Frame Player repackages at 36,900 B (SHA-256
  `219ba8626f229560aa7a6de924b3a9d5ffdfa9ad6d3ae225d72e6ca2d063b7e3`), while
  the other 12 ZIPs remain byte-identical. Validation passes `node --check` for
  both JavaScript files, `git diff --check`, `moon fmt --check`, `moon check`,
  root tests 285/285 native and 286/286 wasm-gc, Frame sketch 4/4 on both
  targets, the full native/wasm-gc package matrix (`p5` 123/123,
  `browser_canvas` wasm-gc 1/1), browser smoke (13 entries, coarse-pointer,
  real Bilibili Typography host), accessibility smoke (home desktop/mobile/
  landscape plus 13 entries, axe serious/critical=0), performance smoke (13
  entries, all 60 fps with 16.7–16.8 ms p95 and 16.8 ms max; Host Frame Player
  60 fps / 16.8 ms p95 / 16.8 ms max, zero linear memory growth), link smoke
  (14 pages, 13 local links, 14 GitHub README pictures, 14 Mooncakes README
  images, 27 poster candidates), and memory smoke (native peaks
  2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules audited).
  Updated `CHANGELOG.md`, `docs/video.md`, `docs/performance.md`,
  `docs/compatibility.md`, `docs/roadmap.md`, `README.mbt.md`, and
  `examples/frame_player/README.md`; root `README.md` remains untouched.
- The showcase home hero now has the same 12-second load timeout and recovery
  contract as poster runs for both guarded activation and desktop immediate
  loads. On timeout it marks the load as errored, clears `aria-busy`, appends
  one `.run-loading.is-error` overlay inside `.hero-demo-frame` with an
  assertive `互动演示载入超时` alert and a focused `重试` button labeled
  `重试载入互动演示`, keeps guard mode intact, and does not add
  `is-hero-loaded` or `is-interactive`. Retrying increments the retry count,
  requests the original hero source with `retry=N`, marks `aria-busy="true"`,
  switches the overlay to a polite `正在载入互动演示…` status, and restarts the
  timer; the load event clears the timer and overlay, restores the activation
  label, completes guarded activation with focus on the iframe, and returns
  desktop retry focus to the iframe. Closing or deactivating clears the timer
  and overlay, resets the retry count and label, removes `src` and all loaded,
  interactive, and busy markers, restores `inert` and focus to the activation
  guard; guard-mode changes reset timer and overlay state, desktop entry
  requests the hero immediately from the exact initial source, and guarded
  entry unloads it. A late load clears the alert normally and load events with
  no `src` are ignored. Hero-specific CSS reuses `.run-loading`, `.is-error`,
  and `.run-retry` with a 1 px inset, 19 px radius, z-index 4 above the close
  control, 14 px status/error text, 3 px focus-visible outline, and a 66×44 px
  retry target that meets the 44 px mobile/compact/landscape and 24 px desktop
  floors while fitting without overflow at 1280×720, 390×844, 320×667,
  568×320, and 844×390. Browser smoke adds `results.home.heroRecovery`: a held
  first request and a simulated 13-second clock produce the alert with focused
  66×44 retry, no busy/loaded/interactive markers, intact mobile guard, and
  1 px inset/19 px radius/z-index 4/14 px text/3 px outline geometry; retrying
  issues the initial source then `?retry=1` (two requests), clears the overlay,
  restores focus and interaction, and deactivation restores the guard and
  clears `src`; the 390 → 1280 → 390 mode-change path requests a fresh exact
  source and then unloads it, desktop initial/retry and late-load paths clear
  the alert with focus, and all probes report zero page errors. The current
  thirteen-entry cleanup build totals 5,223,514 B across 129 files; the showcase
  index is
  44,134 B, and the 390×844 mobile home shell is 90,577 B across 3 requests
  (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts), with zero
  guarded-hero requests and the 128,832 B scrolled 640w WebP poster payload.
  All 13 Toys remain byte-identical across two `npm run package:toys` runs,
  totaling 790,669 B with unchanged Toy imports/exports and package reports.
  `node --check` passes for `showcase/showcase.js`,
  `scripts/browser-smoke.mjs`, and `scripts/build-showcase.mjs`; `git diff
  --check`, `moon fmt --check`, `moon check`, and `moon doc` pass; root tests
  pass 285/285 native and 286/286 wasm-gc, `p5` passes 123/123 on both targets,
  and the full native/wasm-gc package matrix passes; browser smoke passes 13
  entries plus the coarse-pointer loop and Typography host; accessibility
  smoke passes the home at desktop/mobile/landscape and 13 entries with axe
  serious/critical=0; performance smoke passes 13 entries at 60 fps with
  16.7–16.8 ms p95 and 0 B wasm growth; link smoke passes 14 pages, 13 local
  links, 14 GitHub README pictures, 14 Mooncakes README images, and 27 poster
  candidates; memory smoke passes native peaks of 2.50 / 2.75 / 66.75 / 3.75
  MiB and audits 13/13 wasm modules. Updated `docs/accessibility.md`,
  `docs/roadmap.md`, `docs/performance.md`, and `README.mbt.md`; no public
  MoonBit package symbol, `.mbti`, showcase URL, lifecycle state key, or Toy
  import/export changed, and root `README.md` remains untouched.
- Clearing a live `prefers-reduced-motion` preference now auto-resumes only
  motion that the preference paused, instead of leaving shared pages stopped.
  Previously the shared runtime stopped its rAF loop on reduce changes but did
  not record why it paused, so clearing reduce kept `__moCreativeMotion` at
  `{ reduced: false, paused: true }`, the button at `播放`, and ticks frozen;
  Host Frame Player also kept MoonBit `runtime_is_playing()` at `0`, while P5,
  Image, and Typography Playgrounds published stale `reducedMotion: false`
  under reduce and P5 published a stale `paused: false`. The runtime now tracks
  a preference-caused pause: a live reduce transition pauses running motion,
  clearing auto-resumes only that pause, explicit user pauses survive reduce and
  clear, explicit playback under reduce continues after clear, and pages that
  start under reduce stay paused after clear. Host Frame Player mirrors the
  contract by toggling `runtime_is_playing()`, resetting host-frame timing, and
  refreshing startup reduced state; P5, Image, and Typography Playgrounds
  recompute `reducedMotion` from the live media query, and Audio Reactive
  Visualizer continues to update its pause/reduced snapshots. Browser smoke
  adds `sharedMotionRecovery` for the twelve entries except Video Player:
  no-preference startup → live reduce freeze (ticks frozen,
  Host Frame Player frames frozen with `runtime_is_playing() = 0`) →
  auto-resume on clear → explicit resume under reduce surviving clear →
  explicit pause frozen → reduce/clear preserving the user pause → zero page
  errors; the existing `videoReducedMotion` probe still passes. The shared
  runtime fix adds 13 × 354 B `runtime.js` copies plus 776 B across four Toy
  bridges; the current thirteen-entry cleanup build totals 5,223,514 B across
  129 files, with a 44,134 B showcase index and a 90,577 B 390×844 home shell
  across 3 requests. All thirteen Toys repackage
  reproducibly: Moon Runner 42,486 B (`09179085…`), Star Merge 35,974 B
  (`5ccc15a7…`), Meteor Break 37,274 B (`4409afb5…`), Moon Snake 35,988 B
  (`b8942968…`), Platformer Lab 38,084 B (`808ecb91…`), Generative Orbit
  33,840 B (`911d8a40…`), Particle
  Type 34,124 B (`5dc05b05…`), P5 Playground 46,807 B (`bd21552d…`), Host
  Frame Player 32,022 B (`84264299…`), Video Player 68,811 B
  (`b410de31…`), Image Playground 58,673 B (`8f0fc4d6…`), Typography Playground
  45,385 B (`21fbac5d…`), and Audio Reactive Visualizer 219,165 B
  (`ce32eb50…`); nine runtime-only packages grew 66 B and the four modified Toy
  bridges grew 79–141 B over re-zipping HEAD sources (975 B total).
  `node --check`, `moon fmt --check`, `moon check`, native tests (280/280),
  wasm-gc tests (281/281), browser smoke (13 entries), accessibility smoke
  (axe serious/critical=0 across the home and 13 entries), performance smoke
  (13 entries, 59.9–60 fps), link smoke, and memory smoke pass. Updated
  `docs/accessibility.md`, `docs/compatibility.md`, `docs/image.md`,
  `docs/audio.md`, `docs/roadmap.md`, and `README.mbt.md`. No MoonBit package
  symbol, `.mbti`, showcase URL, lifecycle state key, or Toy ABI changed; root
  `README.md` remains untouched.
- Video Player now follows live `prefers-reduced-motion: reduce` changes
  instead of reading the preference only at startup. Turning reduce on while
  the video is playing cancels the `requestVideoFrameCallback` chain and pauses
  the source `<video>`, shows the reduced-motion gate and limited status, and
  publishes `motionPaused`/`resumeAfterMotion`; uploads, perf samples, runtime
  ticks, and media time stay frozen. Explicit play under reduce resumes and
  hides the gate while `reducedMotion` stays true; clearing the preference
  auto-resumes playback only when the motion preference caused the pause,
  preserves a user pause, and resumes after a hidden lifecycle handoff once
  visible. Browser smoke adds `videoReducedMotion` with no-preference playback
  (9 frames/16 ticks) → live reduce freeze (10 frames, 10 perf samples, 18
  ticks, `currentTime` 0.4958 over 280 ms) → explicit resume under reduce
  (13 frames/24 ticks) → clear while playing (15 frames/30 ticks) → user
  pause/reduce/clear stays paused (19 frames/42 ticks) → auto-pause/auto-resume
  (23 frames/49 ticks) → hidden preference handoff frozen at 24 frames/51 ticks,
  visible under reduce still paused, then clear resumes (25 frames/53 ticks)
  with zero page errors. The current thirteen-entry cleanup build totals
  5,223,514 B across 129 files, with a 44,134 B showcase index and a 90,577 B
  390×844 home shell across 3 requests; Video Player
  repackages at 68,132 B (`f8bfe734…`, +501 B over 67,631 B) and the other
  twelve Toys stay byte-identical across two runs.
- Frame Player now cleans up WebM export lifecycle state on `pagehide` and
  persisted `pageshow` instead of leaving stale recording controls after
  bfcache. `pagehide` previously only called `webmRecorder?.dispose()`, so
  `webmRecording` stayed `true`, the button stayed `停止并下载 WebM`, and the
  status stayed `正在录制 WebM…` while the disposed recorder made the next click
  fail with `WebM 录制失败：WebM recorder has been disposed`. The host now
  disposes and nulls the active recorder, clears `webmRecording`, restores the
  `录制 WebM` label and capability-based disabled state, and reports
  `页面隐藏或卸载，WebM 录制已中止` (`data-state="limited"`) when a recording
  was interrupted. Persisted `pageshow` resets `lastFrameNow`/`lastUploadMs`,
  refreshes export controls, keeps the interrupted message, and clears the
  interruption flag so a restart creates a fresh recorder and capture stream;
  idle hide/show returns the capability summary without a stale interruption
  message. Browser smoke adds `frameExportLifecycle` with a fake VP9
  `MediaRecorder` installed before load: `pagehide` must stop the fake recorder
  once, end its capture track, and download nothing; frame count/runtime ticks
  must stay frozen for 260 ms and then resume (14 → 16 frames, 29 → 32 ticks in
  the 2026-12-21 run); restart must use a fresh stream; stopping must download
  `host-frame-player.webm` (`WebM 已下载 (4 bytes, video/webm;codecs=vp9)`); and
  idle hide/show must restore the capability summary with zero page errors. The
  current thirteen-entry cleanup build totals 5,223,514 B across 129 files, with
  a 44,134 B showcase index and a 90,577 B 390×844 home shell across 3 requests;
  Host Frame Player repackages at 30,291 B
  (`b4a8bed7…`), and the other twelve Toys stay byte-identical across two
  runs. Browser smoke (13 entries), accessibility smoke (axe
  serious/critical=0), performance smoke, link smoke, `moon fmt --check`,
  `moon check`, and native/wasm-gc tests pass. Updated `docs/video.md`,
  `docs/performance.md`, `docs/roadmap.md`, `docs/compatibility.md`,
  `examples/frame_player/README.md`, and `README.mbt.md`. No MoonBit package
  symbol, `.mbti`, showcase URL, state key, or Toy ABI changed; root `README.md`
  remains untouched.
- Reduced-motion sessions had no in-page resume control on Moon Runner, Star
  Merge, Meteor Break, Moon Snake, Platformer Lab, and Typography Playground,
  and `docs/accessibility.md` still described Typography as having a visible
  paused control even though the button did not exist. All six now expose the
  visible button, and the accessibility doc, keyboard table, reduced-motion
  section, and limitations match the thirteen animated entries. Accessibility
  smoke now gates the control on every entry and clicks through resume and pause
  instead of only sampling a static canvas, and browser smoke's hint gate
  excludes padding/border so wrapped hints report their actual line count.
  Docs, screenshots, and `_site` were refreshed for the thirteen-entry cleanup:
  40 of 46 retained image files changed (13 PNG, 27 WebP; all four Image
  Playground files and Typography Playground's 640w/960w variants stayed
  unchanged), nine poster PNGs total 2,473,745 B, nine full-size poster WebPs
  329,284 B, 128,832 B for 640w, 226,504 B for 960w, 847,504 B for all fourteen
  README WebPs (86% smaller than the 5,886,771 B PNG originals), and
  `showcase.webp` 441,416 B (down from 2,798,033 B PNG). The current
  thirteen-entry cleanup build totals 5,223,514 B across 129 files, with a
  44,134 B showcase index and a 90,577 B 390×844 mobile home shell across 3
  requests (44,134 B documents, 33,200 B stylesheets, 13,243 B scripts). Six Toys
  repackaged with updated bytes and
  hashes: Moon Runner 41,882 B (`29789c22…`), Star Merge 35,328 B
  (`e27eaca4…`), Meteor Break 36,556 B (`f79eb8be…`), Moon Snake 35,357 B
  (`2fe0334a…`), Platformer Lab 37,441 B (`b13730e3…`), and Typography
  Playground 44,679 B (`5bb2249d…`); the other seven stay byte-identical:
  Generative Orbit 33,179 B (`1e9f599b…`),
  Particle Type 33,478 B (`98538e22…`), P5 Playground 46,132 B (`da993afe…`),
  Host Frame Player 30,115 B (`a3a01e2e…`), Video Player 67,631 B
  (`4cb758be…`), Image Playground 57,962 B (`49d71b1c…`), and Audio Reactive
  Visualizer 218,550 B (`6ad602c1…`). Browser smoke (13 entries, coarse-pointer
  loop, real Bilibili Typography host), accessibility smoke (axe
  serious/critical=0 across home and 13 entries), performance smoke (13
  entries, local averages 59.31–60 fps), link smoke (14 pages, 13 local links,
  14 GitHub README pictures, 14 Mooncakes images, 27 poster candidates),
  `package-all-toys.mjs`, `moon fmt --check`, and `moon check` pass. No MoonBit
  package symbol, `.mbti`, showcase URL, state key, or Toy ABI changed; root
  `README.md` remains untouched.
- Game restart controls now match the paths advertised on the entry pages.
  Platformer Lab's victory overlay says `R / TAP CENTER TO RUN AGAIN`, but the
  one-pointer adapter still mapped every middle-third press to jumping, so
  touch players could not restart after reaching the goal; a fresh middle-third
  press while `Won` now restarts without forwarding the held jump, and that
  tap's movement/release is ignored so the new run starts still. Side presses
  during victory do not restart. Moon Runner's `R` action had only restarted
  from `Attract` or `GameOver`, contradicting its in-page `R 重开` hint and the
  accessibility table; `Restart` now resets the run from any phase, including
  `Playing` and `Paused`. Tests cover center-tap restart/no-jump, side-tap
  non-restart, restart from an active run, and restart from pause. Platformer
  Lab (12 tests) and Moon Runner (11 tests) pass on native and wasm-gc;
  `moon fmt --check` and `moon check` pass. The current thirteen-entry cleanup
  build totals 5,223,514 B across 129 files, with a 44,134 B showcase index and
  a 90,577 B 390×844 home shell across 3 requests; Moon
  Runner repackages at 41,503 B (`b0071d46…`) and Platformer Lab at 37,076 B
  (`fbc9cec6…`), while the other eleven Toys stay byte-identical across two
  reproducible packaging runs. Browser smoke (13 entries, coarse-pointer
  targets, real Bilibili Typography host), accessibility smoke (axe
  serious/critical=0 across home and 13 entries), performance smoke (Platformer
  Lab 60 fps; local averages 59.5–60 fps), and link smoke (14 pages, 13 local
  links, 14 GitHub README pictures, 14 Mooncakes images, 27 poster candidates)
  pass. No screenshot, poster, WebP, public MoonBit symbol, `.mbti`, showcase
  URL, state key, or Toy ABI changed; root `README.md` remains untouched.
- Documentation now matches the current host ABI and staged showcase.
  `docs/image.md` and `examples/frame_player/README.md` use the live
  `runtime_frame_*` and `runtime_filter_*` export names instead of stale `toy_*`
  names, and the image ABI list includes `runtime_last_filter_ok`; the frame
  player README now names `runtime_frame_begin` / `runtime_frame_chunk` /
  `runtime_frame_end`. `docs/performance.md` distinguishes the thirteen entries
  staged at the 2026-12-15 reference run from current thirteen-entry coverage,
  records the current 1,502-line shared `runtime.js`, and updates the game
  `toy.js` count to five files totaling 5 lines. No MoonBit package symbol,
  signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Video Player now suspends browser video playback in background tabs and
  unload/bfcache transitions, and resumes cleanly when visible again.
  `visibilitychange` hidden and `pagehide` pause an actively playing `<video>`,
  cancel the `requestVideoFrameCallback` chain, stop decoded-frame uploads and
  shared `runtime_tick`, preserve a user pause, and dispose any active WebM
  recorder on `pagehide`; visible transitions and persisted `pageshow` resume
  only playback that was active before suspension, re-register frame callbacks,
  and keep the source and seek position instead of reloading media. Lifecycle
  transitions are serialized through a promise queue so rapid hide/show events
  cannot leave stale callbacks or unintended play, and `video.play()`
  `AbortError` interruptions are caught without showing the autoplay gate or
  becoming page errors. Playback status now distinguishes `正在播放`,
  `已暂停 paused`, and `已挂起（页面隐藏 hidden）`, fixing stale playing text
  after an ordinary pause. Diagnostics add `lifecycleHidden`, `lifecyclePaused`,
  and `resumeAfterLifecycle` to `window.__videoPlayerState`. Browser smoke
  covers hidden suspension with frozen frame count/perf samples/runtime ticks,
  visible resume without reload, preserved user pause, persisted
  `pagehide`/`pageshow` parity, non-persisted `pagehide` suspension, and zero
  page errors. Updated `docs/video.md`, `docs/compatibility.md`,
  `docs/performance.md`, `examples/video_player/README.md`, and `README.mbt.md`,
  including correcting the example README's stale `toy_frame_*` /
  `toy_set_media_time` names to the `runtime_*` ABI. No public MoonBit symbol,
  signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Audio Reactive Visualizer now stops background Web Audio when the page is
  hidden or unloaded, and resumes cleanly when visible again.
  `visibilitychange` hidden and `pagehide` clear the 220 ms synth pattern
  timer, stop any looping `AudioBufferSourceNode`, and suspend a running
  `AudioContext`; visible transitions and persisted `pageshow` resume the
  context when sound is enabled, reapply source routing and master gain, and
  restart the cached fixture loop and pattern timer without refetching the
  WAV. Muted contexts remain suspended until the next explicit enable.
  Lifecycle transitions are serialized so rapid hide/show events cannot leave
  stale timers or loops, and suspend/resume failures are caught and published
  through `audioError` instead of becoming uncaught page errors. The synth
  pattern tick also now targets the noise gain node's `AudioParam` instead of
  calling `setTargetAtTime` on the node itself, so the timer advances
  `patternStep` instead of throwing every tick. Status wording distinguishes
  suspended/hidden audio from `Web Audio 运行中 · suspended`, and diagnostics add
  `lifecycleHidden`, `patternTimerActive`, and `patternStep`. Browser smoke
  covers hidden suspension and frozen runtime ticks/audio packets/pattern
  steps, visible resume without refetch, persisted `pagehide`/`pageshow`
  parity, mute clearing the timer, muted visibility staying suspended until
  explicit re-enable, and zero page errors. Updated
  `docs/audio.md`, `docs/compatibility.md`, `docs/performance.md`,
  `examples/audio_reactive/README.md`, and `README.mbt.md`. No public MoonBit
  symbol, signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- p5 sketch lifecycle and state are now reset and sanitized consistently.
  `Sketch::reset_sketch` reruns `setup` on the next frame and restores default
  drawing, loop, frame-rate, surface transform/blend/smoothing, timing, and
  input state (including held pointer and key state), unwinds unmatched
  `push()` surface saves, and clears the graphics recorder while keeping
  callbacks and canvas dimensions. `Sketch::frame` reports zero delta for
  backwards timestamps and does not move the last draw timestamp backwards,
  and extreme finite timestamp gaps saturate instead of overflowing into
  non-finite elapsed or delta values. `Sketch::new` and `resize_canvas` clamp
  non-finite or negative canvas axes to `0.0`, and `background`/`clear`
  sanitize canvas dimensions before forwarding. Image drawing sanitizes source
  dimensions and clamps opacity (`NaN` to `0.0`) for `Sketch::image`, direct
  `ImageSource::draw_as_image` calls, and offscreen replay; replay ignores
  zero, negative, or non-finite target or recorded dimensions and composes
  nested image opacity through the same clamp. `RecordingSurface::clear`
  restores default smoothing state. Native and wasm-gc `p5` tests cover reset
  defaults, clock clamping, negative canvas axes, image/replay input guards,
  and mutated-state white-box cases; P5 Playground white-box tests verify reset
  clears held pointer/key state before the next frame. Updated `docs/api.md`,
  `docs/p5.md`, `docs/compatibility.md`, and `README.mbt.md`. No public symbol,
  signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Root math and vector inputs are now contained so non-finite or overflowing
  values cannot poison `Vec2`, interpolation, or easing results. `Vec2::new`
  normalizes non-finite components to `0.0`; methods normalize raw public
  fields the same way; `length` and `distance` use overflow-safe hypot math and
  saturate at `1.7976931348623157e308`; non-finite scales are ignored; and
  overflowing component additions or scales retain the previous finite
  component. `clamp` saturates non-finite values and bounds (`NaN` to `0.0`,
  infinities to finite double bounds) so its result is always finite; `lerp`
  sanitizes endpoints, clamps the amount, and falls back to weighted
  interpolation when `stop - start` overflows; `ease_out_cubic` stays finite
  for non-finite inputs; and `smoothstep` sanitizes edges/value, handles
  overflowing numerators, and scales the ratio when the edge span overflows,
  so a wide finite span reaches `0.5` at its midpoint instead of overflowing
  to `0.0`. Native and wasm-gc root tests cover the guards. Ordinary finite
  inputs whose intermediate arithmetic does not overflow keep their previous
  behavior; wide finite spans that previously overflowed now interpolate
  correctly. Updated `docs/api.md`, `docs/compatibility.md`, and
  `README.mbt.md`. No public symbol, signature, `.mbti`, showcase URL, state
  key, or Toy ABI changed.
- Canvas2D host-boundary inputs are now guarded in the shared browser runtime.
  `set_transform` rejects non-finite or out-of-range components and resets to
  the DPR base transform instead of retaining a stale matrix or overflowing
  coordinates; `begin_frame` falls back to the logical canvas size for
  non-finite or non-positive dimensions and clamps finite dimensions.
  Rectangles, rounded rectangles, image draws, and text anchors require finite
  in-range coordinates; invalid rounded rectangles become no-ops; invalid path
  commands fail closed for the rest of that path so `fill_path`,
  `stroke_path`, and `clip_path` cannot paint partial geometry, with invalid
  clips using the empty clip region. Stroke widths normalize non-finite or zero
  values to the `1` fallback and clamp finite values; font sizes, weights, and
  letter spacing are bounded so `measure_text` and `fill_text` cannot return,
  retain, or paint pathological styles; cap, join, alignment, and blend
  selectors accept only integer indices; and non-finite wheel deltas or
  malformed digit key codes are sanitized at the event boundary. Browser smoke
  adds a `canvasHostBoundary` probe that verifies transform reset, bounded
  stroke and text styles, rejected invalid rectangles, rounded rectangles,
  paths, clips, image draws, and text coordinates, plus finite-input rendering
  parity. Updated `docs/api.md` and `docs/compatibility.md`. No MoonBit package
  symbol, signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- p5 geometry, text, and recorder inputs are now contained so non-finite or
  overflowing values cannot poison paths, bounds, recorder logs, layout, or
  sketch state. `dist3` uses overflow-safe hypot math, and `round` returns the
  finite input unchanged when the decimal factor, scaled value, rounded value,
  or quotient would overflow or become non-finite. `Path` move/line/quadratic/
  cubic builders sanitize coordinates; rectangle, ellipse, rounded rectangle,
  arc, curve, and spline helpers saturate derived coordinates, arcs fall back
  to a full `TAU` sweep when the angle delta is non-finite or overflows, and
  `Path::bounds` sanitizes raw command fields and saturates width/height.
  `Recorder` sanitizes matrices in `set_transform`, formats non-finite values
  as `0`, and keeps fallback metrics and equal-advance measurements finite and
  saturated; `Sketch::background`/`clear` forward finite dimensions while
  `Sketch::new` and `resize_canvas` keep canvas dimensions finite.
  `Sketch::stroke_weight` and spline tightness ignore non-finite values and
  retain previous state; rectangle and ellipse frames, corner radii, circle
  fast paths, curves, splines, and `spline_vertex` sanitize or saturate
  geometry; `Sketch::image` sanitizes anchors and falls back to source size for
  non-finite or negative width/height, `Sketch::text` sanitizes anchors and
  uses safe baseline/line offsets, `text_size` ignores non-finite sizes and
  saturates its derived leading, `text_leading` ignores non-finite values,
  `text_font` accepts only finite positive sizes, `text_height` uses finite
  positive metrics/leading and a saturated fallback, `random_max` stays finite,
  pointer/click/double-click/wheel/touch inputs sanitize, and moved deltas use
  safe subtraction. Text layout saturates
  fallback metrics and total height, and a non-finite or oversized
  `max_height / line_height` quotient retains all lines rather than truncating.
  Scoped `Sketch::clip` now records the active transform before the clip path,
  matching `clip_path_begin`. Native and wasm-gc `p5` tests cover the guards
  (110 tests per target, 13 new regression cases). Ordinary finite inputs keep
  their semantics (overflow-safe distance paths may round differently in the
  last bits). No public signature, `.mbti`, showcase URL, state key, or Toy
  ABI changed.
- Non-finite and overflowing p5 color and transform inputs are now contained.
  Raw non-finite `Color` fields normalize to the stored `[0, 1]` range in
  channel accessors, HSB/HSL/lightness queries, `with_alpha`, `lerp`,
  `to_tuple`, and `ColorArg`; `ColorRanges` constructors map non-finite or
  non-positive bounds to `0.0` and per-channel mapping rejects non-finite or
  non-positive maxima, while non-finite RGB/HSB/HSL conversion inputs clamp to
  finite channels and finite negative hues wrap into `[0, 360)`. `Matrix`
  constructors map non-finite translations and shears to `0.0`, scaling axes
  to `1.0`, and rotations to identity; `compose` and `inverse` sanitize raw
  fields, `compose` returns identity on overflowing results, and `inverse`
  returns identity for non-finite or near-singular determinants and
  overflowing inverses, `transform_point` returns `(0.0, 0.0)` for non-finite
  inputs or overflowing output, and `scale_factor` stays finite. `Vector`
  constructors and `set` normalize non-finite components to `0.0`; `mag`,
  `dist`, `normalize`, `limit`, `set_mag`, and `angle_between` use
  overflow-safe scaling, `mag_sq`, `dot`, and `cross` saturate to finite
  bounds, and non-finite scalars are ignored while component arithmetic
  overflow retains the previous finite component.
  `Sketch::translate`/`rotate`/`scale`/`shear`/`apply_matrix`
  keep transform state finite, explicit image tints and `ImageSource` draws
  normalize raw `Color` fields, and `Recorder` color formatting normalizes raw
  colors. Native and wasm-gc `p5` tests cover the guards (97 tests per target).
  Ordinary finite inputs keep their semantics (overflow-safe vector magnitude,
  distance, and angle paths may round differently in the last bits). No public
  signature, `.mbti`, showcase URL, state key, or Toy ABI changed.
- Toy packaging is now byte-for-byte reproducible. `scripts/package-toy-lib.mjs`
  writes a fixed `1980-01-01 00:00:00` DOS timestamp into every zip entry
  header instead of `fflate.zipSync`'s default current time, validates that the
  decompressed zip bytes match the staged files, and reports
  `verified.zipContentsMatchStagedFiles` and
  `verified.deterministicZipTimestamp`. `scripts/package-all-toys.mjs` runs two
  packaging passes and fails if any zip bytes or package report text drift, so
  package SHA-256 values, `_site/games.json` `toySha256` fields, and release
  `SHA256SUMS` stay stable across rebuilds of unchanged sources. The timestamp
  is constructed from local date fields so ZIP headers are identical across
  timezones. No MoonBit package signature, `.mbti`, showcase URL, manifest
  schema, or Toy ABI changed.
- Non-finite and overflowing numeric inputs no longer poison camera,
  deterministic state, motion, or p5 math output. `Camera::shake` ignores
  non-finite strength or duration, `Camera::update` ignores non-finite deltas
  and sums that overflow time, `Camera::offset` returns zero for non-finite
  fields or offsets, and `parallax_offset` returns `0.0` for non-finite
  arguments, non-positive layer widths, or overflowing products while finite
  negative scrolls keep wrapping. `Rng::range` returns `0.0` for non-finite
  bounds and the lower bound when the finite width overflows, and
  `Rng::int_range` computes spans in `Double` so the full `Int32` interval
  stays below `high` without overflowing subtraction. `MotionConfig::new` and
  `Motion::step` fall back non-finite tuning values to constructor defaults,
  `Body::new` and `Motion::step` normalize non-finite body coordinates,
  velocities, and accumulators to `0.0`, a single-axis sweep above 1,024
  pixels in one tick is rejected fail-closed (velocity and accumulator reset,
  position unchanged), a hitbox spanning more than 4,096 tiles is treated as
  blocked, tile ranges outside `Int32` coordinates report no collision, and
  `camera_clamp_x` normalizes non-finite arguments to `0.0`.
  `p5.Random::range` returns `0.0` for non-finite bounds and `low` when the
  finite width overflows, `p5.Random::gaussian` falls back to mean `0`/sd `1`
  for non-finite arguments and returns finite output, `p5.Noise::detail` caps
  positive octaves at 16 and ignores non-finite falloff, and `p5.Noise::noise`
  normalizes non-finite coordinates to `0.0` and returns finite output.
  Native and wasm-gc tests cover every guard. Ordinary finite values, default
  motion tuning, Platformer Lab, public signatures, `.mbti`, showcase URLs,
  state keys, and the Toy ABI are unchanged.
- Non-finite playback clocks no longer poison sketch or player state.
  `Sketch::frame(now_ms)` returns `false` without starting `setup`, drawing, or
  advancing frame/millis/delta state for `NaN` or `±Infinity`, and
  `Sketch::frame_rate` ignores non-finite or non-positive values.
  `FramePlayer::advance` ignores non-finite and non-positive deltas, while
  `FramePlayer::set_speed` ignores non-finite rates and still clamps finite
  values to `0.1..=4.0`. `VideoPlayer::set_frame` and
  `VideoPlayer::set_media_time`, plus the Video Player Toy's
  `runtime_set_media_time` bridge, normalize non-finite media timestamps to
  `0.0` and clamp negative values to `0.0`. The Platformer Lab advance clock
  and the Star Merge, Meteor Break, and Moon Snake Toy clocks ignore non-finite
  host timestamps instead of recording them as their last sample. Native tests
  cover the p5 sketch, both players, and the platformer clock; browser smoke
  drives `runtime_set_media_time` through `Infinity`, `-Infinity`, `NaN`, a
  negative value, and `321.5` in the Video Player Toy and requires the
  normalized media clock. No public MoonBit signature, `.mbti`, showcase URL,
  state key, or Toy ABI changed.
- Showcase copy integrity and readable controls now keep audited phrases
  intact without changing visible text, accessible descriptions, controls,
  URLs, state keys, or runtime behavior. `.no-break { white-space: nowrap; }`
  is added once in each owning stylesheet and wraps only the exact protected
  phrases: homepage `宇宙。`, `月面尘埃。`, and `也能逐帧生成。`; Moon Runner
  `P 暂停` and `R 重开`; Platformer Lab `触屏左右移动`, `中间跳跃`, and
  `R 重开`; Star Merge `星核`; Moon Snake `月壤补给`; Generative Orbit
  `random / transform`; and Particle Type `particles / lifecycle`. P5
  Playground raises `.demo-index` from `11px/1` to `12px/1.1`, protects static
  keyboard phrases `点击重置粒子`, `滚轮调整速度`, `点击或空格加球`, and
  `自动循环播放`, and preserves dynamic `#demo-status` phrase protection by
  building text nodes and `<span class="no-break">` elements through
  `replaceChildren` instead of `innerHTML`; Shapes protects
  `触发一次粒子爆发`, Flow protects `滚轮调整速度` and `R 重置`, Bouncing
  Balls protects `点击或空格加球` and `指针`, and Introduction protects
  `宿主边界`, while loading and error messages remain plain text. Typography
  Playground changes the default `#text-input` from `rows="2"` to `rows="4"`
  while keeping `min-height`, `resize`, font size, padding, and the exact
  default text. Deterministic browser smoke probes the home and every page
  containing `.no-break` at 1280×800, 390×844, 320×667, and 844×390:
  normalized `textContent` must equal the prior copy, every visible `.no-break`
  span must keep one client rect, positive width, and container fit, the
  affected element and document must have no horizontal overflow, and the
  clipped hero gradient must remain intact. Fresh-page P5 probes click all
  four demo buttons, require exact statuses with one or two single-line spans
  per dynamic status and single-line static keyboard phrases, require computed
  `.demo-index` size >= 12 px and zero page errors, and `.demo-index` joins
  `readableSelectors` in both browser and accessibility smoke. Typography
  probes require `clientHeight > 0`, `scrollHeight <= clientHeight + 1`,
  intact default text, and no overflow in initial, fill/apply, and restore
  states. The 2026-12-22 run measured homepage line groups
  `["用 MoonBit，","画一个可交互的","宇宙。"]` at 1280/390/320 and
  `["用 MoonBit，","画一个可交互的宇宙。"]` at 844×390, with title heights
  203.4 / 111.6 / 111.6 / 68.9 px; runner groups
  `["一次点击，跑进月面尘埃。"]` at 1280/844×390 and
  `["一次点击，跑进","月面尘埃。"]` at 390/320; sketches groups
  `["不是游戏，也能逐帧生成。"]` at 1280/390/844×390 and
  `["不是游戏，","也能逐帧生成。"]` at 320. Every protected span kept one
  rect, all tested document widths equaled their viewports, P5 statuses were
  exact with 12 px indices and `minLabelFont=12` / empty `undersizedLabels`,
  and Typography measured `clientHeight=87`, `scrollHeight=87`, and 88.75 px
  rendered height at all four viewports. Refreshing screenshots and WebPs
  changed 40 of the 46 `docs/images` files; total image storage is
  7,087,267 B (-2,344 B), with scrolled 640w posters at 128,694 B (-138 B).
  Rebuilt `_site` totals 5,263,160 B across 129 files (+2,922 B over
  5,260,238 B at `216e4635`), with showcase index 44,224 B (+90 B), stylesheet
  33,238 B (+38 B), and mobile home shell 90,705 B across three requests
  (+128 B: 44,224 B documents + 33,238 B stylesheets + 13,243 B scripts). All
  13 Toys package byte-identically across two runs and total 799,429 B (+534 B
  over 798,895 B); eight ZIPs change (Moon Runner, Star Merge, Moon Snake,
  Platformer Lab, Generative Orbit, Particle Type, P5 Playground, Typography
  Playground) and five keep their P2.25 sizes and hashes; no wasm changed.
  Validation passed `node --check` for all three JavaScript files,
  `git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
  270/270 native and 276/276 wasm-gc, `sketch` 3/3 and `p5` 123/123 on both
  targets, `examples/browser_canvas` 6/6 wasm-gc, all 37 native/wasm-gc package
  matrix legs (moon_runner 11+2, star_merge 11, meteor_break 13, moon_snake
  11, generative_orbit 4, particle_type 4, frame_player 4, video_player 4,
  image_playground 7, typography_playground 6, audio_reactive 6,
  platformer_lab 12+2, p5_playground 8, each matching on both targets where
  applicable, zero failures), browser smoke (13 entries, coarse-pointer, real
  Bilibili Typography host, zero page errors), accessibility smoke (home
  desktop/mobile/landscape plus 13 entries, axe serious/critical=0),
  performance smoke (13 entries; home shell and scrolled posters as above),
  link smoke (14 pages, 13 local links, 14 GitHub README pictures, 14
  Mooncakes README images, 27 poster candidates), and memory smoke (native
  peaks 2.50/2.75/66.75/3.75 MiB, 13/13 wasm modules with exported memory
  handles). No public MoonBit API or `.mbti`, showcase URL, lifecycle/game-state
  state key, shared Canvas2D host ABI, or Toy import/export changed; root
  `README.md` remains untouched.
- Compact landscape host panels now keep the canvas and entry panel side by
  side for the six panel-bearing showcase entries. Each of
  `examples/p5_playground/toy_source/style.css`,
  `examples/frame_player/toy_source/style.css`,
  `examples/video_player/toy_source/style.css`,
  `examples/image_playground/toy_source/style.css`,
  `examples/typography_playground/toy_source/style.css`, and
  `examples/audio_reactive/toy_source/style.css` adds one scoped
  `@media (orientation: landscape) and (max-height: 480px) and (min-width: 600px) and (max-width: 960px)`
  block after the existing `@media (max-width: 860px)` and short-landscape
  rules and before the touch-target block. It sets `body --panel-width` to
  `clamp(280px, 36vw, 320px)` and `--stage-width` to
  `min(100%, calc((100dvh - 110px) * 16 / 9 + var(--panel-width) + 6px))`,
  uses `grid-template-columns: minmax(0, 1fr) var(--panel-width)` with
  `align-items`, `align-content`, and `align-self` set to `start` and a `6px`
  gap, gives `.sketch-shell` `position: sticky; top: 8px; align-self: start`,
  and sets `.entry-panel { min-width: 0; }`. Typography Playground also sets
  `.control-grid { grid-template-columns: 1fr; }` inside that block while
  keeping its existing `max-width: 600px` rule. Existing desktop, mobile,
  stacked, and touch rules are untouched; views outside the compact range,
  including 568×320, 320×667, 390×844, 1280×720, and 1280×560, keep their
  prior layouts.
- Browser smoke defines compact landscape as height `<= 480`, width greater
  than height, and width `600–960`, sweeps the six panel-bearing entries at
  600×360, 667×375, 768×360, 844×390 (reusing `landscapeWide`), 900×420, and
  960×430, and records structured per-size geometry under each entry's
  `entryChrome`. Each probe starts at scroll top 0 and requires visible shell
  and panel, zero overlap, a `280–321 px` panel, a shell at least 280 px wide,
  the whole canvas visible initially, panel left `>= shell right + 4`, top
  alignment within 1.5 px, stage width equal to shell width plus panel width
  plus gap within 1 px, both rects inside `.stage`, computed sticky position
  and `8 px ± 1 px` top, 12 px labels, 44×44 targets, no document horizontal
  overflow, visible interactive and styled controls inside the panel with no
  horizontal overflow or pairwise overlap above 0.5 px², and Typography's
  `rows="4"` textarea keeping `scrollHeight <= clientHeight + 1`,
  `scrollWidth <= clientWidth + 1`, and panel containment. It then scrolls to
  the document bottom, waits 120 ms for layout, requires the shell to remain
  fully visible and to pin at `8 px ± 1 px` when `scrollY >= initialShellTop - 7`,
  and restores `window.scrollTo(0, 0)` in `finally`; failure to restore scroll
  fails the probe. The earlier below-shell/span-stage gate now applies only to
  non-compact stacked views. The 2026-12-22 run measured shell widths
  298 / 365 / 444.4 / 497.8 / 551.1 / 568.9 px, panel widths
  280 / 280 / 280 / 303.8 / 320 / 320 px, 6 px gaps, zero overlap,
  header/stage width deltas of 0, stage widths 584 / 651 / 730.4 / 807.6 /
  877.1 / 894.9 px, sticky top 8 px, and 5–11 visible controls per entry with
  zero out-of-bounds, overflow, or styled overlap pairs (max overlap area 0).
  Typography's textarea stayed at 87/87 client/scroll px at every compact size
  with rows=4 and client widths 238 / 238 / 238 / 262 / 278 / 278 px. After
  bottom scrolling, all shells stayed fully visible; at 600×360, 667×375, and
  768×360 all six entries crossed the sticky threshold and pinned at
  y ≈ 8 px, Typography pinned at all six sizes, and every later probe started
  at scroll top 0. The 568×320 view remained stacked and desktop/mobile views
  were unchanged.
- Rebuilt `_site` totals 5,266,749 B across 129 files (+3,589 B over PR #116's
  5,263,160 B), with unchanged 44,224 B showcase index, 33,238 B stylesheet,
  90,705 B mobile home shell across three requests, and 128,694 B scrolled
  640w posters. The six Toy stylesheets gained 589 B each and Typography 644 B;
  normalized `games.json` `toySha256` values changed at the same 6,006 B
  length, and no wasm file changed. All 13 Toys packaged byte-identically
  across two runs and total 800,004 B (+575 B over 799,429 B): P5 Playground
  52,603 → 52,700 B (+97), Frame Player 37,528 → 37,624 B (+96), Video Player
  74,111 → 74,203 B (+92), Image Playground 64,378 → 64,475 B (+97),
  Typography Playground 50,774 → 50,870 B (+96), and Audio Reactive Visualizer
  224,455 → 224,552 B (+97); the other seven keep their PR #116 sizes and
  hashes. The screenshot and WebP refresh changed 34 of 46 `docs/images` files
  because animation-frame timing differs across fresh 1280×720 runs where this
  CSS does not apply; a second refresh changed the same 34 files to different
  bytes (7,098,603 B then 7,096,133 B). The committed images were restored to
  avoid unrelated churn, leaving 46 files / 7,087,267 B (14 PNGs 5,885,485 B,
  14 full WebPs 846,314 B, nine 640w WebPs 128,694 B, nine 960w WebPs
  226,774 B).
- Validation passed `node --check scripts/browser-smoke.mjs`,
  `git diff --check`, `moon fmt --check`, `moon check`, `moon doc`, root tests
  270/270 native and 276/276 wasm-gc, `sketch` 3/3 and `p5` 123/123 on both
  targets, `examples/browser_canvas` 6/6 wasm-gc, and all 37 package/target
  legs with zero failures, including P5 Playground 8/8, Frame Player 4/4,
  Video Player 4/4, Image Playground 7/7, Typography Playground 6/6, and Audio
  Reactive Visualizer 6/6. Browser smoke passed 13 entries, coarse-pointer
  checks, the real Bilibili Typography host, lifecycle/reduced-motion/export/
  upload/host-frame-on-demand/image idle-redraw probes, canvas viewport/pointer
  filtering, copy-integrity probes at 1280×800/390×844/320×667/844×390, the
  fresh-page Typography 87/87 textarea probe, and zero page errors.
  Accessibility smoke passed home desktop/mobile/landscape plus 13 entries with
  axe serious/critical=0; performance smoke passed 13 entries with 12 at 60 fps
  (p95 ≈ 16.7–16.8 ms, max ≈ 16.8 ms), Image Playground at 59.01 fps (p95 16.7
  ms, max 33.4 ms), and 0 B wasm memory growth; link smoke passed 14 pages, 13
  local links, 14 GitHub README pictures, 14 Mooncakes README images, and 27
  poster candidates; memory smoke passed 13/13 wasm modules with exported
  memory handles. No MoonBit source or wasm build, public MoonBit API or
  `.mbti`, showcase URL, state key, shared host ABI, or Toy import/export
  changed; root `README.md` remains untouched.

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
