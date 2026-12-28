# Compatibility and deprecation policy

Mo Creative is pre-1.0. This document describes the 0.x policy; it does not
promise that every future idea will be implemented.

## Versioning

- Versions follow Semantic Versioning 2.0.0: `MAJOR.MINOR.PATCH`.
- While the major version is `0`, a minor release may contain a breaking
  change. `0.1.2` is the first public release and includes the generic-core
  refactor that had been developed on an internal pre-release line: the root
  package changed from a Moon Runner-specific game engine to a generic
  creative core.
- `0.1.3` is a mooncakes-only snapshot published on 2026-12-12. It added the
  Audio Reactive Visualizer as its eleventh showcase entry and the old `toy_*`
  Toy ABI. It has no `v0.1.3` tag or GitHub Release.
- `0.1.4` is the current release. It adds the generic p5 image/graphics
  migration, P5 Playground, the reusable `motion/` platformer kernel,
  Platformer Lab, the unified `runtime_*` browser host, and hardening fixes.
  It does not add an audio decoder or audio pipeline to the root package. The
  root package interface is unchanged from the earlier public lines, and `p5`
  only adds symbols; no existing public symbol is removed or renamed.
- `0.1.4` was published on 2026-12-18 with the annotated `v0.1.4` tag, a public
  GitHub Release, and a mooncakes version. Registry versions are immutable;
  check `moon view` for the current registry state.
- Patch releases should not intentionally break the public API, but 0.x
  releases are not a stability guarantee. Fixes that require a breaking
  change should use a new minor version.
- There is no long-term-support or fixed support-window promise before 1.0.
  Support decisions are made by the maintainers.

The canonical public surface is the generated `.mbti` interface for each
package, linked from [`docs/api.md`](api.md). README examples and prose are
guides; the generated interface and compiled tests are authoritative.

## What is covered

The root package `moui-mbt/mo_creative`, `moui-mbt/mo_creative/p5`,
`moui-mbt/mo_creative/sketch`, and `moui-mbt/mo_creative/motion` are the library
API covered by the module version. Examples and Toy composition packages are
maintained reference implementations: they are tested and kept buildable, but
their internal package structure may change as demos evolve. If an example
package is intentionally published as a reusable API, document that decision
here and in [`docs/api.md`](api.md).

The in-repository p5 layer is a deliberately smaller subset of p5. Its missing
features are not compatibility bugs. Current limitations include no built-in
video, image, or audio decoding, no MoonBit audio pipeline, and no MoonBit asset
loader. Hosts may supply RGBA frames to `p5.Image` and normalized audio features
to an
example-level Toy ABI; PNG/WebM export and Web Audio analysis are browser-host
features, not part of the MoonBit package API.

Current workspace work keeps the thirteen showcase entries unchanged. It also
pins experimental MoUI dependencies for a migration checkpoint (owner approval
required before merge) and adds additive browser-host capabilities. These are
not part of the published `0.1.4` snapshot:

- `moon.mod` pins `wzzc-dev/moui@0.11.4` and
  `wzzc-dev/moui_web_renderer@0.11.4` under rc3, adding their full transitive
  registry closure. The experimental `examples/moui_host/MoUISurface` adapter
  implements every p5 `Surface` method without changing p5 imports or public
  symbols, and root `package.json` drops `"type": "module"` for rc3 native
  prebuild compatibility (with a typeless-package Node warning). The P5 UI
  migration itself is blocked by upstream provider/semantics/chrome gaps; no
  showcase URL, state key, shared host ABI, Toy ABI, or MoUI app is changed or
  claimed by this checkpoint. See [`docs/moui-ui-migration.md`](moui-ui-migration.md).
- `BrowserCanvasSurface::new_sized(width, height)` is additive;
  `BrowserCanvasSurface::new()` still returns 960×540, `new_sized` remains
  fixed and host-import-free, and `begin_frame` now uses the instance size while
  the host clears the current backing store.
- `BrowserViewport`, `viewport()`, and `set_logical_size(width, height)` are
  additive browser-host APIs. Finite widths clamp to 320–1920 and finite
  heights clamp to 240–1920; non-finite axes fall back independently to 960
  wide or 540 high, matching `new_sized`. Mutable runtime logical dimensions,
  current-logical pointer mapping, `--mo-logical-width` / `--mo-logical-height`
  / `--mo-logical-aspect` CSS custom properties, and the
  `window.__moCreativeViewport` and
  `window.__moCreativeRuntime.setLogicalSize` / `.viewport()` diagnostics are
  additive. Pages that never call the new API keep their historical logical
  size/aspect, pointer mapping, 960×540 default surface, DPR/lifecycle
  defaults, and existing showcase sizing unchanged.
- `local_date_key()` is an additive browser-host API. It returns the current
  local calendar day from one fresh `new Date()` call in `YYYYMMDD` form, with
  MoonBit validation for year `1970..9999` and Gregorian leap-year calendar
  bounds; invalid, malformed, out-of-range, missing, or host-fallback values
  return `19700101`. The `moon_game_canvas.local_date_key` import and
  `window.__moCreativeRuntime.localDateKey()` diagnostic are additive and
  opt-in. No timezone override or caching policy is introduced, and existing
  pages that never call the API keep their previous behavior and runtime
  defaults. This returns a calendar key only; games own daily seed derivation
  and persistence.
- The shared browser host's image cache stats add the boolean
  `window.__moCreativeImageCacheStats.littleEndianWordView`, and Image
  Playground publishes the additive example-local
  `window.__imagePlaygroundUpload` diagnostic (`littleEndianWordView`, `mode`,
  `wordCount`, `chunkCount`). These are browser-host JS details only: the
  fixed ten-parameter `image_chunk` signature, lookup and validation behavior,
  guarded partial-tail/big-endian `DataView` fallback, existing cache counter
  fields/semantics and limits, and the 32-byte ABI stay unchanged. All
  showcase URLs, lifecycle/game-state state keys, MoonBit package symbols and
  `.mbti` declarations, and Toy imports/exports/signatures remain unchanged.
- Image Playground's example-local Toy now renders on demand: its sketch stops
  looping, the surface frame brackets live in the `draw_scene` callback,
  successful uploads mark one pending redraw for the Toy's synchronous
  `runtime_tick(performance.now())`, and filter/strength/reset call a
  synchronous `request_draw()`. This is a behavior change inside
  `examples/image_playground` only and does not alter any public MoonBit
  package symbol or `.mbti` declaration. Showcase URLs,
  lifecycle/game-state state keys (including every
  `window.__imagePlaygroundState` field), the shared Canvas2D host ABI—including
  P2.23's typed-word
  `window.__moCreativeImageCacheStats.littleEndianWordView` and
  `window.__imagePlaygroundUpload` diagnostics—and every Toy import/export name
  and signature remain unchanged. Browser smoke adds the additive in-memory
  report `results["image-playground"].idleRedraw` (written as
  `entries["image-playground"].idleRedraw` in the JSON artifact) and requires
  settled idle uploads, cache hits, drawImage calls, and canvas pixels to stay
  stable; this diagnostic evidence does not change the host ABI.
- Host Frame Player and Video Player's example-local Toys now render on demand:
  both sketches stop looping, the surface frame brackets live in the
  `draw_scene` callback, successful uploads mark one pending redraw for the
  next shared tick (Frame Player) or the synchronous `runtime_tick` in Video
  Player's `uploadDecodedFrame()`, and invalid frames request no redraw.
  Frame Player's initial ready frame, pattern changes, and frame-size changes
  draw synchronously while paused; Video Player's initial frame, seeked frame,
  resumed frames, `requestVideoFrameCallback`, and throttled rAF fallback draw
  synchronously, with an example-local `handleSourceReady()` guard skipping
  later paused `loadeddata`/`canplay` re-uploads so a paused seek draws once.
  Settled paused direct `runtime_tick` calls and idle shared ticks do not enter
  `draw_scene` or call host `#game` `drawImage`. This is a behavior change inside
  `examples/frame_player` and `examples/video_player` only and does not alter
  any public MoonBit package symbol or `.mbti` declaration. Showcase URLs,
  lifecycle/game-state state keys (`window.__framePlayerState`,
  `window.__framePlayerFrameCount`, `window.__framePlayerPerfStats`,
  `window.__framePlayerLifecycle`, `window.__videoPlayerState`,
  `window.__videoPlayerFrameCount`, `window.__videoPlayerPerfStats`, and
  `window.__videoPlayerExportSupport`), the shared Canvas2D host ABI, and every
  Toy import/export name and signature remain unchanged. Browser smoke adds the
  additive in-memory reports
  `results["frame-player"].hostFrameOnDemand` and
  `results["video-player"].hostFrameOnDemand` (written as `entries[...]` in the
  JSON artifact); these deterministic no-idle-draw, wake, and playing draw-count
  checks are diagnostic evidence and do not change the host ABI.
- The showcase copy-integrity and readable-control work is presentational
  HTML/CSS plus example-local JS in the home page, six game/sketch hints, P5
  Playground, and Typography Playground. `.no-break` spans and DOM-node status
  rendering preserve normalized `textContent`, accessible descriptions,
  controls, URLs, state keys, and runtime behavior; the Typography textarea's
  `rows="4"` and P5's `.demo-index` 12 px rule change presentational geometry
  only. No public MoonBit package symbol or `.mbti`, showcase URL,
  lifecycle/game-state state key, shared Canvas2D host ABI, or Toy
  import/export name or signature changed; root `README.md` remains untouched.
- The compact-landscape host-panel pass is CSS-only in the six panel-bearing
  Toy stylesheets plus deterministic browser-smoke coverage. It preserves all
  13 showcase URLs and state keys, the public MoonBit API and `.mbti`
  declarations, the shared host ABI, and Toy import/export names and
  signatures; no wasm bytes change, and root `README.md` remains untouched.
- `publish_state`, `announce`, and `prefers_reduced_motion` are additive host
  helpers. Toys that do not call them keep the lifecycle-only state and their
  previous behavior.
- The runtime recognizes optional `data-logical-width`, `data-logical-height`,
  `data-max-dpr`, and `data-game-state-key` attributes. Missing attributes
  default to 960×540, DPR 2, and the historical lifecycle/game-state keys.
- The runtime's optional `[data-command-deck]` and
  `[data-fullscreen-toggle]` bindings only act on pages that include those
  attributes; pages without them keep their previous chrome and behavior.
- The shared browser runtime's optional ambient score now suspends a running
  `AudioContext` and clears its scheduling interval on hidden
  `visibilitychange` and `pagehide`, preserves `scoreStep` and the single
  bus/master/drone graph, resumes only a previously started score on visible
  or persisted `pageshow` when lifecycle is not hidden, and keeps a persisted
  `pageshow` suspended while `document.hidden` remains true. Hidden cues
  no-op, first-input autoplay and `music_level`/`muted` defaults stay unchanged,
  and the additive example-level `window.__moCreativeScoreLifecycle` diagnostic
  (`pageHidden`, `pageHideSuspended`, `hidden`, `timerActive`, `contextState`,
  `started`) coexists with the unchanged four-field
  `window.__moCreativeScore`. Browser smoke adds deterministic coverage for the
  ambient score lifecycle and cue/storage ABI (#61/#68), command deck and
  Fullscreen bindings (#71), and the existing viewport (#76) and local-date
  (#95) diagnostics, using descriptor-preserving storage/visibility/timer/
  Fullscreen mocks and a smoke-only WebAssembly `runtime_command` proxy on
  fresh pages. The Moon Runner probes record one context/master and three
  drones, 4 resume/4 suspend and 4 timer create/clear calls, hidden cue deltas
  of 0, mute staying silent while active, kind-2 cue tones 3 → 6 after
  suspended visible resume, namespaced integer storage fallbacks, accepted
  deck commands `[7, 9, 8]`, Fullscreen request/exit 1/1, nine proxied packaged
  exports, and restored mocks with zero errors. All 13 showcase URLs, ids,
  titles, lifecycle and game-state state keys, MoonBit package surface and
  `.mbti` declarations, and Toy ABI imports, exports, and signatures remain
  unchanged.
- The existing thirteen showcase URLs, ids, titles, lifecycle keys, and default
  behavior are unchanged.
- Audio Reactive Visualizer adds an optional, example-local self-generated WAV
  fixture decoded by the browser host with `decodeAudioData` and looped through
  `AnalyserNode`. The default synth source, synthetic fallback, runtime audio
  ABI, MoonBit package surface, and showcase URL are unchanged; MoonBit still
  has no audio decoder or MoonBit asset loader.
- Audio Reactive Visualizer's browser Toy suspends its Web Audio graph on
  `visibilitychange` hidden and `pagehide`: it clears the synth pattern timer,
  stops any fixture loop, and suspends a running `AudioContext`. Visible and
  persisted `pageshow` transitions resume enabled audio, reapply routing and
  master gain, and restart the cached fixture loop without another fetch.
  Lifecycle diagnostics (`lifecycleHidden`, `patternTimerActive`,
  `patternStep`) are example-local host state; the audio Toy ABI, showcase URL,
  lifecycle state key, and MoonBit package surface are unchanged.
- Video Player's browser Toy suspends playback on `visibilitychange` hidden and
  `pagehide`: it pauses an actively playing `<video>`, cancels the
  `requestVideoFrameCallback` chain, stops decoded-frame uploads and shared
  runtime ticks, preserves a user-initiated pause, and disposes an active WebM
  recorder on `pagehide`. Visible and persisted `pageshow` transitions resume
  playback only when it was active before suspension, re-register frame
  callbacks, and retry `video.play()` without reloading the source or resetting
  the seek position. Status text distinguishes `正在播放`, `已暂停 paused`, and
  `已挂起（页面隐藏 hidden）`. Lifecycle diagnostics (`lifecycleHidden`,
  `lifecyclePaused`, `resumeAfterLifecycle`) are example-local host state; the
  video Toy ABI, showcase URL, lifecycle state key, and MoonBit package surface
  are unchanged.
- Video Player's browser Toy now also listens for live
  `prefers-reduced-motion` changes: turning reduce on pauses active playback,
  cancels the frame callback chain, shows the reduced-motion gate and limited
  status, and publishes additive example-local `motionPaused` and
  `resumeAfterMotion` diagnostics. Explicit playback under reduced motion is
  allowed; clearing the preference auto-resumes playback that the preference
  paused, preserves a user pause, and resumes after a hidden lifecycle handoff
  once visible. The video Toy ABI, showcase URL, lifecycle state key, and
  MoonBit package surface are unchanged.
- Frame Player's browser Toy now resets WebM export lifecycle state on
  `pagehide` and restores it on persisted `pageshow`: an active recorder is
  disposed, `webmRecording` and the button label/disabled state are cleared, and
  the status reports the interrupted recording; a persisted `pageshow` resets
  host-frame timing, refreshes export capability controls, preserves the
  interrupted status, and a retry creates a fresh recorder and capture stream.
  These are example-local host UI/lifecycle details; the Frame Player Toy ABI,
  showcase URL, lifecycle state key, and MoonBit package surface are unchanged.
- Frame Player's browser Toy now also honors `visibilitychange`: hidden
  visibility resets host-frame timestamps, suspends frame uploads and runtime
  ticks, aborts an active WebM recording through the disposal path, and records
  a `limited` interruption; visible restore clears visibility suspension,
  refreshes export capability controls, preserves the interrupted status once,
  and resumes only playback that is still active and not paused by reduced
  motion. `pagehide` adds `pageHideSuspended` without duplicating a visibility
  interruption, and persisted `pageshow` clears it while refreshing
  host-frame timing and export controls. Additive example-local diagnostics are
  published at `window.__framePlayerLifecycle` with `visibilityHidden`,
  `pageHideSuspended`, `lifecycleHidden`, `exportInterrupted`, and `playing`.
  The showcase URL, shared `window.__framePlayerState` lifecycle state key,
  frame Toy ABI and imports/exports, and MoonBit package surface remain
  unchanged.
- The shared browser runtime now tracks whether a pause came from a live
  `prefers-reduced-motion` transition. Turning reduce on while motion is
  running stops the rAF loop and records that preference pause; clearing reduce
  auto-resumes only that preference-caused pause. An explicit user pause
  survives reduce/clear transitions, explicit playback under reduce continues
  after clear, and pages that start under reduce remain paused after clear
  until resumed from their visible control. Host Frame Player mirrors the
  contract by toggling MoonBit `runtime_is_playing()`, freezing host frame
  uploads under reduce, and auto-resuming preference-paused playback. P5
  Playground, Image Playground, and Typography Playground publish the current
  media-query state on every `change` event, and Audio Reactive Visualizer keeps
  updating its pause/reduced snapshots. No MoonBit package symbol, `.mbti`,
  showcase URL, lifecycle state key, or Toy ABI changed.

The shared browser-host asset contract adds `asset-loader.js`, the Node-side
`asset-contract.mjs`, per-kind byte budgets, stable host error codes, and
per-asset metadata in package/build reports. It adds no MoonBit package symbol
or `.mbti` change, and the image/audio Toy ABIs and showcase URLs are unchanged.
`loadImageRgba` keeps its `loadImageRgba:` error prefix and default 64 MiB RGBA
limit while adding an 8 MiB compressed-image limit, `maxImageBytes`, `signal`,
and stable `code`/`cause` fields. Callers that need to load compressed images
above 8 MiB must raise `maxImageBytes` explicitly.

The shared browser-host export and runtime input hardening changes only invalid
or degenerate host behavior. `createWebmRecorder` clamps finite `fps` to
`1..120`, falls back to `30` for non-finite values, rejects pending or active
`stop()` calls when a recorder reports an error or throws, and makes `dispose()`
idempotent and terminal without downloading partial chunks. Every terminal stop
path—including normal success and empty output—removes recorder listeners and
stops capture tracks, so a later `start()` allocates a fresh stream. The
Canvas2D runtime ignores invalid Unicode scalar values in `text_append`,
normalizes
non-finite colors and font sizes, requires finite positive `draw_image`
geometry, and returns `null` for invalid pointer rectangles instead of
forwarding `NaN`. These are example-level host JS contracts; no MoonBit package
symbol, signature, `.mbti`, showcase URL, state key, or Toy ABI changed.

The shared Canvas2D runtime also fails closed on invalid transform, style,
geometry, and text host inputs. Non-finite or out-of-range transform components
reset to the DPR base transform; stroke widths, font sizes, weights, and letter
spacing use bounded fallbacks so Canvas2D never retains a stale or oversized
style; frame dimensions fall back to the logical size; rectangles, rounded
rectangles, image draws, and text anchors require finite in-range geometry; an
invalid path command suppresses the rest of that path's fill, stroke, and clip,
with invalid clips using the empty clip region; and selector indices, wheel
deltas, and digit key codes require valid finite or integer inputs. Browser
smoke's `canvasHostBoundary` probe verifies these contracts while preserving
finite-input rendering. These are example-level host JS contracts; no MoonBit
package symbol, signature, `.mbti`, showcase URL, state key, or Toy ABI changed.

No root or `p5/` public symbol is removed or renamed by this work. The
《异人棋局·一人之下》 autochess moved to the separate private repository
`wzzc-dev/yiren-autochess`; its rules, paint, and Toy entry are not part of
this repository or the versioned library API.

The `0.1.4` fixed-step and particle hardening changes only undefined or invalid
runtime behavior: non-finite configuration and deltas no longer poison the
accumulator or particle pool. Function names, signatures, finite-input pixel
behavior, the Toy ABI, and showcase URLs are unchanged. Hosts do not need to
migrate.

The geometry hardening changes only undefined, invalid, or degenerate runtime
behavior: `Aabb::new` and `Circle::new` normalize non-finite coordinates,
negative or non-finite extents and radii, and overflowing far edges to finite
zero-extent values; predicates apply the same normalization to public fields.
Zero-extent boxes and zero-radius circles no longer count as overlaps, and
circle distance checks no longer overflow to `Infinity` for large finite
coordinates. Function names and signatures are unchanged, ordinary finite boxes
with positive non-overflowing extents and circles with positive finite radii
keep their previous overlap behavior, and hosts do not need to migrate. Callers
that relied on negative dimensions producing reversed bounds or on zero-radius
point containment must stop doing so.

The playback-clock hardening changes only invalid or degenerate host behavior:
`Sketch::frame(now_ms)` ignores non-finite timestamps without starting `setup`
or advancing frame/millis/delta state, `Sketch::frame_rate` ignores non-finite
or non-positive values, `FramePlayer::advance` ignores non-finite deltas,
`FramePlayer::set_speed` ignores non-finite rates, and
`VideoPlayer::set_frame`/`set_media_time` plus the Toy
`runtime_set_media_time` bridge normalize non-finite media timestamps to `0.0`.
The Platformer Lab advance clock and the Star Merge, Meteor Break, and Moon
Snake Toy clocks ignore non-finite host timestamps in the same way `FrameClock`
already does. Finite timestamps, rates, clamped speeds, frame scheduling,
rendering, function names, signatures, `.mbti`, showcase URLs, state keys, and
the Toy ABI are unchanged; hosts do not need to migrate.

The numeric-input hardening changes only invalid, overflowing, or pathological
inputs: camera shake, offsets, and parallax offsets stay finite; `Rng::range`
and `Rng::int_range` stay within finite bounds without `Int32` subtraction
overflow; non-finite motion configuration falls back to constructor defaults,
non-finite body state resets to `0.0`, single-axis sweeps above 1,024 pixels
are rejected fail-closed, hitboxes above 4,096 tiles are treated as blocked,
out-of-range tile coordinates report no collision, and `camera_clamp_x`
normalizes non-finite arguments; p5 `Random` and `Noise` return finite output,
normalize non-finite coordinates, and cap `Noise::detail` octaves at 16.
Ordinary finite inputs, default motion tuning, Platformer Lab, function names,
signatures, `.mbti`, showcase URLs, state keys, and the Toy ABI are unchanged;
hosts do not need to migrate.

The root math and vector hardening changes only non-finite, overflowing, or
pathological inputs: `Vec2::new` normalizes non-finite components to `0.0`,
methods normalize raw public fields the same way, non-finite scales are
ignored, overflowing component additions or scales retain the previous finite
component, and `length`/`distance` saturate overflowing hypot results at the
finite double maximum. `clamp` saturates non-finite values and bounds (`NaN` to
`0.0`, infinities to finite double bounds) and returns a finite normalized
lower bound for reversed bounds; `lerp` sanitizes endpoints, clamps the amount,
and falls back to weighted interpolation when `stop - start` overflows; and
`smoothstep` sanitizes edges/value and uses a scaled ratio when the edge span
overflows. `ease_out_cubic` resolves non-finite progress to `0.0` or `1.0`.
Ordinary finite inputs whose intermediate arithmetic does not overflow keep
their previous behavior; wide finite `smoothstep` spans and opposite-sign
`lerp` endpoints that previously overflowed now return finite interpolation
values. Function names, signatures, `.mbti`, showcase URLs, state keys, and
the Toy ABI are unchanged; hosts do not need to migrate.

The p5 color and transform hardening changes only invalid, overflowing, or
pathological inputs: raw non-finite `Color` or `ColorRanges` fields normalize
to finite stored channels and bounds across accessors, conversion, `ColorArg`,
`Sketch::image` tints, `ImageSource` draws, and `Recorder` formatting;
non-finite RGB/HSB/HSL inputs clamp to finite channels while finite negative
hues wrap into `[0, 360)`. `Matrix` constructors and operations sanitize
non-finite fields and fall back to identity, `(0.0, 0.0)`, or finite scale
factors on singular or overflowing results, so sketch transform state stays
finite. `Vector` constructors and setters normalize non-finite components to
`0.0`, scalar operands ignore non-finite values, overflow-safe geometry stays
finite, `dot`/`cross`/`mag_sq` saturate to finite bounds, and overflowing
component updates retain the previous finite value. Ordinary finite inputs
keep their semantics, function names, signatures, `.mbti`, showcase URLs,
state keys, and the Toy ABI are unchanged, and hosts do not need to migrate.
Overflow-safe vector magnitude, distance, and angle calculations can differ
from direct squared forms by floating-point rounding in the last bits.

The p5 geometry, text, and recorder hardening changes only invalid,
overflowing, or pathological inputs. `dist3` uses overflow-safe hypot math,
and `round` returns the finite input unchanged when its decimal factor, scaled
value, rounded value, or quotient is non-finite or overflows, while non-finite
inputs keep their prior non-finite result. Path command builders sanitize
`NaN`/infinite coordinates to `0.0`; derived rectangle, ellipse, rounded
rectangle, arc, curve, and spline coordinates saturate at finite bounds; an arc
angle delta that is non-finite or overflows falls back to `TAU`; and
`Path::bounds` sanitizes raw command coordinates while saturating width and
height. `Recorder` sanitizes `set_transform` matrices, formats non-finite
numbers as `0`, and saturates fallback font metrics and equal-advance text
widths; text layout saturates fallback metrics and total height and retains
all lines when `max_height / line_height` is non-finite or exceeds the line
count. `Sketch` keeps canvas, style, geometry, image/text anchors, pointers,
touches, and wheel deltas finite: non-finite canvas axes are unchanged on
resize, non-finite stroke weight and spline tightness setters retain previous
state, `text_size`/`text_leading` ignore non-finite values, `text_size`
saturates its derived leading, `text_font` only accepts finite positive sizes,
`text_height` and `random_max` return finite fallbacks, non-finite or negative
image sizes fall back to source dimensions, and non-finite coordinates sanitize
to `0.0`. Scoped
`Sketch::clip` now records the active transform before the clip path, matching
`clip_path_begin`. Native and wasm-gc `p5` tests cover these guards (110 tests
per target, 13 new regression cases). Ordinary finite inputs keep their
semantics (overflow-safe distance paths may round differently in the last
bits); no public symbol, signature, `.mbti`, showcase URL, state key, or Toy
ABI changed, and hosts do not need to migrate.

The p5 sketch-state hardening changes only invalid, overflowing, or incomplete
reset behavior. `Sketch::frame` reports zero delta for backwards timestamps
and never moves the last draw timestamp backwards, and extreme finite gaps
saturate instead of overflowing. `Sketch::new` clamps negative canvas axes to
`0.0`, `resize_canvas` clamps finite negative axes to `0.0` while ignoring
non-finite axes, and `background`/`clear` forward sanitized non-negative
dimensions. `Sketch::reset_sketch` now restores the loop, frame-rate, timing,
surface transform/blend/smoothing, and input defaults, unwinds unmatched
`push()` saves, and clears the graphics recorder, so reset behaves like a
fresh sketch lifecycle while keeping callbacks and canvas dimensions. Image
drawing sanitizes source dimensions and opacity (`NaN` to `0.0`), and
offscreen replay ignores zero, negative, or non-finite target or recorded
dimensions. Native and wasm-gc `p5` tests cover the new state/replay guards
and the P5 Playground white-box tests verify reset clears held pointer/key
state. Ordinary finite inputs and normal reset flows keep their semantics;
no public symbol, signature, `.mbti`, showcase URL, state key, or Toy ABI
changed, and hosts do not need to migrate.

Toy packaging now fixes every zip entry timestamp at `1980-01-01 00:00:00` and
compares decompressed zip bytes with the staged files, so rebuilding unchanged
sources reproduces identical zip bytes, package reports, SHA-256 values, and
`_site/games.json` `toySha256` entries. `scripts/package-all-toys.mjs` runs two
packaging passes and fails on any drift. No MoonBit package symbol, signature,
`.mbti`, showcase URL, manifest schema, or Toy ABI changed.

Toy packaging also appends a standard wasm `memory` export to every built
`app.wasm` before staging (kind memory, index at the declared internal memory).
This is additive host observability: existing Toy function imports/exports,
host ABIs, showcase URLs, lifecycle keys, and manifest schema are unchanged,
and hosts can now read `instance.exports.memory.buffer` to sample linear
memory. Package reports add `verified.wasmMemoryExport` and `wasmModule`
name/bytes/SHA-256 fields, which are additive JSON metadata.

`ParticleSystem::particles_copy()` is an additive snapshot accessor.
`ParticleSystem::particles()` retains its existing internal-array behavior for
migration and hot-path reading, so no public symbol is removed or renamed and
hosts do not need to migrate.

The fixed-step backlog hardening changes only pathological or repeated-stall
behavior: finite `max_frame_ms` values above
`max(1000, max_steps * step_ms)` ms are clamped to that ceiling, and the
retained accumulator is clamped to `max(max_frame_ms, step_ms)` after each
push so repeated full-cap frames or extreme finite caps cannot grow unbounded
backlog. Function names and signatures are unchanged, caps at or below the
ceiling still clamp incoming deltas the same way, and a fresh push whose
accumulated time stays within the backlog limit advances the same number of
steps. When leftover time plus the next delta exceeds the limit, the excess
catch-up debt is dropped, so a push taken after prior stalls can advance fewer
steps than before. Hosts that intentionally configured caps above the ceiling
must lower the cap, and hosts that relied on accumulating catch-up debt across
frames must call `push` more often or raise `max_steps`.

## Breaking changes

A change is breaking when it removes or renames a public symbol, changes a
public function signature or required behavior, changes a supported target, or
forces existing users to rewrite working code.

For a breaking change:

1. Record it under `Breaking changes` in [`CHANGELOG.md`](../CHANGELOG.md).
2. Add or update a migration guide with the old-to-new mapping.
3. Update examples, tests, and documentation so the new path is exercised.
4. Keep the old path only if it can be implemented honestly and without
   preserving a misleading API.

`0.1.2` does not provide compatibility aliases for the pre-release root
game-engine API. `Game`, `Player`, `LevelGenerator`, `ScoreState`,
`GameConfig`, `GamePhase`, `Obstacle`, `Crystal`, `Chunk`, `ObstacleKind`,
`InputCode`, and `InputAction` are absent from the root package. Moon Runner
symbols live in `examples/moon_runner/game`; see
[`docs/migration-0.1.2.md`](migration-0.1.2.md).

Adding compatibility aliases is an owner decision. If requested later, aliases
would need a separate design, tests, and migration documentation; they must not
be invented as part of an unrelated change.

## Deprecation process

When a replacement exists and keeping the old entry point is practical:

1. Document the replacement and the reason for deprecation.
2. Add a deprecation notice in the API documentation and changelog.
3. Keep the old entry point for at least one minor release where feasible and
   mark it clearly in the generated interface.
4. Remove it in a later minor release and link the migration notes.

The 0.x policy means a deprecation window is a courtesy, not an unconditional
guarantee. Security, correctness, and platform constraints may require a
faster removal; that must be called out in the changelog.

## Reporting a compatibility problem

Open an issue with the package or import path, the version or commit, a
minimal reproduction, and the target (`native`, `wasm-gc`, `wasm`, browser, or
CI tooling). Do not describe a version as released unless the relevant channel
exists: a tag and GitHub Release for GitHub, or a visible registry version on
mooncakes.
