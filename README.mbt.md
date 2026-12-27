# Mo Creative

[![CI](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml)
[![Pages](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml)

**Mo Creative** is a MoonBit creative coding kit. The root package provides
game-independent math, geometry, fixed-step timing, deterministic randomness,
particles, a camera, and portable input events. `p5/` provides a p5-style
drawing layer with color, transforms, paths, text, image filters, offscreen
graphics, and a testable sketch lifecycle. The repository also ships eight
non-game creative examples and five playable examples. The non-game examples
include three p5-style sketches (two generative examples plus the four-in-one
P5 Playground), a procedural host-frame player, and a browser-video player that
decodes a local WebM with a hidden `<video>`
element, an image playground where the browser decodes a PNG and MoonBit
filters the RGBA pixels, and a typography playground where Canvas2D
`measureText` supplies font metrics while MoonBit performs line layout, plus an
audio-reactive visualizer where Web Audio supplies RMS, band, centroid, and
32-bin FFT features while MoonBit smooths them and drives p5 drawing. The games
demonstrate the kit but are not the product identity.

Online showcase: **https://moui-mbt.github.io/mo_creative/**

**Docs:** [API](docs/api.md) · [Install](docs/install.md) ·
[Compatibility](docs/compatibility.md) · [Contributing](CONTRIBUTING.md) ·
[Roadmap](docs/roadmap.md) · [Release runbook](docs/release.md) ·
[Host frames and export](docs/video.md) · [0.1.2 migration](docs/migration-0.1.2.md) ·
[Host images and filters](docs/image.md) ·
[Host text metrics and layout](docs/typography.md) ·
[Host audio features and ABI](docs/audio.md) ·
[Host asset loading and budgets](docs/assets.md) ·
[p5 drawing and migration](docs/p5.md) ·
[Changelog](CHANGELOG.md)

## Gallery

| Creative sketch | Creative sketch |
|---|---|
| ![Generative Orbit](docs/images/generative-orbit.png) | ![Particle Type](docs/images/particle-type.png) |
| Seed-driven noise orbits and HSB color | Pointer-reactive particle lettering |

| P5 Playground |
|---|
| ![P5 Playground](docs/images/p5-playground.png) |
| Four switchable p5-style sketches: Shapes with pointer trails and offscreen image/graphics badges, Flow with 300 noise-driven particles, Bouncing Balls with gravity/collision/pointer repulsion, and a 20-second Introduction loop. The browser only executes Canvas2D Surface commands |

| Host frame player | Video player |
|---|---|
| ![Host Frame Player](docs/images/frame-player.png) | ![Video Player](docs/images/video-player.png) |
| Browser-generated RGBA frames drawn by `p5.Image`; PNG/WebM export stays on the browser host | Browser `<video>` decodes a local VP9 WebM into RGBA frames for the same `p5.Image` drawing path |

| Host image playground |
|---|
| ![Image Playground](docs/images/image-playground.png) |
| Browser `fetch` + `createImageBitmap` decode a self-generated PNG into RGBA8; MoonBit `p5.Image` applies grayscale, invert, threshold, and box-blur filters, with reset and PNG export |

| Host typography playground |
|---|
| ![Typography Playground](docs/images/typography-playground.png) |
| Browser Canvas2D `measureText` supplies real font metrics; MoonBit lays out wrapping, alignment, line height, and letter spacing with p5 text APIs; the browser draws with local system font stacks and exports PNG. The page labels the boundary `host font metrics, no MoonBit shaping` |

| Host audio visualizer |
|---|
| ![Audio Reactive Visualizer](docs/images/audio-reactive-visualizer.png) |
| Browser Web Audio generates oscillators plus seeded noise or decodes the self-generated `assets/sample.wav` loop with `decodeAudioData`; `AnalyserNode` supplies RMS, peak, bands, spectral centroid, and 32 FFT bins; MoonBit only receives normalized feature numbers, smooths state, detects bass transients, and draws with p5. There is no MoonBit audio decoder or external runtime |

| Playable example | Playable example |
|---|---|
| ![Moon Runner](docs/images/moon-runner.png) | ![Star Merge](docs/images/star-merge.png) |
| One-thumb lunar runner with seeded levels | 4×4 merge puzzle with score and restart |

| Playable example | Playable example |
|---|---|
| ![Meteor Break](docs/images/meteor-break.png) | ![Moon Snake](docs/images/moon-snake.png) |
| Paddle, meteor ball, brick waves, and lives | Grid snake with growth and collision |

| Platformer Lab |
|---|
| ![Platformer Lab](docs/images/platformer-lab.png) |
| Fixed 120 Hz platformer motion kernel with gravity, swept axis-by-axis AABB, coyote time, jump buffering, and variable jump height; the example adds coins, fall respawn, and a goal portal |

The screenshots are generated from the built `_site/` by
`npm run smoke:screenshots`; they are not hand-supplied marketing images. This
Mooncakes README keeps plain PNG Markdown, while the GitHub README uses WebP
first; run `npm run images:webp` after refreshing the screenshots to update the
GitHub assets and the responsive 640w/960w showcase poster variants.

## Layers

- **Root `moui-mbt/mo_creative`**: the generic creative core. Its public API is
  `Aabb`, `Circle`, `Vec2`, math/interpolation helpers, `Camera`, `FixedStep`,
  deterministic `Rng`, `ParticleSystem`, `InputEvent`, and key/pointer
  normalization. It contains no `Game`, `Player`, level, score, or Moon Runner
  rules.
- **`p5/`**: the in-repo p5-style color, math, path, transform, surface, text,
  p5 image pixel access, sticky tint, offscreen graphics replay, `Sketch`, and
  headless `Recorder` layer.
- **`sketch/`**: a generic host-side fixed-step `FrameClock`; no game rules or
  game-specific paint functions.
- **`motion/`**: a pure fixed-tick platformer motion kernel with gravity,
  swept axis-by-axis AABB, coyote time, jump buffering, and variable jump
  height. It has no level format, coins, goal, renderer, or input backend.
- **`examples/`**: three creative sketches, a host-frame player, a browser-video
  player, a host-image + MoonBit-filter playground, a host-text-metrics +
  MoonBit-layout playground, a Web Audio feature + MoonBit-state visualizer,
  five playable examples, and their Toy hosts. Moon Runner rules live in
  `examples/moon_runner/game/`; its p5 paint layer lives in
  `examples/moon_runner/sketch/`.
- **`showcase/`**: the GitHub Pages site. The build stages all thirteen Toys into
  `_site/`.

Dependencies point one way: the root package imports only MoonBit core, `p5/`
does not depend on the root package, `sketch/` depends on the root, and examples
may depend on the root, `p5/`, and the generic parts of `sketch/` and `motion/`.
`motion/` depends on the root. The root never imports `examples/`, `p5/`,
`sketch/`, or `motion/`.

## Quickstart

Requirements:

- MoonBit CLI with `moonc` at least `1.0.0-rc3`, pinned to
  `1.0.0-rc3+59b6157b9` in `.moonbit-toolchain`;
- Node.js 22.12+ for showcase, packaging, Playwright smoke/axe, and the local
  static server.

> **Release status:** `0.1.4` is the current release. The repository version is
> `0.1.4`; that release snapshot contains thirteen entries, and current `main`
> keeps the same thirteen entries. The annotated `v0.1.4` tag points
> at the release commit, the
> [GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
> is public, and [mooncakes](https://mooncakes.io/moui-mbt/mo_creative) lists
> `0.1.4` with a successful build. `0.1.2` is the first public GitHub release,
> published with the annotated `v0.1.2` tag and a GitHub Release. `0.1.3` is a
> mooncakes-only early snapshot from 2026-12-12 with the Audio Reactive
> Visualizer as its eleventh entry; it has no `v0.1.3` tag, GitHub Release,
> `motion/`, P5 Playground, or Platformer Lab. See
> [`docs/install.md`](docs/install.md).

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
npm ci
moon version --all
moon check
```

A minimal generic creative sketch using the root core and `p5` (headless, and
usable directly in a native test):

```moonbit nocheck
import {
  "moui-mbt/mo_creative" @core,
  "moui-mbt/mo_creative/p5" @p5,
}

let recorder = @p5.Recorder::new()
let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
let clock = @core.FixedStep::new()
let rng = @core.Rng::new(0xB11B)
let camera = @core.Camera::new()

sketch.setup(fn(p) {
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  camera.shake(8.0, 0.5)
})
sketch.draw(fn(p) {
  let steps = clock.push(16.6667)
  for _ in 0..<steps {
    camera.update(clock.step_seconds())
  }
  let offset = camera.offset()
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  p.push()
  p.translate(480.0 + offset.x, 270.0 + offset.y)
  p.fill(@p5.Color::rgb(121.0, 230.0, 255.0))
  p.circle(rng.range(-160.0, 160.0), rng.range(-90.0, 90.0), 28.0)
  p.pop()
})

ignore(sketch.frame(0.0))
ignore(sketch.frame(16.6667))
for event in recorder.snapshot() {
  println(event)
}
```

Build and preview the showcase:

```sh
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run serve
```

Open `http://127.0.0.1:8080/`; `app.wasm` must be loaded over HTTP, not
`file://`. `npm run serve` also implements HTTP byte ranges, which the video
player needs for reliable seeking; Python's `http.server` does not. Browser
checks and screenshots:

```sh
npx playwright install chromium
npm run smoke
npm run smoke:screenshots
npm run images:webp
```

`npm run smoke` uses Playwright Chromium to load the index, all eight non-game
examples, and all five playable examples; it also holds the first Generative
Orbit request under a simulated clock to verify the home hero's 12-second
timeout, assertive alert, focused retry, retry load, focus restoration, and
desktop/mobile mode-change cleanup. `npm run smoke:screenshots` also refreshes
the `docs/images/*.png` files referenced above. Smoke also gates deterministic
copy integrity at 1280×800, 390×844, 320×667, and 844×390: normalized
`textContent` equality and single-line `.no-break` spans for the home headings,
six game/sketch hints, and P5 static/dynamic statuses built with DOM text nodes
and spans; computed `.demo-index` font size >= 12 px; and the unclipped
four-row Typography textarea (`clientHeight=87`, `scrollHeight=87` at all four
viewports, with the default text intact through fill/apply/restore). Smoke
also sweeps the six panel-bearing entries at 600×360, 667×375, 768×360,
844×390, 900×420, and 960×430: compact landscape requires a side-by-side
top-aligned canvas and 280–320 px panel, a stage width equal to both columns
plus the 6 px gap, a sticky 8 px shell visible on initial load and after bottom
scrolling, 44×44 controls with no overflow or overlap, 12 px labels, and an
unclipped four-row Typography textarea. The 2026-12-22 rebuild measured shell
widths 298–568.9 px, panel widths 280/303.8/320 px, zero overlap, 5–11 visible
controls per entry, and Typography 87/87 px at every compact size; 568×320
remained stacked. Updated `_site` totals 5,266,749 B across 129 files (+3,589
B), and the 13 Toys package to 800,004 B (+575 B) across two byte-identical
runs; the full ZIP hash table is in `docs/performance.md`.

## Version and migration

`0.1.2` is the first public GitHub release and already uses the generic
creative core; the root package is no longer a Moon Runner-specific API.
`0.1.3` is a mooncakes-only audio snapshot. The `0.1.4` release
consolidates the host-audio example, the generic p5 migration and P5
Playground, a reusable platformer motion kernel, the unified browser runtime,
and the Toy input-safety fix without changing that generic root boundary or
removing symbols published in `0.1.3`. `Game`,
`Player`, `LevelGenerator`, `ScoreState`, `GameConfig`, `GamePhase`,
`Obstacle`, `Crystal`, `Chunk`, `ObstacleKind`, and
`InputCode`/`InputAction` are not defined by the root package.

- Moon Runner rules and its `Runner` driver: `examples/moon_runner/game`;
- Moon Runner p5 paint: `examples/moon_runner/sketch`;
- `ParticleKind::Crystal` is now the reusable `ParticleKind::Glow`;
- root input is `InputEvent` plus `key_event`/`pointer_event`/`normalize_key`;
  each game maps those events to its own semantic actions.

See [`docs/migration-0.1.2.md`](docs/migration-0.1.2.md) for the full symbol
map, a generic sketch example, and a Moon Runner migration example. No
compatibility aliases for the old pre-release root symbols are provided in
`0.1.2`. The version and deprecation policy is in
[`docs/compatibility.md`](docs/compatibility.md); historical changes are in
[`CHANGELOG.md`](CHANGELOG.md).

## Supported targets

| Package | Targets |
|---|---|
| Root, `p5/`, `sketch/` | `native`, `wasm-gc`, `wasm` |
| Eight non-game example cores (including frame/video players, image playground, typography playground, the audio visualizer, and P5 Playground) | `native`, `wasm-gc`, `wasm` |
| `examples/moon_runner/game` and `examples/moon_runner/sketch` | `native`, `wasm-gc`, `wasm` |
| `motion/` and Platformer Lab game/sketch | `native`, `wasm-gc`, `wasm` |
| The other three game cores | `native`, `wasm-gc`, `wasm` |
| `examples/browser_canvas/` and thirteen `toy_wasm/` roots | `wasm-gc` |

CI explicitly tests the root, `p5/`, `sketch/`, Moon Runner game/sketch, the
`motion/` and Platformer Lab packages, the other three game cores, and all
eight non-game example cores under native and wasm-gc. Toys are built and
packaged under wasm-gc only.

## Creative sketches

### Generative Orbit

`examples/generative_orbit` uses 84 particles in a seeded noise flow field.
Each frame updates orbit radius, HSB hue, size, and rotation. The same seed
produces identical particle snapshots and `Recorder` output.

APIs: `noise_seed`, `noise`, `Random::range`, `ColorMode::HSB`, `fill`,
`background`, `push`/`pop`, `translate`/`rotate`, `ellipse`, `circle`, `rect`.

### Particle Type

`examples/particle_type` derives particle targets from an “MO” bitmap mask.
Pointer movement repels particles; spring forces restore the lettering. It has
no score, level, win/loss, or game rules.

APIs: `setup`/`draw`/`frame`, `pointer_move`/`pointer_down`/`pointer_up`,
`Random::range`, `dist`, `constrain`, HSB color, input state, and circle
particles.

Both generative sketches package as independent Toys and have native and
wasm-gc tests. They use `p5` and generic host/root capabilities, not the Moon
Runner packages.

### P5 Playground

`examples/p5_playground` is the twelfth showcase entry. One Toy switches among
four sketches with buttons or keys `1`–`4`: Shapes uses a pointer trail, HSB
orbits, a spline ribbon, outlined text, and offscreen `create_image` /
`create_graphics` badges; Flow drives 300 particles through Perlin noise;
Bouncing Balls combines gravity, wall collisions, and pointer repulsion; the
Introduction loops hero, capability, Surface-target, and closing scenes every
20 seconds. `R` resets, `N` adds a Shapes burst, the wheel changes Flow speed,
and click/space adds a ball.

APIs: `Sketch::create_image`, `Image::get/set/load_pixels/update_pixels/resize`,
`Image::tinted`, `Sketch::create_graphics`, `Sketch::tint`/`no_tint`,
`ImageSource`, `Sketch::image`, HSB, transforms, splines, text, noise, and
pointer/wheel/key input. It imports only `moui-mbt/mo_creative/p5`; there is no
MoUI, TEA, native-host, HTTP, or codec dependency. See [`docs/p5.md`](docs/p5.md).

### Host Frame Player

`examples/frame_player` takes RGBA8 frames generated by the browser, copies them
into `p5.Image`, and draws them through `Sketch::image` /
`Surface.draw_image`. It supports play/pause, speed, pattern, and frame-size
controls. PNG snapshots and WebM recording are browser-host features backed by
`toBlob` / `captureStream` + `MediaRecorder`; there is no MoonBit decoder.
Pattern generation factors column/row trig terms and uses precomputed sine,
atan2, and orbit-distance tables; a 240×135 Chromium benchmark reduced average
Gradient/Plasma/Orbit generation to 0.58/1.53/2.13 ms, and sampled Gradient
pixels matched the prior generator exactly while Plasma and Orbit differed by
at most one channel byte.

The Toy draws on demand: `_start` calls `sketch.no_loop()` before the initial
`draw_frame(0.0)` and installs `draw_scene`, whose
`surface.begin_frame()` / `surface.end_frame()` brackets surround
`player.advance(s.delta_time)` and `player.draw(s)`. `draw_frame(now_ms)` only
calls `ignore(sketch.frame(now_ms))`, and a successful `runtime_frame_end`
marks one pending redraw with `sketch.request_redraw(frames=1)`. A host-frame
upload wakes the next shared-runtime tick, while initial readiness, pattern
changes, and frame-size changes call synchronous `runtime_tick` through
`renderHostFrame(true)` and draw immediately even while playback or shared
motion is paused. Invalid frames preserve the previous frame, report the
existing failure flag, and request no redraw. Settled paused direct ticks and
idle shared ticks do not enter `draw_scene`, call `player.draw`, or invoke the
host `#game` `drawImage`. Lifecycle, visibility, WebM interruption/recovery,
user-pause and reduced-motion intent, and Toy import/export names and
signatures stay unchanged.

On `visibilitychange` hidden and `pagehide`, host-frame uploads and
`runtime_tick` are suspended and `lastFrameNow`/`lastUploadMs` are reset, so the
first visible frame advances zero hidden-gap time instead of the capped 250 ms
delta. An active WebM recording is disposed through the existing teardown path,
the button returns to `录制 WebM` with capability-based disabled state, and
`页面隐藏或卸载，WebM 录制已中止`/`limited` is reported only when a recording
was interrupted. MoonBit playback intent and `resumeAfterMotion` are preserved;
visible restore refreshes export controls, preserves the interrupted status
once, and resumes frames only when playback is still active and not paused by
reduced motion, so a user-paused player stays paused. `pagehide` sets
`pageHideSuspended` without duplicating a visibility interruption, and a
persisted `pageshow` clears it, refreshes timing and controls, and allows a
fresh recorder and capture stream. Additive diagnostics at
`window.__framePlayerLifecycle` report `visibilityHidden`, `pageHideSuspended`,
`lifecycleHidden`, `exportInterrupted`, and `playing`; the shared
`window.__framePlayerState` string remains unchanged.

APIs: `Image::from_rgba`, `Image::to_rgba`, `Image::content_digest`,
`Image::get_pixel`, `Image::set_pixel`, `Rgba`, `Sketch::image`, and the shared
Canvas2D surface. See [`docs/video.md`](docs/video.md) for the frame contract
and export support.

### Video Player

`examples/video_player` uses a hidden `<video muted playsinline loop>` element
to load and decode a self-generated VP9 WebM. `requestVideoFrameCallback`, with
a throttled rAF fallback, samples the decoded video into a 320×180 RGBA frame,
which is uploaded through the same chunk ABI as the frame player. MoonBit stores
it in `p5.Image` and draws it with `Sketch::image` / `Surface.draw_image`; it
never opens or decodes the WebM.

Video Player also renders on demand: `_start` calls `sketch.no_loop()` before
the initial `draw_frame(0.0)`, installs `draw_scene` with the surface frame
brackets around `player.draw(s)`, and leaves `draw_frame(now_ms)` as only
`ignore(sketch.frame(now_ms))`. A successful `runtime_frame_end` marks one
pending redraw, and `uploadDecodedFrame()` wakes it immediately with a
synchronous `api.runtime_tick(performance.now())`, covering the initial frame,
seeked frames, resumed playback, `requestVideoFrameCallback` frames, and the
throttled rAF fallback. Paused direct `runtime_tick` calls and idle shared ticks
draw nothing until another upload commits. `handleSourceReady()` uploads on
initial readiness and while playing, skipping later `loadeddata`/`canplay`
re-uploads while paused so a paused seek draws once. Reduced-motion gate and
auto-resume, user pause, `lifecycleHidden`/`lifecyclePaused`/
`resumeAfterLifecycle`, WebM/PNG export behavior, and Toy import/export names
and signatures remain unchanged.

The page provides play/pause, seek, loop, PNG snapshot, and WebM recording. It
shows a play entry point when autoplay is blocked, reports codec/load failures,
and starts paused with a static first frame under reduced motion. It also
listens for live preference changes: turning reduce on pauses active playback,
cancels frame callbacks, shows the reduced-motion gate and limited status, and
freezes uploads and shared runtime ticks; explicit play under reduce resumes and
hides the gate, and clearing the preference auto-resumes playback only when
reduce caused the pause. When the page becomes hidden or fires `pagehide`, the
Toy pauses an active `<video>`, cancels its frame callback chain, stops uploads
and shared runtime ticks, preserves a user pause, and disposes an active WebM
recorder; visible and persisted `pageshow` transitions resume only previously
active playback without reloading the source or resetting seek. Status text
distinguishes `正在播放`, `已暂停 paused`, and `已挂起（页面隐藏 hidden）`, and
`window.__videoPlayerState` exposes `reducedMotion`, `motionPaused`,
`resumeAfterMotion`, `lifecycleHidden`, `lifecyclePaused`, and
`resumeAfterLifecycle`. The asset and budget/codec/hosting requirements are
documented in
[`examples/video_player/README.md`](examples/video_player/README.md),
[`docs/video.md`](docs/video.md), and [`docs/assets.md`](docs/assets.md).

### Image Playground

`examples/image_playground` is the ninth showcase entry and the first image
file-loading path. The browser fetches `assets/sample.png`, decodes it with
`createImageBitmap` (falling back to `<img>` + `decode()`), extracts straight
RGBA8 through Canvas2D `getImageData`, and uploads the pixels through the chunk
ABI. MoonBit receives only `width`, `height`, and RGBA bytes through
`p5.Image::from_rgba`; it never sees a file, URL, or codec handle. Image fetches
use the shared `asset-loader.js` contract: `loadImageRgba` enforces an 8 MiB
compressed-image limit and a 64 MiB RGBA limit, preserves the response
Content-Type, and attaches stable error codes and causes.

The MoonBit side implements grayscale (BT.601 weights), invert, normalized
threshold, and separable box blur with clamped edges, plus opaque, posterize,
erode, and dilate for the existing `Filter` enum. `Image::filter` and the named
wrappers return independent copies; `filter_in_place` mutates. Invalid
parameters raise `ImageError::InvalidFilter` before changing pixels. The page
adds filter/strength controls, reset, and browser PNG export with accessible
names and reduced-motion behavior. The Toy draws on demand: `_start` calls
`sketch.no_loop()` and installs `draw_scene`, which brackets
`surface.begin_frame()` / `surface.end_frame()` around `player.draw`, and the
exported `runtime_tick(now_ms)` only calls `ignore(sketch.frame(now_ms))`.
Successful `runtime_frame_end` marks one pending redraw with
`sketch.request_redraw(frames=1)` so the Toy's synchronous
`runtime_tick(performance.now())` draws the uploaded image once; invalid frames
do not request redraw. Filter, strength, and reset call `request_draw()`
(`sketch.request_redraw(frames=1)` plus synchronous `draw_frame(0.0)`), so those
updates draw immediately even when shared motion is paused or reduced. Settled
idle shared ticks continue to call `runtime_tick` cheaply but perform no
`player.draw`, host image-cache lookup, or canvas draw. `player.draw` output,
background color, filter semantics, PNG snapshots,
`window.__imagePlaygroundState`, and the additive
`window.__imagePlaygroundUpload` diagnostics are unchanged. The shared host
caches uploaded images by
`Image::content_digest()`, so an unchanged filtered frame does not repeat the
RGBA export or chunk upload. On little-endian browser hosts, `uploadImage`
creates one `Uint32Array` view over the decoded RGBA buffer and sends full
eight-word chunks directly to `runtime_frame_chunk`, padding at most one final
tail chunk; big-endian hosts keep the `packWord` byte loop. The shared host's
`image_chunk` writes full chunks through a `Uint32Array` word view on
little-endian hosts while keeping a guarded little-endian `DataView` fallback
for big-endian hosts and partial tails. Additive diagnostics
`window.__moCreativeImageCacheStats.littleEndianWordView` and
`window.__imagePlaygroundUpload` (`littleEndianWordView`, `mode`, `wordCount`,
`chunkCount`) expose the selected path; the 32-byte ABI, cache bounds, and
`window.__imagePlaygroundState` are unchanged. See [`docs/image.md`](docs/image.md) and
[`examples/image_playground/assets/README.md`](examples/image_playground/assets/README.md).

### Typography Playground

`examples/typography_playground` is the tenth showcase entry and the first host
text-metrics path. The browser surface measures every candidate line with
Canvas2D `measureText`, reports ascent/descent/line gap for a `"Mg"` probe, and
draws the final lines with the same local system font stack. It keeps one live
host text handle, returns cached widths for exact duplicate text+font, and
appends only the new suffix for prefix-extending candidates while Canvas2D
still measures the exact whole candidate. MoonBit stores
`FontSpec`/`TextMetrics`, wraps by word or character, preserves explicit
newlines, applies left/center/right alignment, line height, and letter spacing,
and never reads a font file or performs shaping. When `max_height` clips a long
paragraph, layout stops once the retained lines are filled and avoids measuring
discarded text.

The page exposes editable text, font size, line height, letter spacing, wrap
width, alignment, family, and weight controls, plus PNG snapshot export. Empty
text and font-stack failures have explicit status messages. The UI labels the
boundary `host font metrics, no MoonBit shaping`. Player-edited text in the
Bilibili Toy is submitted explicitly and checked with the official
`checkInputSafety` SDK; `ok` is the only state that reaches the MoonBit text
ABI, while rejected, unavailable, rate-limited, and oversized input keep the
previous text. Non-Bilibili showcase hosts use an explicit preview mode. See
[`docs/typography.md`](docs/typography.md) for the ABI, fallback, browser
differences, and shaping limits, and
[`docs/bilibili-toy-input-safety.md`](docs/bilibili-toy-input-safety.md) for the
SDK contract.

### Audio Reactive Visualizer

`examples/audio_reactive` is the eleventh showcase entry and the first
host-audio path. The browser lazily creates an `AudioContext` after a user
gesture and can generate oscillators plus seeded noise (the default
`Oscillator + seeded noise` source) or fetch and decode the self-generated
deterministic 2.0 second loop `assets/sample.wav` through the shared
`loadAudioBuffer` helper (`decodeAudioData`, 2 MiB audio budget), playing it
through a looping `AudioBufferSourceNode` (`assets/sample.wav loop`).
Both sources feed the same `AnalyserNode` with `fftSize = 1024` to extract RMS,
peak, bass/mid/treble energy, spectral centroid, and 32 log-spaced FFT bins. It
sends the normalized `0..=1` numbers through a staged runtime ABI:
`runtime_audio_begin`, exactly 32 ordered `runtime_audio_bin` calls, then
`runtime_audio_commit`.

MoonBit copies the features into `AudioFeatures`, smooths them in
`AudioReactiveVisualizer`, detects simple bass transients, keeps a seeded
energy history, and draws a radial spectrum, bass-driven core, orbiting
accents, and history bars. It never opens an audio file, creates an
`AudioContext`, decodes samples, or reads a codec handle. Before audio is
enabled, the host sends a deterministic synthetic feature signal so the page
still animates without autoplay. Selecting the fixture while sound is disabled
stays silent and does not fetch; enabling decodes and loops the WAV, a decoded
buffer is cached across source switches and mute/unmute, and a decode failure
reports an error with a stable `fixtureErrorCode` without replacing the running
oscillator/noise signal. When the page becomes hidden or fires `pagehide`, the
Toy clears its synth pattern timer, stops any fixture loop, and suspends a
running `AudioContext`; visible and persisted `pageshow` transitions resume
enabled audio and restart the cached loop without another fetch. See
[`docs/audio.md`](docs/audio.md) for the analyser mapping, packet contract,
fixture boundary, page lifecycle, fallback, and control behavior, and
[`docs/assets.md`](docs/assets.md) for the shared loader contract.

## Playable examples

| Example | Rules | Input |
|---|---|---|
| Moon Runner | One-thumb endless runner, crystal combo, obstacles, acceleration | Tap / Space jump, second tap or hold to dash, P pause, R restart |
| Star Merge | 4×4 merge puzzle, score, restart | Arrows / WASD / swipe, R restart |
| Meteor Break | Paddle, meteor ball, brick waves, lives | Drag / A D, tap / Space serve, R restart |
| Moon Snake | Grid snake, food growth, collision | Arrows / WASD / swipe, R restart |
| Platformer Lab | 120 Hz platformer with coins, fall respawn, a goal portal, and a visible coyote/buffer HUD | A / D or arrows move, Space / W jumps, R restarts, touch moves on the left/right thirds and jumps in the middle |

They reuse the generic root capabilities for fixed step, seeded state,
AABB/circle collision, particles, camera, and the Canvas2D Toy bridge, but each
game owns its rules package. Platformer Lab additionally reuses the `motion/`
kernel. Every Toy imports the same `examples/browser_canvas/runtime.js` for
wasm loading, Canvas2D imports, opt-in host capabilities, the rAF driver, page
lifecycle cleanup, live reduced-motion handling, and raw input forwarding.
Those optional capabilities cover `play_sound`, namespaced integer storage, a
first-gesture ambient score, `[data-command-deck]` / `[data-fullscreen-toggle]`
page chrome, live viewport metrics, and `local_date_key`; semantic key, pointer,
drag, and pause mappings stay in MoonBit. The ambient score starts only after
the first `pointerdown`/`keydown`, stops its interval and suspends a running
`AudioContext` while `pageHidden || pageHideSuspended`, resumes only a
previously started score on visible `visibilitychange` or persisted `pageshow`
when lifecycle is not hidden, keeps persisted `pageshow` suspended while
`document.hidden` is true, and suppresses cues while hidden. Muted or
non-positive `music_level` keeps `level`/`gain` at 0 while the timer may stay
active; finite levels clamp to 0–1 with default 0.4. `window.__moCreativeScore`
keeps its exact `kind`, `started`, `gain`, and `level` fields, while additive
`window.__moCreativeScoreLifecycle` reports `pageHidden`,
`pageHideSuspended`, `hidden`, `timerActive`, `contextState`, and `started` as
an example-level browser diagnostic, not a MoonBit API. They remain examples
and do not define the kit's public API.

The 《异人棋局·一人之下》 autochess has moved to the separate private repo
`wzzc-dev/yiren-autochess` and is no longer a public showcase or Toy entry here.

## p5 drawing layer

- **Color**: `Color` stores normalized sRGB and alpha; `color_mode` controls
  input interpretation. Hex/named parsing, RGB/HSB/HSL conversion, channel
  accessors, alpha clamping, and `Color::lerp` are covered by tests. Raw
  non-finite `Color` and `ColorRanges` fields normalize across accessors,
  conversion, `ColorArg`, explicit image tints, and `Recorder` formatting.
- **Math**: `degrees`, `radians`, `map`, `lerp`, `constrain`, `norm`, `dist`,
  `dist3`, `mag`, `fract`, `round`, `Random`, `Noise`, `Vector`, and 2D
  `Matrix` composition/inversion. `Matrix` and `Vector` constructors and
  operations sanitize non-finite fields and return finite identity, vector,
  distance, angle, or scale results for invalid or overflowing inputs. `dist3`
  uses overflow-safe hypot math, and `round` returns a finite input unchanged
  when its decimal factor, scaled value, rounded value, or quotient overflows
  or becomes non-finite.
- **Path**: `MoveTo`, `LineTo`, `QuadTo`, `CubicTo`, `Close`; polygon, rect,
  rounded rect, ellipse, arc (`Open`/`Chord`/`Pie`), Bézier, and bounds.
  Command builders sanitize non-finite coordinates to `0.0`, rectangle,
  ellipse, rounded rectangle, and arc helpers saturate derived coordinates,
  non-finite or overflowing arc angle deltas fall back to a full `TAU` sweep,
  and `bounds` sanitizes raw commands while saturating width/height.
- **Transforms**: `push`/`pop`, `translate`, `rotate`, `scale`, `shear`,
  `apply_matrix`, `reset_matrix`, with the current `Matrix` observable through
  `get_matrix`; non-finite arguments keep the active matrix finite. Scoped
  `clip` records the active transform before the clip path, matching
  `clip_path_begin`.
- **Sketch lifecycle**: `setup` once, `draw` per frame, frame/delta/millis,
  looping, redraw scheduling, pointer/touch/key/text state, and frame timing.
  `Sketch::new` maps non-finite or negative canvas axes to `0.0`;
  `resize_canvas` ignores non-finite axes and clamps finite negative axes to
  `0.0`; `background`/`clear` forward sanitized non-negative dimensions.
  `Sketch::frame` ignores non-finite timestamps, reports zero delta for
  backwards timestamps without moving the last draw timestamp backwards, and
  saturates extreme finite gaps. `Sketch::reset_sketch` reruns `setup`,
  restores default style, loop/frame-rate, and surface state, unwinds unmatched
  `push()` saves, and clears input, shape, spline, and graphics-recorder state
  while keeping callbacks and canvas dimensions. Non-finite stroke weight and
  spline tightness setters retain previous state; rectangle/ellipse frames,
  corner radii, circle fast paths,
  curves, splines, and pushed spline vertices sanitize or saturate geometry.
  Pointer, click, double-click, wheel, and touch inputs sanitize non-finite
  coordinates or deltas, and moved deltas use safe subtraction.
- **Surfaces**: `Surface` is the host protocol. `Recorder` logs deterministic
  drawing calls for tests; `NullSurface` is the no-op fallback.
  `Recorder::set_transform` sanitizes raw matrices, numeric log fields format
  non-finite inputs as `0`, and `Recorder`/`NullSurface` sanitize fallback font
  spacing and saturate fallback metrics and equal-advance text widths.
- **Text and layout**: `FontSpec`, `TextMetrics`, `TextStyle`, `HAlign`, and
  `VAlign`; `Sketch::measure_text`/`text_width`/`text_height`, and
  `Sketch::layout_text` wrap by word or character with explicit newlines,
  alignment, line height, and letter spacing. The browser surface uses
  Canvas2D `measureText`; `Recorder`/`NullSurface` use a deterministic
  equal-advance fallback that is not real font measurement. `text_size` and
  `text_leading` ignore non-finite values, `text_font` accepts only finite
  positive sizes, `text_letter_spacing` maps invalid spacing to `0.0`,
  `text_height` uses finite positive metrics/leading or a saturated fallback,
  text anchors sanitize and baseline offsets use safe arithmetic, fallback
  metrics and total layout height saturate, and a non-finite or oversized
  `max_height / line_height` quotient retains all lines.
- **Image**: a CPU-backed RGBA8 container with `Image::new`, `from_rgba`,
  `copy`, `width`, `height`, `to_rgba`, `content_digest`, `get_pixel`,
  `set_pixel`, and `Rgba`, plus `filter` / `filter_in_place` and named
  grayscale, invert, threshold, and blur methods. Filters clamp channels,
  preserve or blur alpha according to the filter, and raise
  `ImageError::InvalidFilter` on invalid parameters. There is still no image
  decoder or `loadImage`; the browser host decodes files through the shared
  budgeted helper documented in [`docs/assets.md`](docs/assets.md).
  `Sketch::image` sanitizes anchors and source dimensions, clamps opacity
  (`NaN` to `0.0`), and falls back to source dimensions when width/height are
  non-finite or negative; direct `ImageSource::draw_as_image` calls sanitize
  anchors, sizes, and opacity, and replay ignores zero, negative, or
  non-finite offscreen graphics dimensions.

## Creative core

The root package exposes:

- `Aabb`, `Circle`, `Vec2`, `clamp`, `lerp`, `ease_out_cubic`, `smoothstep`,
  and `parallax_offset`, with non-finite input normalization and overflow-safe
  `Vec2` length/distance, interpolation, and smoothstep math that keeps results
  finite;
- `Camera` and its deterministic decaying shake;
- `FixedStep`, including host-stall clamping, an adaptive finite frame-cap
  ceiling (at least 1000 ms), bounded retained leftover time, and
  pathological-delta sanitization;
- deterministic `Rng` and seeded `ParticleSystem`;
- `ParticleKind::{Dust, Spark, Glow, Debris}`;
- `InputEvent::{KeyDown, KeyUp, PointerDown, PointerUp}` with
  `key_event`, `pointer_event`, and `normalize_key`.

Game rules, level generation, scoring, and semantic runner input are deliberately
kept in examples. `sketch/` only adds the host-facing `FrameClock`.

## Showcase and Toy packages

![Mo Creative showcase](docs/images/showcase.png)

`node scripts/build-showcase.mjs` packages all thirteen Toys and stages:

```text
_site/sketches/generative-orbit/
_site/sketches/particle-type/
_site/sketches/p5-playground/
_site/demos/frame-player/
_site/demos/video-player/
_site/demos/image-playground/
_site/demos/typography-playground/
_site/demos/audio-reactive-visualizer/
_site/games/moon-runner/
_site/games/star-merge/
_site/games/meteor-break/
_site/games/moon-snake/
_site/games/platformer-lab/
```

It writes `_site/games.json` with the original `games` entries plus
platformer-lab, the existing two `sketches` entries plus
p5-playground, and the
`demos` array containing frame-player, video-player, image-playground,
typography-playground, and audio-reactive-visualizer.
Validation rejects missing or
absolute assets, external runtime URLs, source maps, forbidden files, and
packages over 50 MiB. The only external runtime allowlist entry is the official
Bilibili Toy SDK URL used by the typography input-safety guard.

Each example has its own packager:

```sh
node examples/generative_orbit/package-toy.mjs
node examples/particle_type/package-toy.mjs
node examples/p5_playground/package-toy.mjs
node examples/frame_player/package-toy.mjs
node examples/video_player/package-toy.mjs
node examples/image_playground/package-toy.mjs
node examples/typography_playground/package-toy.mjs
node examples/audio_reactive/package-toy.mjs
node examples/moon_runner/package-toy.mjs
node examples/star_merge/package-toy.mjs
node examples/meteor_break/package-toy.mjs
node examples/moon_snake/package-toy.mjs
node examples/platformer_lab/package-toy.mjs
```

Outputs are `artifacts/<id>-toy.zip` with JSON reports containing sizes and
SHA-256. Every zip entry uses a fixed `1980-01-01 00:00:00` timestamp, and
`node scripts/package-all-toys.mjs` runs two packaging passes to confirm
unchanged sources produce identical zip bytes and report hashes.
Each packaged `app.wasm` also receives a standard wasm `memory` export
(kind memory, index at the declared internal memory) so browser probes can
read `instance.exports.memory.buffer`; this is additive host observability and
does not change Toy function imports/exports. `npm run memory` audits all 13
modules and `npm run perf` gates real linear-memory growth at 8 MiB.

## Tests and CI

```sh
moon fmt --check
moon check
moon doc
moon test --target native
moon test --target wasm-gc
moon test sketch --target native
moon test sketch --target wasm-gc
moon test p5 --target native
moon test p5 --target wasm-gc
moon test examples/moon_runner/game --target native
moon test examples/moon_runner/game --target wasm-gc
moon test examples/moon_runner/sketch --target native
moon test examples/moon_runner/sketch --target wasm-gc
moon test examples/star_merge/game --target native
moon test examples/star_merge/game --target wasm-gc
moon test examples/meteor_break/game --target native
moon test examples/meteor_break/game --target wasm-gc
moon test examples/moon_snake/game --target native
moon test examples/moon_snake/game --target wasm-gc
moon test examples/generative_orbit/sketch --target native
moon test examples/generative_orbit/sketch --target wasm-gc
moon test examples/particle_type/sketch --target native
moon test examples/particle_type/sketch --target wasm-gc
moon test examples/p5_playground/sketch --target native
moon test examples/p5_playground/sketch --target wasm-gc
moon test examples/frame_player/sketch --target native
moon test examples/frame_player/sketch --target wasm-gc
moon test examples/video_player/sketch --target native
moon test examples/video_player/sketch --target wasm-gc
moon test examples/image_playground/sketch --target native
moon test examples/image_playground/sketch --target wasm-gc
moon test examples/typography_playground/sketch --target native
moon test examples/typography_playground/sketch --target wasm-gc
moon test examples/audio_reactive/sketch --target native
moon test examples/audio_reactive/sketch --target wasm-gc
moon test motion --target native
moon test motion --target wasm-gc
moon test examples/platformer_lab/game --target native
moon test examples/platformer_lab/game --target wasm-gc
moon test examples/platformer_lab/sketch --target native
moon test examples/platformer_lab/sketch --target wasm-gc
npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
npm run perf
npm run a11y
npm run memory
```

Root tests cover geometry/collision, math interpolation, `Vec2`, `Camera`,
`FixedStep`, deterministic `Rng`, particle emission/update/replay, and input
normalization. `p5/` tests cover color and path/transform behavior, sketch
lifecycle, geometry/text/recorder overflow guards, and `NullSurface`. Moon
Runner rule tests moved with `examples/moon_runner/game`; paint smoke tests live in
`examples/moon_runner/sketch`. New soak coverage exercises 100k particle
updates, image copy/export churn around the 64 MiB boundary, and 100k recorder
commands under native and wasm-gc. Image Playground additionally covers host RGBA
uploads through native synthetic frames, filter mixes, thresholds, blur edges,
reset, and invalid-parameter atomicity. Typography covers injected metrics,
explicit and wrapped lines, alignment offsets, line height, letter spacing,
empty text, overlong words, whitespace, and width/height boundaries without
asserting a concrete system font's glyph advances. Audio Reactive Visualizer
covers feature clamping/copying to 32 bins, smoothing, bass transients,
pulse/energy history, control bounds, deterministic recorder output, and a
fixture-like loop spectrum sequence.
`motion/` covers gravity, swept AABB walls, coyote time, jump buffering,
sub-pixel accumulation, negative tile coordinates, replay determinism, and
camera clamping; Platformer Lab covers level solids, coins, goal state, restart,
and deterministic playback. See
[`docs/performance.md`](docs/performance.md) and
[`docs/accessibility.md`](docs/accessibility.md) for the measurement method, CI
floors, and known limits.

CI jobs:

- `quality`: repository-wide `moon fmt --check`, `moon check`, explicit
  native/wasm-gc package tests, Toy packaging, showcase build, and memory
  smoke;
- `browser-smoke`: Playwright Chromium checks index HTTP 200, no page errors,
  the home hero's guarded and desktop timeout/retry recovery (held first request,
  13-second simulated clock, assertive alert and focused retry, polite status
  with `aria-busy`, `?retry=1`, focus transfer, deactivation and resize cleanup,
  and zero page errors), all thirteen manifest entries load, canvas dimensions
  are 16:9 and reasonable, and rendered pixels are non-blank; the frame player
  also checks its host-frame
  label, playback control, export capability detection, and a 320×180
  Gradient/Plasma/Orbit timing gate (12 fresh samples, average generation below
  12 ms, average total below 25 ms, advancing frames/ticks), and probes the
  frame-visibility lifecycle (`results["frame-player"].frameVisibilityLifecycle`)
  with a fake VP9 `MediaRecorder` installed before load: playing freeze/resume
  over 260 ms, user pause preserved across hide/show, active recording hidden
  teardown and fresh recorder/stream retry with one `host-frame-player.webm`
  download, idle capability-summary recovery without stale interruptions, and
  restored visibility descriptors with zero page errors; it also probes the
  shared Canvas2D host boundary for invalid Unicode, colors, pointer rectangles,
  transforms, stroke and text styles, geometry, paths, clips, image draws, and
  text coordinates while preserving finite-input rendering; the video
  player checks `readyState >= 2`, playback progress, seek, loop, and export
  controls, plus hidden-page pause and frozen frame/perf/runtime ticks, visible
  resume without reload, preserved manual pause, persisted
  `pagehide`/`pageshow` suspend/resume, non-persisted `pagehide` suspension, and
  live `prefers-reduced-motion` pause/resume plus hidden preference handoff with
  frozen uploads/ticks, and zero lifecycle page errors; fresh-page
  `hostFrameOnDemand` probes (`results["frame-player"].hostFrameOnDemand` and
  `results["video-player"].hostFrameOnDemand`) install a pre-load `#game`-only
  `CanvasRenderingContext2D.prototype.drawImage` spy restored in `finally` and
  gate paused idle ticks at zero draws, synchronous pattern/frame-size/seek
  wakes at one upload and one draw, and playing draws equal to committed
  samples with non-blank changed canvases, failing on spy-restore failures or
  page errors; the other twelve entries
  also gate shared reduced-motion recovery (no-preference start, live reduce
  freeze, auto-resume on clear, explicit resume/pause preservation, and live
  P5/Image/Typography/Audio snapshots), with zero uncaught page errors; the
  image playground
  checks the decoded 640×360
  upload, filter controls, canvas pixel changes after filter/strength/reset, and PNG export
  capability, and probes the shared `asset-loader.js` budgets, error codes,
  Content-Length precheck, streaming overflow cancellation, and compressed
  image limit; it also gates the little-endian typed-word full-chunk host path
  and guarded big-endian/partial-tail `DataView` fallback through `imageHostAbi`
  (0 full-chunk DataView writes on little-endian hosts, 4 on a partial 2×2
  tail, full-chunk pixel parity) and a fresh-page `imageWordViewUpload` probe
  (`typed-word-view`, 230,400 words, 28,800 chunks, 0 DataView `setInt32` calls
  for the initial upload and host draw, 0 growth after selecting filter `"2"`
  with unchanged chunk count, restored spy), plus a fresh-page `idleRedraw`
  probe (`results["image-playground"].idleRedraw`, written under `entries` in
  the JSON artifact) with a pre-load `#game`-only `drawImage` spy restored in
  `finally`: 400 ms idle windows must keep uploads/cache hits/drawImage
  calls/canvas hash stable; filter `"2"` must draw synchronously once, upload a
  new digest, and change pixels with hits flat (cache miss); reset must hit the
  cached Grayscale digest, draw synchronously once, keep uploads flat, and
  restore the initial hash, with each phase settling again and cache bounds
  enforced, alongside existing cache-bound, reduced-motion, and asset-loader
  coverage; the typography playground checks
  host `measureText` delivery,
  incremental reuse diagnostics, text/font-size/alignment changes, the
  empty-text state, and PNG export; shared host boundary probes also compare
  an incrementally extended text handle against a fresh handle; the
  audio visualizer checks the synthetic fallback, 32 FFT bins, the
  user-gesture Web Audio start, lazy fixture selection, `decodeAudioData` and
  looping fixture diagnostics and features, cached source switching, mute and
  re-enable loop behavior, hidden-page `AudioContext` suspension and frozen
  timer/fixture/runtime ticks, visible resume without refetch, persisted
  `pagehide`/`pageshow` parity, muted visibility staying suspended until
  explicit re-enable, intensity/palette controls, and pause state, plus routed
  HTTP 404/invalid WAV fixture failures, error UI, synthetic fallback, and
  recovery;
  the shared host probes add `results["moon-runner"].sharedScoreLifecycle`
  (route-intercepted `data-ambient-score`, fake Web Audio/timer globals, and
  controlled visibility: no context/timer before first input, one context and
  active interval at level/gain 0.8 after the first pointer, hidden suspend
  with frozen tones/ticks and hidden cue suppression, visible restore, one
  graph across persisted `pagehide`/`pageshow`, persisted show while hidden
  staying suspended, mute keeping the timer active with zero tones, final
  non-persisted `pagehide` suspension, restored mocks, zero errors),
  `results["moon-runner"].sharedHostAbi` (kind-2 cue with three tones and
  suspended visible resume, namespaced storage round-trip and fallbacks under
  blocked `Storage` methods, restored descriptors, zero errors), and
  `results["moon-runner"].sharedPageTools` (injected command deck with seeded
  title → planning publishing through Enter, all nine packaged WebAssembly
  exports proxied with smoke-only `runtime_command`, suppressed hidden/disabled
  clicks and accepted commands `[7, 9, 8]`, supported and unsupported Fullscreen
  toggle behavior, restored descriptors, zero errors);
  then the job runs `npm run perf`, `npm run a11y`, and `npm run links` and
  uploads all four JSON reports as the `browser-quality-evidence` artifact;
- `platform-matrix`: Ubuntu and macOS check, native tests, and packaging;
- `windows`: Windows `moon check` and wasm-gc compilation/packaging for all
  thirteen Toys; the outcome is written to the job summary.

## Community and support

- [Contributing guide](CONTRIBUTING.md): environment, layout, local checks,
  adding sketches/games/Toys, and pull-request rules.
- [Code of Conduct](CODE_OF_CONDUCT.md): Contributor Covenant 2.1 with a usable
  reporting route.
- [Roadmap](docs/roadmap.md): completed P0.1/P0.2/P2.1/P2.4/P3.1/P3.2/P3.3/P3.4/P3.5/P3.6/P3.7 work and later
  candidates, with no dates promised.
- [Host asset contract](docs/assets.md): browser image/audio loaders, byte
  budgets, stable error codes, and package asset metadata.
- [Hackathon submission map](docs/hackathon-submission.md): the nine current
  MoonBit Hackathon 2026 acceptance checks, registry facts, AI-use statement,
  and acceptance snapshot checklist.
- [Performance gate](docs/performance.md): performance smoke, CI floors, local
  baseline, and soak coverage.
- [Accessibility notes](docs/accessibility.md): landmarks, keyboard paths,
  reduced-motion behavior, and known limits for the thirteen entries.
- [Release runbook](docs/release.md): the completed 0.1.4 release record,
  verification, failure handling, and rollback; release actions remain
  owner-only.
- [API guide](docs/api.md), [install guide](docs/install.md), and
  [compatibility policy](docs/compatibility.md) document the public entry
  points and version rules.
- Use the GitHub issue templates for bugs and feature requests; do not post
  sensitive information in a public issue.

## Current limitations

- No built-in video/image decoder or video player inside MoonBit. The video
  player example lets the browser `<video>` element decode and seek a local
  WebM; MoonBit only receives RGBA frames and draws the pixels.
- PNG and WebM export are browser-host features. Native targets have no encoder;
  WebM requires `MediaRecorder`, `canvas.captureStream`, and a supported MIME
  type, and unsupported browsers report a reason.
- The image playground lets the browser load and decode PNG/JPEG into RGBA
  through the shared `asset-loader.js` contract (8 MiB compressed image limit,
  64 MiB RGBA limit), and MoonBit applies grayscale, invert, threshold, and blur
  filters. MoonBit still has no decoder, `loadImage`, file/URL access, MoonBit
  asset loader, or native export path.
- All audio generation, `AudioContext` setup, FFT analysis, and normalized
  feature extraction happen in the browser host. MoonBit has no audio decoder,
  MoonBit-side audio asset loading, microphone handling, or native audio
  backend. The example ships one self-generated deterministic WAV fixture
  (`assets/sample.wav`) decoded by the browser through shared `loadAudioBuffer`
  (2 MiB audio budget) and uses no CDN or external sound source.
- Text metrics are not built into MoonBit. The typography playground relies on
  browser Canvas2D `measureText` for width, ascent, descent, and line gap; the
  MoonBit side performs simple line layout only. There is no font decoder,
  complex shaping (Arabic/Indic joining), bidirectional text, glyph-level
  kerning/ligature control, or grapheme-cluster segmentation. The actual
  drawing and final line breaks depend on the host font stack and may differ
  across browsers and operating systems.
- No WebGPU/backend switching or native window API; the host supplies a
  `Surface`.
- `motion/` only covers axis-aligned rectangular bodies against solid tiles at
  a fixed tick. Slopes, one-way platforms, ladders, multiple characters, and
  continuous collision bodies are out of scope; Platformer Lab is a kernel
  example, not a general game framework.
- Browser smoke covers Chromium in CI. macOS covers native tests; Windows
  covers `moon check` and wasm-gc Toy packaging, with native tests covered by
  Ubuntu and macOS.
- The root intentionally provides no general game framework. Moon Runner rules
  are an example package, not part of the core public API.
- Bilibili Toy upload, preview, video publication, and exclusivity remain owner
  actions; this repository does not claim they are complete.

Five host routes are implemented: P2.1 procedural host frames, P3.1 browser
`<video>` decoded frames, and P3.2 browser image decode plus MoonBit filters
all enter the same `p5.Image` path; P3.3 browser `measureText` plus MoonBit
text layout enters the p5 text path; P3.4 Web Audio features enter the MoonBit
state and p5 drawing path. The browser host performs exports, audio
generation/analysis, and decoding of the self-generated WAV fixture via
`decodeAudioData`; the cross-cutting P3.7 host asset contract (`asset-loader.js`
and `asset-contract.mjs`) applies byte budgets, stable error codes, and package
asset metadata, documented in [`docs/assets.md`](docs/assets.md). Native
codecs, native export, MoonBit-side audio decoding, MoonBit-side asset loading,
`loadImage`, MoonBit font decoding, and complex shaping remain unimplemented.

## License

Apache-2.0. See [`LICENSE`](LICENSE). Vendored p5 notices are in
[`p5/THIRD_PARTY.md`](p5/THIRD_PARTY.md).
