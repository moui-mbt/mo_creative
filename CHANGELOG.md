# Changelog

All notable changes to Mo Creative are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project follows the 0.x compatibility policy in
[`docs/compatibility.md`](docs/compatibility.md).

## [Unreleased]

### Added

- **P4.1: Yiren Autochess vertical slice.** `examples/yiren_autochess` is the
  fourteenth showcase entry: a 12-round single-player autochess with 24
  purchasable units plus 张之维, five factions and five roles, finite shop pools,
  merging, 10 items, 16 augments, deterministic AI, fixed-tick combat, one
  time stop, a boss round, and victory/defeat/restart. Rules, economy, input
  semantics, combat, and AI live in `examples/yiren_autochess/game`; p5 paint
  lives in `examples/yiren_autochess/paint`; the browser entry is at
  `_site/games/yiren-autochess/index.html`.
- Yiren Autochess adds pointer drag-and-drop deployment/movement, a semantic
  `SoundEvent` queue with procedurally synthesized host cues and a working mute
  toggle, and local career records for best round, best winning HP, runs, and
  wins. Content grows to 24 buyable units, 10 items, and 16 augments, including
  multi-augment gold, win-heal, item-grant, and interest-cap stacking.
- Yiren Autochess deepens the slice to 32 buyable units, 14 items, and 22
  augments; the boss moves to id 32. A new 五行本命格 rule gives a unit on its
  faction's element cell +10% damage and +10 starting energy. Shop state now
  includes a stable `element` field, and the page adds a shared-runtime
  fullscreen toggle, a portrait rotate hint, and landscape short-height chrome
  trimming. The deterministic full run now uses seed 59 and wins with 31 HP.
- Yiren Autochess reaches 40 buyable units, 18 items, and 30 augments; the boss
  moves to id 40. New one-to-five-cost units fill every cost band to eight
  members, and the expanded loot adds cast healing, start energy, AP, speed,
  crit, lifesteal, shield, extra-deploy, and item-grant choices. A shop lock
  (`L` or the 锁牌 button) keeps the current five slots through the next round
  start and clears automatically. The deterministic full run now uses seed 16
  and wins with 35 HP.
- Yiren Autochess now keeps a per-round history and a run-wide, sorted damage
  board. Each result shows the fight's top three damage dealers, and the end
  screen adds a 12-round win/loss strip, total damage, highest single-fight
  damage, and the top four run damage dealers.
- Yiren Autochess adds a three-choice 法器 draft after rounds 3/7/11, with
  rounds 5/9 keeping random drops and round 11 adding one random bonus item
  after the draft. The focused deterministic run still uses seed 16 and now
  wins with 28 HP; a 39-seed sweep checks terminal states and a baseline win
  rate. The item draft is exposed as an `itemdraft` screen with `itemChoices`
  in the published browser state and is covered by native, wasm-gc, paint, and
  browser-smoke tests. Number keys `1–3` now select augments and item drafts as
  well as shop cards, matching the on-screen help.
- Yiren Autochess adds a Canvas2D battle theater: back-to-front row depth,
  ground shadows, team rings, a vanishing-point stage, drifting embers,
  projectile arcs, impact spokes, and a red 天师 boss stage. Reduced motion
  keeps the static stage and disables moving darts and particles.
- The shared runtime gains an opt-in procedural score via
  `data-ambient-score="yiren"`: a low-pass drone, pentatonic plucks, combat
  percussion, and a deeper boss cadence. Intensity follows the published
  screen/round state and fades with the in-game mute flag. No audio files or
  samples are added, and entries without the data attribute keep their prior
  host behavior.
- The Yiren page adds a screen-aware touch command deck for phones and short
  landscape windows. Full-size buttons replace the keyboard hint and dispatch
  start/continue/restart, refresh, XP, shop lock, auto-deploy, fight, sell, time
  stop, speed, help, and mute commands to MoonBit's `runtime_command`; the deck
  only filters itself from the published `screen` field.
- Yiren Autochess adds six deterministic 异人委托 events after rounds 1/4/9.
  Each event offers two real gold/HP/XP/item tradeoffs plus a true decline;
  choices validate gold and item capacity, can end the run through HP loss, and
  resolve before queued item drafts or augments. Events use a separate
  `event_rng` so they do not reshuffle shop, AI, or combat rolls, and are
  exposed through the additive `contract` screen with `pendingContract` and
  nullable `contractId` state.
- Yiren Autochess adds five faction emblem items (哪都通·工牌, 全性·血符,
  天师府·法印, 武侯派·机关令, 天下会·风令), bringing the item pool to 23.
  An emblem makes its wearer count toward that faction for synergies while
  granting no direct stats; distinct deployed unit ids still count at most once
  per faction, and role synergies keep the printed role. Emblem glyphs use
  faction colors in the item rail and draft.
- Yiren Autochess adds planning-only enemy scouting through the `scout`
  screen. The `侦` top-bar button, `S`, and the touch deck's `侦查`
  command open a read-only overlay with the full enemy lineup, stars, factions,
  roles, home elements, costs, all equipped 法器, and every enemy synergy's
  count, tier, next threshold, and effect. Opening or closing scouting never
  spends gold, rerolls the shop, advances the round, or changes AI/combat RNG;
  the published state gains only the additive example-level `scout` screen
  value.
- Yiren Autochess adds the eight canonical 八奇技 as rare wonder augments (ids
  30–37): 炁体源流 refunds 50 energy on a unit's first cast; 拘灵遣将 heals 15%
  max HP and grants +8% attack on kills; 通天箓 makes the first shop reroll
  each round free; 风后奇门 gives every allied unit its home-element bonus;
  双全手 saves each unit once per combat at 25% max HP; 神机百炼 scales item
  stats by 50%; 六库仙贼 adds 15% lifesteal and converts overheal into shield;
  大罗洞观 starts enemies at 40 less energy. Wonders stay out of the ordinary
  augment pool, and rounds 5/11 replace the last of the three choices with an
  unowned wonder. The choice overlay marks them `奇技现世 · 三选一`/`八奇技`,
  and 通天箓's free reroll shows `免费 · R`. Augment content grows from 30 to
  38. The focused deterministic seed-44 run still wins with 26 HP; boss stats
  are unchanged.
- Yiren Autochess adds 法器精炼: two identical stat items on one unit fuse into
  one `·精` artifact with 1.5× stats, consuming both copies and keeping one
  slot. Refinement works at the three-item cap and never applies to faction
  emblems; refined ids are encoded as base + 100 so the same `item_def` lookup
  drives combat, snapshots, and paint. The planning HUD now shows selection
  details instead of always showing the log. The focused deterministic seed-44
  run still wins with 26 HP and boss stats are unchanged.
- Yiren Autochess adds three difficulty tiers selectable on the title screen:
  入门 (45 HP, enemies at 88%), 修行 (40 HP, 100%, the previous behavior), and
  绝境 (35 HP, 112%). The selector supports pointer chips and `D`; the choice
  persists in an additive `localStorage` slot and is published as additive
  `difficulty`/`difficultyId`/`maxHp` state. Difficulty applies at the combat
  layer, so boss and unit content stay at their authored numbers. The end panel
  also gains a 返回标题 button (or `Esc`) so players can switch tiers between
  runs. The focused seed-44 修行 run still wins with 26 HP.
- Yiren Autochess splits career records by difficulty and adds eight persisted
  achievements. Each tier records its own best round, best winning HP, runs,
  and wins in additive `localStorage` slots 5–16; the old global record is
  inherited into 修行 once on first load. Achievements cover first run, first
  win, flawless 12-win clear, 绝境 clear, a 3-star unit, two 八奇技, a refined
  artifact, and a low-HP clear, are stored as an additive slot-17 mask, and
  never grant combat or economy bonuses. The title and end panel show career
  and achievement progress, and help grows to five pages including a
  records/achievements page.
- The shared browser runtime gains opt-in `[data-command-deck]` support:
  `button[data-command]` with optional `data-screens` forwards semantic ids to
  an exported `runtime_command`, and entries without the toolbar keep their
  previous behavior. Browser smoke verifies the mobile deck at 760×430, its
  screen-aware buttons, and a refresh command round-trip without horizontal
  page overflow.
- Additive browser-host capabilities: `BrowserCanvasSurface::new_sized`,
  `publish_state`, `announce`, `prefers_reduced_motion`, `play_sound`,
  `storage_int`, and `set_storage_int`. The shared runtime accepts optional
  `data-logical-width`, `data-logical-height`, `data-max-dpr`, and
  `data-game-state-key`; the game-state key is separate from the lifecycle key.
  Existing Toys keep the 960×540 / DPR 2 defaults and their previous behavior.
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

- The Yiren Autochess page publishes compact state at most 10 Hz on state
  version changes, exposes reduced motion to MoonBit, and freezes the
  presentation clock under reduced motion. Existing showcase URLs, ids,
  titles, and lifecycle behavior remain unchanged.
- Refreshed the showcase with a responsive six-column bento gallery, sticky
  desktop navigation, share-image metadata, and a wrapping mobile navigation
  that scrolls away instead of covering content. The desktop gallery no longer
  leaves a half-row gap after the third sketch card, and the layout avoids
  horizontal overflow across the tested desktop and mobile breakpoints.
- `npm run smoke:screenshots` now forces every deferred poster to load and
  decode and waits for the live hero demo before capturing the full-page
  showcase image. Showcase builds also copy JPEG, WebP, GIF, AVIF, and SVG
  poster assets in addition to PNG.
- `npm run a11y` now scans the showcase home page at desktop and mobile widths
  in addition to the thirteen entry pages.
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

- The shared runtime's `storage_get` now returns the requested fallback when a
  key is missing instead of coercing `null` to `0`. Existing entries pass a
  zero fallback and keep their behavior; the nonzero Yiren difficulty default
  now loads as 修行 on a fresh profile.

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
