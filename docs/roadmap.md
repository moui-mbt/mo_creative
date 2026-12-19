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
- Added landmarks, one page heading, skip links, canvas names and descriptions,
  keyboard paths, visible focus styles, and reduced-motion handling across the
  seven showcase pages.
- Added the axe serious/critical gate and structural accessibility assertions,
  with `artifacts/a11y-smoke.json` uploaded by CI.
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
  testable without autoplay permission or audio assets.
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

### P4.1: Yiren Autochess vertical slice

- Added the fourteenth showcase entry, `yiren-autochess`, at
  `_site/games/yiren-autochess/index.html` without changing the existing
  thirteen URLs, ids, titles, state keys, or default behavior.
- Implemented a 12-round single-player autochess in pure MoonBit: finite shop
  pools and odds, economy/XP/streak, star merging, five factions and five roles,
  deterministic AI, fixed-tick combat with statuses, one time stop, a boss
  round, and victory/defeat/restart.
- Added the renderer-neutral `CombatSnapshot`/event log, a deterministic full-run
  test (seed 16, currently victory with 28 HP), and 1280×720 layout/hit tests.
- Added pointer drag-and-drop deployment and board movement with an 8 px
  threshold, a semantic sound-event queue with procedural WebAudio cues and
  mute, and local career records for best round, best winning HP, runs, and
  wins. Expanded content from the first slice to 24 buyable units, 10 items,
  and 16 augments.
- Expanded content again to 32 buyable units, 14 items, and 22 augments, with
  the boss moved to id 32. The new units fill the 2/3/4-cost bands and include
  贾正亮 in the boss AI pool; the new items and augments cover critical chance,
  critical damage, lifesteal, start shields, extra deployment, and gold.
- Added the 五行本命格 board mechanic: each cell is one of five elements
  (`pos % 5`), and a unit standing on its faction's element cell gains +10%
  damage and +10 starting energy. Shop cards show the element row, the selection
  panel marks an active home cell, and the board draws a gold home-cell ring.
- Added a shared runtime `bindPageTools()` fullscreen toggle, a portrait rotate
  hint, and landscape short-height chrome trimming to the Yiren page; the
  game still renders at its 1280×720 logical size.
- Expanded content again to 40 buyable units, 18 items, and 30 augments, with
  the boss moved to id 40 and each cost band holding eight units. The new loot
  covers cast healing, start energy, AP, speed, crit, lifesteal, shields,
  extra deployment, and item grants.
- Added a one-round shop lock (`L`, 锁牌 button, `shop_locked` state) that keeps
  the five slots through the next round start and clears automatically; manual
  refresh still works while locked.
- Added per-round `RoundRecord` history, a sorted run-wide damage board, a
  top-three damage panel on each result, and an end-of-run recap with a
  12-round win/loss strip, total damage, and top four damage dealers.
- Added a three-choice item draft after rounds 3, 7, and 11, keeping random
  drops on rounds 5 and 9 plus one bonus item on round 11; the round-11 draft
  resolves before the augment so both rewards stay visible and deterministic.
- Added a 39-seed terminal-state and baseline win-rate sweep to catch stalled
  planning states, and extended numeric-key selection to augments so `1–3`
  works consistently on augment, item draft, and shop screens.
- Added additive 1280×720 host capabilities (`new_sized`, `publish_state`,
  `announce`, `prefers_reduced_motion`, `play_sound`, `storage_int`,
  `set_storage_int`, runtime size/state attributes), compact 10 Hz state
  publishing, reduced-motion freezing, and a procedural ink/talisman p5 visual
  system.
- Integrated the entry into packaging, showcase manifest, browser smoke,
  performance/accessibility harnesses, CI, README/README.mbt, API docs,
  compatibility/changelog, screenshot generation, and
  [`yiren-autochess.md`](yiren-autochess.md).

### P4.2: Yiren Autochess battle theater and score

- Added a Canvas2D battle theater that draws combat units back-to-front by row
  with depth scaling, longer ground shadows, team rings, and a boss aura. The
  stage adds vanishing-point floor lines, drifting embers, projectile arcs,
  impact spokes, and a red 天师 boss variant; reduced motion keeps the static
  composition and removes moving darts and particles.
- Added an opt-in adaptive procedural score to the shared runtime. The Yiren
  page sets `data-ambient-score="yiren"`, which synthesizes a low-pass drone,
  pentatonic plucks, combat percussion, and a boss cadence from the published
  screen/round state; the in-game mute flag fades both cues and score. No audio
  files or samples were added, and other entries keep their prior behavior.
- Added a paint test for the combat theater and boss stage and extended the
  browser smoke to verify the score starts from the Enter gesture. The
  screenshot flow now buys and deploys a round-4 board and captures the
  mid-combat theater instead of only the planning HUD.

### P4.3: Yiren Autochess touch command deck

- Added a screen-aware `[data-command-deck]` toolbar for phones and short
  landscape windows. It replaces the desktop hint row with 42 px controls for
  the actions valid on the current screen, while preserving the existing
  keyboard path and 1280×720 canvas.
- Added the additive browser-runtime contract: `button[data-command]` and
  optional `data-screens` dispatch semantic ids to an exported
  `runtime_command`, and the deck syncs from the published `screen` field.
  Entries without the toolbar keep their prior page chrome and behavior.
- Added `runtime_command` to the Yiren Toy and extended `command_action` with
  shop lock, sell, and mute alongside start, refresh, XP, deploy, fight,
  continue, speed, help, time stop, and restart. Rules and legality remain in
  MoonBit; JavaScript only sends the command id.
- Extended browser smoke to resize to 760×430, assert that the deck replaces
  the hint without horizontal overflow, verify screen-specific buttons, and
  click refresh to prove the command round-trip and gold spend.
- Added a native game test for command dispatch and updated the player docs,
  API/compatibility notes, changelog, and showcase control descriptions.

### P4.4: Yiren Autochess commission events

- Added six deterministic 异人委托 events after rounds 1/4/9. Each event has a
  high-tempo job, a safer alternative, and a true decline; effects cover gold,
  HP, XP, and random items.
- Added an isolated `event_rng` so contract draws cannot reshuffle shop, item,
  augment, AI, or combat randomness. Events do not repeat until the pool is
  exhausted.
- Added the `contract` screen, `ContractHit` hit testing, `pendingContract` and
  nullable `contractId` state, and a planning-scene overlay with affordability
  and item-capacity states.
- Added native/wasm tests for accepted tradeoffs, declined events, and
  insufficient-gold/item-capacity rejection, plus a paint test and a browser
  smoke assertion for the round-1 result → contract → round-2 flow.

### P4.5: Yiren Autochess faction emblems

- Added five faction emblems to the item pool: 哪都通·工牌, 全性·血符,
  天师府·法印, 武侯派·机关令, and 天下会·风令. An equipped emblem makes its
  wearer count toward that faction for synergy thresholds but grants no direct
  stats.
- Synergy counting now unions an emblem with the printed faction while still
  counting each distinct deployed unit id at most once per faction. Role
  synergies continue to use the printed role.
- Item content grows from 18 to 23; emblem glyphs use faction colors in the
  item rail and draft, and paint tests cover emblem offers and descriptions.
- The focused deterministic run moves to seed 44 with 26 HP, and the terminal
  sweep expands to 79 seeds; native/wasm game tests and the browser smoke stay
  green without changing boss stats.

### P4.6: Yiren Autochess enemy scouting

- Added a planning-only `scout` overlay that reads the existing round-start
  `enemy_preview` and shows every enemy unit's name, star, faction, role, home
  element, cost, and equipped 法器, plus each synergy's count, tier, next
  threshold, and effect text.
- Added the `侦` top-bar button, `S` shortcut, `Esc` close path, and
  `侦查`/`返回` touch-deck commands. Scouting cannot advance the round, spend
  gold, reroll the shop, or change AI/combat randomness.
- Extended native/wasm game tests, paint coverage, and browser smoke for the
  planning → scout → planning round-trip. The published state adds only the
  additive example-level `scout` screen value; boss stats and all showcase URLs
  are unchanged.

### P4.7: Yiren Autochess eight wonders

- Added the eight canonical 八奇技 as rare wonder augments (ids 30–37):
  炁体源流 refunds 50 energy on a unit's first cast; 拘灵遣将 heals 15% max HP
  and grants +8% attack on kills; 通天箓 makes the first shop reroll each round
  free; 风后奇门 gives every allied unit its home-element bonus; 双全手 saves
  each unit once per combat at 25% max HP; 神机百炼 scales item stats by 50%;
  六库仙贼 adds 15% lifesteal and converts overheal into shield; 大罗洞观
  starts enemies at 40 less energy.
- Wonders stay out of the ordinary augment pool. Rounds 5 and 11 replace the
  last of the three choices with an unowned wonder, so a run can offer at most
  two. Selection marks them `奇技现世 · 三选一`/`八奇技`, and the refresh button
  shows `免费 · R` while 通天箓's reroll is available.
- Augment content grows from 30 to 38. The focused deterministic seed-44 run
  still wins with 26 HP and boss stats stay unchanged; native/wasm game tests
  grow to 29, paint tests to 10, and the fourteen-entry showcase smoke, perf,
  and accessibility gates stay green.

### P4.8: Yiren Autochess artifact refinement

- Two identical stat items equipped on the same unit now fuse into one `·精`
  artifact with 1.5× stats. Refinement consumes both copies, keeps one item
  slot, works when the unit already holds three items, and never applies to
  faction emblems.
- Refined ids are encoded as the base id plus 100. `item_def` applies the 1.5×
  value and `·精` name suffix, so combat, snapshots, and paint share one lookup;
  the item rail and draft still contain base ids only. The HUD now shows the
  selected item/unit detail instead of always showing the log.
- Game tests grow to 32 and paint tests to 11 on both targets. The focused
  deterministic seed-44 run still wins with 26 HP, and boss stats are unchanged.

### P4.9: Yiren Autochess difficulty tiers

- The title screen adds 入门 / 修行 / 绝境 chips and `D` cycling. 入门 starts at
  45 HP with enemies at 88% combat stats, 修行 keeps the previous 40 HP / 100%,
  and 绝境 starts at 35 HP / 112%. The modifier applies in `create_combat`, so
  boss and unit content stay at their authored numbers.
- The selected tier persists through an additive `localStorage` slot 4, is
  applied silently at startup, and is published as additive
  `difficulty`/`difficultyId`/`maxHp` state. Heals and contract HP caps use the
  per-tier maximum rather than the fixed 40.
- Victory/defeat adds 返回标题 (`Esc`) beside 再来一局 so players can switch
  tiers without reloading; returning advances the seed so the next run is not
  a replay. The focused deterministic seed-44 修行 run still wins with 26 HP.
- Game tests grow to 37 and paint tests stay at 11 on both targets; the full
  suite is 253 native / 254 wasm-gc.

### P4.10: Yiren Autochess career records and achievements

- Career records are now per difficulty tier: each tier stores its own best
  round, best winning HP, runs, and wins in additive `localStorage` slots
  5–16. The title and end panel read the active tier, and the old global record
  in slots 0–3 is inherited into 修行 once on first load.
- Eight persisted achievements cover the first run, first win, a flawless
  12-win clear, a 绝境 clear, a 3-star unit, two 八奇技, a refined artifact, and
  a low-HP clear. They use one additive slot-17 mask, unlock at run completion,
  are announced in the log/end panel, and never grant combat or economy
  bonuses.
- The browser state publishes `tierBestRound`/`tierBestHp`/`tierRuns`/
  `tierWins`/`achievements`/`achievementCount` as additive example-level keys.
  Help grows to five pages with a records/achievements page. The focused
  deterministic seed-44 修行 run still wins with 26 HP, and boss content is
  unchanged.
- Game tests grow to 45 and paint tests to 12 on both targets; the full suite
  is 262 native / 263 wasm-gc.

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

### Yiren Autochess follow-ups

- Expand content from 40 purchasable units, 23 items, and 38 augments toward
  48+ units, 26+ items, and 44+ augments after the current rules prove stable.
- Expand the six 异人委托 events toward 12+ and add event chains or client
  relationships after the first event set proves readable in playtests.
- Run seed-by-seed balance and human playtests beyond the deterministic focused
  roster; tune economy and encounter pressure without weakening determinism.
- Add a dedicated mobile layout and long-press/drag polish, and consider
  optional voice or sample-based audio only within the IP and asset policy.
  A future `moui_3d`/WebGPU theater can consume the existing combat snapshot
  and event log while keeping the Canvas2D theater as the fallback.

### Remaining host work

- Host Frame Player still generates and uploads a full RGBA frame per host
  update, though its 33.4 ms p95 was traced to Canvas2D resampling and is fixed
  by `medium` smoothing. Keep the 32-byte ABI unless a batched replacement has
  a clear measured gain; any new import must keep explicit size/error contracts
  and update every Canvas2D host and Toy package together.
- Evaluate a shaping-preserving incremental text layout measurement. The audit
  confirmed superlinear near-full-width word wrapping, but additive width
  caching alone would change kerning/ligature decisions.
- Add native allocator/RSS instrumentation before making native memory claims;
  the current performance gate only measures the browser JS heap.
- Add a host resource-loading/asset-pack contract.
- Add native export design and dedicated H.264/other-container fixtures only if
  owner review decides the asset-size and browser-support tradeoff is worth it.
- Keep image/video decoding optional and outside the root simulation API;
  MoonBit still has no built-in decoder, player, audio, or native encoder.

### Audio and assets

- Build a reusable host resource-loading/asset-pack contract; the audio feature
  contract currently lives at the example level in `docs/audio.md`.
- Add deterministic asset fixtures and browser/native test coverage beyond the
  current synthetic fallback.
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
