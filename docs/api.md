# API guide

This is the public entry-point map for Mo Creative. `0.1.2` is the first public
GitHub release. `0.1.3` is a mooncakes-only audio snapshot with no
`v0.1.3` tag or GitHub Release. `0.1.4` is the current release; its annotated
`v0.1.4` tag, the
[GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4),
and the [mooncakes](https://mooncakes.io/moui-mbt/mo_creative) version were all
published on 2026-12-18 for a thirteen-entry snapshot. The current `main` line
keeps the same thirteen-entry showcase. See [`install.md`](install.md) for checkout,
workspace, and registry setup.

## Package map

| Package | Role | Generated interface |
|---|---|---|
| `moui-mbt/mo_creative` | Generic creative core | [`pkg.generated.mbti`](../pkg.generated.mbti) |
| `moui-mbt/mo_creative/p5` | p5-style drawing layer and headless recorder | [`p5/pkg.generated.mbti`](../p5/pkg.generated.mbti) |
| `moui-mbt/mo_creative/sketch` | Host-facing fixed-step `FrameClock` | [`sketch/pkg.generated.mbti`](../sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/motion` | Deterministic fixed-tick platformer motion kernel | [`motion/pkg.generated.mbti`](../motion/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/moon_runner/game` | Moon Runner rules and `Runner` | [`examples/moon_runner/game/pkg.generated.mbti`](../examples/moon_runner/game/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/moon_runner/sketch` | Moon Runner p5 paint entry | [`examples/moon_runner/sketch/pkg.generated.mbti`](../examples/moon_runner/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/star_merge/game` | Star Merge rules | [`examples/star_merge/game/pkg.generated.mbti`](../examples/star_merge/game/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/meteor_break/game` | Meteor Break rules | [`examples/meteor_break/game/pkg.generated.mbti`](../examples/meteor_break/game/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/moon_snake/game` | Moon Snake rules | [`examples/moon_snake/game/pkg.generated.mbti`](../examples/moon_snake/game/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/platformer_lab/game` | Platformer Lab level, pickups, goal, respawn, and fixed-step rules | [`examples/platformer_lab/game/pkg.generated.mbti`](../examples/platformer_lab/game/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/platformer_lab/sketch` | Platformer Lab p5 paint, HUD, and deterministic drawing tests | [`examples/platformer_lab/sketch/pkg.generated.mbti`](../examples/platformer_lab/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/generative_orbit/sketch` | Generative Orbit sketch core | [`examples/generative_orbit/sketch/pkg.generated.mbti`](../examples/generative_orbit/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/particle_type/sketch` | Particle Type sketch core | [`examples/particle_type/sketch/pkg.generated.mbti`](../examples/particle_type/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/frame_player/sketch` | Host-frame player and deterministic playback state | [`examples/frame_player/sketch/pkg.generated.mbti`](../examples/frame_player/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/video_player/sketch` | Browser-decoded video frame container and media-clock state | [`examples/video_player/sketch/pkg.generated.mbti`](../examples/video_player/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/image_playground/sketch` | Host-decoded image container, filter selection, and display state | [`examples/image_playground/sketch/pkg.generated.mbti`](../examples/image_playground/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/typography_playground/sketch` | Host-measured typography parameters, line layout, and display state | [`examples/typography_playground/sketch/pkg.generated.mbti`](../examples/typography_playground/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/audio_reactive/sketch` | Host audio feature state, visualizer, and deterministic drawing | [`examples/audio_reactive/sketch/pkg.generated.mbti`](../examples/audio_reactive/sketch/pkg.generated.mbti) |
| `moui-mbt/mo_creative/examples/p5_playground/sketch` | Four switchable p5-style sketches and their demo state | [`examples/p5_playground/sketch/pkg.generated.mbti`](../examples/p5_playground/sketch/pkg.generated.mbti) |

The examples are maintained as runnable reference packages. They are tested and
kept buildable, but they are not a promise that their internal layout will never
change; see [`compatibility.md`](compatibility.md).

## Root creative core

Import the root package with an alias such as `@core`:

```moonbit
import {
  "moui-mbt/mo_creative" @core,
}
```

The root public surface is grouped as follows. The exact signatures are in
[`pkg.generated.mbti`](../pkg.generated.mbti).

### Math, geometry, and camera

- `Vec2`, `Aabb`, and `Circle` with overlap and distance helpers.
  `Vec2::new` normalizes non-finite components to `0.0`, and vector methods
  normalize raw public fields the same way. Vector arithmetic ignores
  non-finite scales and retains the previous finite component when an addition
  or scale overflows; `length` and `distance` use `@cmath.hypot` and saturate
  overflowing results at `1.7976931348623157e308`.
  `Aabb::new` and `Circle::new` normalize invalid input rather than storing it:
  non-finite coordinates become `0.0`, negative or non-finite widths, heights,
  or radii become `0.0`, and a finite extent whose far edge would overflow is
  treated as `0.0` so bounds stay finite. Geometry methods normalize public
  fields the same way. `Aabb::overlaps` requires positive overlap on both
  axes, so touching edges and zero-extent boxes never overlap;
  `Circle::overlaps` and `Circle::overlaps_aabb` use overflow-safe
  `@cmath.hypot` distances and treat zero-radius circles and zero-extent boxes
  as never overlapping.
- `clamp`, `lerp`, `ease_out_cubic`, `smoothstep`, and `parallax_offset`.
  `clamp` saturates non-finite inputs (`NaN` to `0.0`, infinities to finite
  double bounds) and returns the normalized lower bound for reversed bounds,
  so its result is always finite. `lerp` sanitizes endpoints, clamps the amount
  to `[0, 1]`, and uses weighted interpolation when `stop - start` overflows,
  so opposite-sign finite extremes stay finite. `ease_out_cubic` resolves
  non-finite progress to `0.0` or `1.0`, and `smoothstep` sanitizes edges and
  values and uses a scaled ratio when the edge span overflows.
  `parallax_offset` returns `0.0` for non-finite or overflowing products or
  non-positive layer widths, while finite negative scrolls keep wrapping into
  the layer.
- `Camera` with deterministic decaying shake and offset updates. `shake`
  ignores non-finite strength or duration, `update` ignores non-finite deltas
  and sums that would overflow to non-finite time, and `offset` returns zero
  rather than non-finite offsets.

### Timing and deterministic state

- `FixedStep` with retained accumulator time and host-stall clamping.
  Non-finite `steps_per_second` or `max_frame_ms` configuration falls back to
  the defaults (`60` Hz and `100` ms), `NaN` and negative deltas are ignored,
  `+Infinity` accumulates one clamped frame, finite `max_frame_ms` is clamped
  to `[0, max(1000, max_steps * step_ms)]` ms, where `step_ms` is
  `1000 / steps_per_second` after rate clamping, and the retained accumulator
  is clamped to `max(max_frame_ms, step_ms)` after every push. Huge finite or
  overflowing frame time is therefore clamped so the accumulator remains
  finite, and repeated full-cap frames or pathological caps cannot accumulate
  unbounded backlog. Leftover time still drains on later pushes, and a cap
  below one step still retains enough time to advance.
- `Rng` with deterministic seeded ranges, integer ranges, and chance checks.
  `range` returns `0.0` for non-finite bounds and the lower bound when the
  finite width overflows; `int_range` computes spans in `Double` so the full
  `Int32` interval yields values below `high` instead of overflowing `Int32`
  subtraction; `chance` compares the deterministic unit sample against the
  supplied probability.
- `ParticleSystem` and `ParticleKind::{Dust, Spark, Glow, Debris}`. `NaN`
  updates are ignored, `+Infinity` clears the pool, and non-finite emit
  coordinates, speed, size, or lifetime fall back to finite defaults. Particle
  update compaction drops non-finite pooled records. `particles()` returns the
  internal pooled array for migration and hot-path reading; `particles_copy()`
  returns a deep snapshot whose array and particle fields can be mutated
  without affecting the pool.

### Portable input

- `InputEvent::{KeyDown, KeyUp, PointerDown, PointerUp}`.
- `key_event`, `pointer_event`, and `normalize_key` for host event
  normalization.

The root package imports only MoonBit core. It does not import `p5/`,
`sketch/`, `motion/`, `examples/`, or a concrete platform backend.

## Motion kernel

`moui-mbt/mo_creative/motion` is a pure fixed-tick platformer motion kernel.
Import it with an alias such as `@motion`:

```moonbit nocheck
import {
  "moui-mbt/mo_creative/motion" @motion,
}
```

The package exposes `MotionConfig`, `MotionInput`, `Body`, `Motion::step`, and
`camera_clamp_x`. It owns gravity, terminal fall speed, swept axis-by-axis tile
movement, sub-pixel accumulators, coyote time, jump buffering, and variable jump
height. The caller supplies `solid_at(tile_x, tile_y) -> Bool` and decides level
bounds, pickups, hazards, goals, respawning, rendering, and input mapping.

`examples/platformer_lab` is the reference consumer. Its rules and level live in
`examples/platformer_lab/game`; p5 presentation lives in
`examples/platformer_lab/sketch`. The kernel does not contain Moon Runner,
Platformer Lab, or any other concrete game rules. See
[`motion/README.mbt.md`](../motion/README.mbt.md) and
[`moengine-motion.md`](moengine-motion.md) for the contract and provenance.

Invalid numeric inputs are contained before they reach pixel sweeps:
`MotionConfig::new` and `Motion::step` fall back non-finite tuning values to the
documented constructor defaults, and `Body::new`/`Motion::step` normalize
non-finite body coordinates, velocities, and accumulators to `0.0`. A
single-axis sweep above 1,024 pixels in one tick is rejected fail-closed
(velocity and accumulator reset, position unchanged), a hitbox spanning more
than 4,096 tiles is treated as blocked, tile ranges outside `Int32` coordinates
return no collision, and `camera_clamp_x` normalizes non-finite arguments to
`0.0`. Default tuning, Platformer Lab, and ordinary finite motion keep their
previous behavior.

## p5 drawing layer

Import the layer with an alias such as `@p5`:

```moonbit
import {
  "moui-mbt/mo_creative/p5" @p5,
}
```

The public API in [`p5/pkg.generated.mbti`](../p5/pkg.generated.mbti) covers:

- **Color:** `Color`, `ColorMode` (`RGB`, `HSB`, `HSL`), `ColorRanges`,
  parsing, conversion, alpha, and interpolation. Raw non-finite `Color`
  fields normalize to the stored `[0, 1]` range across accessors, `lerp`,
  tuple conversion, and `ColorArg`; `ColorRanges` constructors map non-finite
  or non-positive bounds to `0.0`, channel mapping returns `0.0` for invalid
  maxima, and RGB/HSB/HSL conversion treats non-finite inputs as finite
  channels with finite negative hues wrapped into `[0, 360)`.
- **Math:** `degrees`, `radians`, `map`, `lerp`, `constrain`, `norm`, `dist`,
  `dist3`, `mag`, `fract`, `round`, `Random`, `Noise`, `Vector`, and 2D
  `Matrix` composition/inversion. `Random::range` returns `0.0` for non-finite
  bounds and `low` when the finite width overflows; `Random::gaussian` falls
  back to mean `0`/sd `1` for non-finite arguments and returns finite output;
  `Noise::detail` caps positive octaves at 16 and ignores non-finite falloff;
  `Noise::noise` normalizes non-finite coordinates to `0.0` and returns finite
  output. `Matrix` constructors sanitize non-finite translations, scales,
  rotations, and shears; `compose` returns identity on overflowing results,
  `inverse` returns identity for non-finite or near-singular determinants and
  overflowing inverses, `transform_point` returns `(0.0, 0.0)` for non-finite
  input or overflowing output, and `scale_factor` stays finite. `Vector`
  constructors and `set` normalize non-finite components to `0.0`, scalar
  methods ignore non-finite scalars, component overflows retain the previous
  finite value, `mag_sq`/`dot`/`cross` saturate to finite bounds, and
  `mag`/`dist`/`normalize`/`limit`/`angle_between` stay finite for extreme
  scales. `dist3` uses overflow-safe hypot math so extreme coordinates stay
  finite; `round` returns a finite input unchanged when its decimal factor,
  scaled value, rounded value, or quotient overflows or becomes non-finite,
  while non-finite inputs retain their prior non-finite result.
- **Paths:** move/line/quadratic/cubic commands, close, polygons, rectangles,
  rounded rectangles, ellipses, arcs, Bézier curves, and bounds. Command
  builders sanitize non-finite coordinates to `0.0`; rectangle, ellipse,
  rounded rectangle, and arc geometry sanitizes inputs and saturates derived
  coordinates; a non-finite or overflowing arc angle delta falls back to a
  full `TAU` sweep; and `bounds` sanitizes raw command coordinates while
  saturating width/height.
- **Transforms:** `push`/`pop`, `translate`, `rotate`, `scale`, `shear`, and
  matrix application. `translate`, `rotate`, `scale`, `shear_x`/`shear_y`, and
  `apply_matrix` keep the active `Matrix` finite for non-finite arguments and
  overflowing composition. Scoped `Sketch::clip` records the active transform
  before the clip path, matching `clip_path_begin`, so both clip entry points
  use the same coordinate space.
- **Sketch lifecycle:** `Sketch`, setup/draw callbacks, frame/delta/millis,
  loop/redraw control, pointer/touch/key/text state, and frame timing.
  `Sketch::frame(now_ms)` returns `false` without starting or advancing state
  for non-finite timestamps; backwards timestamps report a zero delta and do
  not move the last draw timestamp backwards, while extreme finite gaps
  saturate instead of overflowing. `Sketch::frame_rate` ignores non-finite or
  non-positive values. `Sketch::reset_sketch` reruns `setup` on the next frame,
  restores default drawing, loop, frame-rate, and surface transform/blend/
  smoothing state, unwinds unmatched `push()` saves, and clears pointer,
  touch, key, focus, text-input, shape, spline, and graphics-recorder state
  while keeping callbacks and canvas dimensions. `Sketch::new` sanitizes canvas
  dimensions (non-finite or negative axes become `0.0`), `resize_canvas`
  ignores non-finite axes and clamps finite negative axes to `0.0`, and
  `background`/`clear` forward sanitized non-negative dimensions.
  `stroke_weight` and spline tightness setters ignore non-finite values and
  retain previous state;
  rectangle/ellipse frames, corner radii, circle fast paths, curves, splines,
  and pushed spline vertices sanitize or saturate geometry. Pointer, click,
  double-click, and wheel inputs sanitize non-finite coordinates or deltas, and
  moved deltas use safe subtraction.
- **Surfaces:** the host `Surface` trait, deterministic `Recorder`, and
  `NullSurface`. `Recorder::set_transform` sanitizes raw matrices, numeric log
  fields format non-finite inputs as `0`, and `Recorder`/`NullSurface`
  fallback font metrics and equal-advance measurements sanitize invalid font
  spacing and saturate products to finite bounds.
- **Images:** a CPU-backed RGBA8 `Image` pixel container with `new`,
  `from_rgba`, `copy`, `width`, `height`, `to_rgba`, `content_digest`,
  `get_pixel`, `set_pixel`, p5-style `get`/`set`, `load_pixels`/`update_pixels`,
  `resize`, and `tinted`, plus `Rgba`. `from_rgba` validates dimensions and byte length,
  copies its input, and raises `ImageError` on invalid input. Legacy
  `get_pixel`/`set_pixel` keep their `ImageError::OutOfBounds` contract;
  tolerant p5 accessors return transparent or ignore out-of-bounds writes.
  `copy` and `to_rgba` return independent data.
  Recording an image into `create_graphics` captures its pixels at record time;
  repeated draws of an unchanged source share one frozen snapshot, and later
  `set`/`set_pixel`, `resize`, or `filter_in_place` writes detach the mutable
  image through copy-on-write before changing pixels.
- **Image content digest:** `Image::content_digest` returns a 64-bit fingerprint
  of the current RGBA bytes. Its low 32 bits match the public frame/video/image
  playground FNV-1a digests, while hosts can use the full value to cache
  uploaded images and avoid exporting unchanged pixels every frame. The digest
  is computed lazily and invalidated by pixel writes, `resize`, and in-place
  filters; `copy` preserves it.
- **Offscreen graphics:** `Sketch::create_image`,
  `Sketch::create_graphics`, the `ImageSource` trait, and
  `Sketch::image`. Offscreen graphics record vector operations and replay them
  through the parent transform, clip, blend, tint, and opacity state. No PNG
  codec is involved. Replay ignores zero, negative, or non-finite target or
  recorded dimensions, clamps opacity (`NaN` to `0.0`) and nested image
  opacity through the same clamp, and `Sketch::reset_sketch` clears the
  recorder and restores its default blend/smoothing state. Recorded pixel-image
  ops snapshot the source at record time and share the frozen buffer across
  nested replay until the source is mutated.
- **Image tint:** `Sketch::tint`/`no_tint`/`get_tint`; `Sketch::image`
  forwards the composed tint to `Surface::draw_image`, with an explicit
  `tint=` argument taking precedence. Explicit tints and
  `ImageSource::draw_as_image` normalize raw non-finite `Color` fields before
  forwarding.
- **Image filters:** `Filter::{Threshold, Gray, Opaque, Invert, Posterize,
  Blur, Erode, Dilate}`, `Image::filter` (independent copy),
  `Image::filter_in_place` (mutation), and named `grayscale`, `invert`,
  `threshold`, and `blur` wrappers. Gray/Threshold use BT.601 luma; Blur is a
  separable box blur over RGBA with clamped edges; invalid parameters raise
  `ImageError::InvalidFilter` before mutation. There is still no image decoder
  or `loadImage`; the browser host decodes files into RGBA through the shared
  budgeted helper documented in [`assets.md`](assets.md).
- **Image drawing:** `Sketch::image(image, x, y, ...)` defaults its size to the
  image dimensions when width/height are negative or non-finite, applies the
  current transform/blend mode, clamps opacity (mapping `NaN` to `0.0`), and
  forwards an optional tint to `Surface::draw_image`. Non-finite anchors
  sanitize to `0.0`, source dimensions sanitize to finite non-negative values,
  and direct `ImageSource::draw_as_image` calls sanitize anchors, sizes, and
  opacity the same way. Backends scale actual pixel data using their smoothing
  setting.
- **Text and layout:** `FontSpec` stores family, size, weight, italic, leading,
  and letter spacing; `TextMetrics` stores width, height, ascent, descent, and
  line gap. `Sketch::measure_text`, `text_width`, `text_metrics`, `text_height`,
  and `text_line_gap` query the active surface, while `Sketch::layout_text`
  wraps by word or character, preserves explicit newlines, applies
  left/center/right alignment and line height, and returns `TextLayout` with
  anchor-relative `TextLine` offsets. `Sketch::text` uses the same layout path,
  sanitizes anchors, and computes top/baseline/line offsets with safe
  arithmetic. `Sketch::text_size` ignores non-finite sizes and saturates its
  derived leading, `Sketch::text_leading` ignores non-finite values,
  `Sketch::text_font` accepts only finite positive sizes, and
  `text_letter_spacing` maps invalid spacing to `0.0`; `Sketch::text_height`
  uses finite positive leading, finite positive metrics height, or a saturated
  `1.2 * size` fallback. Fallback metrics and advances are finite and
  saturated, layout total height saturates, and a non-finite or oversized
  `max_height / line_height` quotient retains all lines. The browser host can
  implement `Surface::measure_width` and `Surface::text_metrics` with Canvas2D
  `measureText`; `Recorder` and `NullSurface` use a deterministic
  equal-advance fallback that is not real font measurement. There is no font
  decoder or complex shaping.

Minimal image construction and drawing:

```moonbit
let image = @p5.Image::from_rgba(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80")
let pixel = image.get_pixel(0, 0)
image.set_pixel(1, 0, @p5.Rgba::new(pixel.r, pixel.g, pixel.b, a=128))
sketch.image(image, 0.0, 0.0, width=960.0, height=540.0, opacity=0.9)
```

Filtering a host-decoded image without modifying the source:

```moonbit
let gray = image.grayscale()
let inverted = image.invert()
let thresholded = image.threshold(0.5)
let blurred = image.blur(2.0)
image.filter_in_place(@p5.Filter::Invert)
```

`filter` and the named wrappers return independent copies; `filter_in_place`
mutates the current image. Blur radius is rounded to whole pixels, must be in
`0.0..=32.0`, and samples outside the image clamp to the nearest edge. See
[`image.md`](image.md) for the full channel, alpha, rounding, and edge contract.

Minimal text layout with an injected measurer:

```moonbit
let font = @p5.FontSpec::new("monospace", 16.0, leading=20.0)
let metrics = @p5.TextMetrics::new(
  width=0.0,
  height=20.0,
  ascent=16.0,
  descent=4.0,
  line_gap=0.0,
)
let layout = @p5.layout_text(
  "alpha beta gamma",
  font,
  metrics,
  fn(text) { text.length().to_double() * 8.0 },
  max_width=64.0,
  align=@p5.HAlign::HCenter,
)
for line in layout.lines {
  sketch.text(line.text, 480.0 + line.x, 180.0)
}
```

The measurer should include letter spacing in its advances. See
[`typography.md`](typography.md) for the host contract, native fallback,
whitespace/wrapping rules, browser font differences, and shaping limits.

`p5/` does not depend on the root creative core. It is an in-repository subset,
not a declaration that every upstream p5 API is implemented.

## Browser Canvas host

`examples/browser_canvas` is the shared Canvas2D host used by every Toy. It is
an example-level host adapter, not part of the root creative core. The
historical surface is unchanged, and the following capabilities are additive:

### MoonBit surface

- `BrowserCanvasSurface::new()` remains the default 960×540 surface.
- `BrowserCanvasSurface::new_sized(width, height)` creates an explicit logical
  surface. Finite values clamp to 320–1920 wide and 240–1920 high; non-finite
  axes fall back independently to 960 wide or 540 high, matching
  `set_logical_size`. It uses the same pure clamp helpers and adds no host
  imports.
- `BrowserCanvasSurface::begin_frame()` uses the instance size for painting,
  while the runtime clears the complete current backing store before each
  frame, so dynamic logical-size changes cannot leave stale pixels.
- `publish_state(json)` writes a compact JSON object to the browser game-state
  key. It does not change the lifecycle key.
- `announce(text)` writes text to the host live region (`#game-live`).
- `prefers_reduced_motion()` returns the host media-query result as a MoonBit
  bool.
- `play_sound(kind)` asks the host to synthesize a short cue by semantic id;
  audio construction, caching, and autoplay recovery stay in JavaScript.
  Host-synthesized cue ids run 0–11; unknown ids are no-ops. Id 11 is a
  three-tone rising cue (740/987/1318 Hz) for skill casts.
- `storage_int(key, fallback)` and `set_storage_int(key, value)` read and write
  small namespaced integers in the page's `localStorage`, keyed as
  `moCreative:<lifecycle state key>:<numeric key>`. Invalid, unavailable, or
  blocked storage falls back instead of failing the game.
- `local_date_key()` returns the browser's current local calendar day as a
  validated `YYYYMMDD` integer; see the contract below.

### Live viewport metrics and dynamic logical size

```moonbit
pub(all) struct BrowserViewport {
  css_width : Double
  css_height : Double
  canvas_width : Double
  canvas_height : Double
  coarse_pointer : Bool
  portrait : Bool
}

pub fn viewport() -> BrowserViewport
pub fn set_logical_size(width : Double, height : Double) -> Unit
```

`viewport()` is a live host query; it returns a fresh snapshot on each call:

| Field | Host measurement | Safe degradation |
|---|---|---|
| `css_width`, `css_height` | `window.innerWidth` / `window.innerHeight`, in CSS px | Non-finite or non-positive values fall back to finite 960 / 540 defaults |
| `canvas_width`, `canvas_height` | `#game.getBoundingClientRect()` CSS width and height | Hidden iframe, missing canvas, or non-finite/non-positive rect reports 0 |
| `coarse_pointer` | `matchMedia("(pointer: coarse)").matches` | Missing or blocked media query reports `false` |
| `portrait` | `css_width < css_height`, derived in MoonBit | Boolean derived from the sanitized CSS dimensions |

DOM/CSS measurement and canvas backing-store sizing stay in the browser host.
Choosing a Wide/Portrait profile, layout, and coordinate hit testing remain
MoonBit decisions. `viewport()` only measures; it does not force page layout.

`set_logical_size(width, height)` asks the host to reconfigure the shared
runtime logical size and canvas backing store. Finite widths clamp to 320–1920
and finite heights clamp to 240–1920. A NaN or infinite axis falls back
independently to 960 wide or 540 high, so invalid values never produce NaN
canvas dimensions or page errors. This does not mutate an existing
`BrowserCanvasSurface`: a game switching coordinate systems should construct a
surface with dimensions matching the new logical size.

### Local calendar date key

```moonbit
pub fn local_date_key() -> Int32
```

`local_date_key()` returns the browser's current local calendar day as a
`YYYYMMDD` integer, for example `20240229`. JavaScript obtains the local year,
month, and day from one fresh `new Date()` call in the browser's current local
timezone. It does not cache the result, override the timezone, or call the
network. MoonBit validates that the value is a real local calendar date with
year `1970..9999`, month `1..12`, and a valid day for that month including
Gregorian leap years: `20240229` and `20000229` are valid, while `20230229` and
`21000229` are not. Invalid, out-of-range, malformed, missing, or
host-fallback values return `19700101`; `19700101` itself is a valid date and
is preserved.

The runtime defines the matching `moon_game_canvas.local_date_key` ABI import
for every page. `window.__moCreativeRuntime.localDateKey()` is exposed after
boot and calls the same fresh JavaScript helper as the ABI import, so browser
tests can exercise the production diagnostic path. An invalid `Date`, missing
getters, or out-of-range parts degrade to `19700101` without throwing, caching,
or disturbing the frame loop.

This capability returns a calendar key only. It does not derive daily seeds,
run timers, or persist records; games own daily seed derivation and
persistence. Pages that never call `local_date_key()` are unchanged: adding
the unused import does not alter logical size, DPR, lifecycle keys, historical
defaults, or any of the 13 showcase entries.

### Browser runtime attributes

`examples/browser_canvas/runtime.js` reads these optional attributes from its
own `<script>` tag:

| Attribute | Default | Contract |
|---|---|---|
| `data-state-key` | `__moCreativeState` | Lifecycle only: `loading`, `running`, `failed` |
| `data-game-state-key` | `__moCreativeGameState` | Parsed game-state JSON published by `publish_state` |
| `data-logical-width` | `960` | Clamped to 320–1920 |
| `data-logical-height` | `540` | Clamped to 240–1920 |
| `data-max-dpr` | `2` | Clamped to 1–2 |
| `data-ambient-score` | empty (off) | Non-empty string opts into the procedural pentatonic ambient score |

`data-run-when-reduced` is also available for pages that must keep a static
frame painted under reduced motion. A page that needs a larger logical surface
can set explicit `data-logical-width`/`data-logical-height` and a DPR cap, and
choose distinct lifecycle and game-state keys. Toys that omit the new attributes
keep their existing 960×540 / DPR 2 / `"running"` lifecycle behavior.

### Runtime ABI, diagnostics, and opt-in CSS

The shared runtime defines matching `moon_game_canvas` imports for every page:
`viewport_css_width`, `viewport_css_height`, `canvas_css_width`,
`canvas_css_height`, `coarse_pointer`, `set_logical_size`, and
`local_date_key`. They call the same live measurement and fresh local-date
helpers as the browser diagnostics below. No existing showcase page calls
these imports, so the capability remains opt-in.

Mutable `logicalWidth` / `logicalHeight` initialize from `data-logical-width` /
`data-logical-height` with the historical 960×540 defaults and clamps.
`configureCanvas()` sizes the backing store to `round(logicalWidth * dpr)`
× `round(logicalHeight * dpr)` at the current clamped DPR; window resizes and
DPR changes preserve the current logical dimensions. `begin_frame` clears the
entire current backing store, and `localPoint(event)` maps CSS pointer
coordinates against the canvas rect into the **current** logical dimensions.
Primary-pointer-only filtering and pointer capture are unchanged.

After canvas configuration and every logical-size change, the runtime sets
only these custom properties on `document.documentElement.style`:

| Property | Format | Example |
|---|---|---|
| `--mo-logical-width` | `<width>px` | `1280px` |
| `--mo-logical-height` | `<height>px` | `720px` |
| `--mo-logical-aspect` | `<width> / <height>` | `1280 / 720` |

No page dimensions or layout rules are forced. Pages may opt into these
variables; pages that ignore them behave exactly as before.

`window.__moCreativeViewport` publishes `{ cssWidth, cssHeight, canvasWidth,
canvasHeight, coarsePointer, portrait, logicalWidth, logicalHeight }` using
the same live helpers as the ABI queries. It updates after boot, window or
`visualViewport` resizes, DPR changes, canvas-rect changes observed through
`ResizeObserver`, coarse-pointer media changes, and logical-size changes.
Missing DOM/canvas rect measurements degrade safely without throwing or
stopping rAF. `window.__moCreativeRuntime.setLogicalSize(width, height)` is
exposed after boot and invokes the same clamped configuration path as the
`set_logical_size` ABI; invalid values follow the fallback contract above.
`window.__moCreativeRuntime.viewport()`, exposed after boot, returns a fresh
`{ cssWidth, cssHeight, canvasWidth, canvasHeight, coarsePointer, portrait }`
snapshot assembled from the runtime's `canvasImports` queries, allowing browser
tests to verify that the MoonBit `viewport()` ABI and diagnostic state agree.
`window.__moCreativeRuntime.localDateKey()`, exposed after boot, returns the
same fresh local `YYYYMMDD` key used by the `moon_game_canvas.local_date_key`
ABI import, including its documented `19700101` fallback.

**Opt-in compatibility guarantee:** A page that never calls `viewport()`,
`set_logical_size()`, `local_date_key()`, or
`window.__moCreativeRuntime.setLogicalSize()` keeps its historical logical
size/aspect, pointer mapping, 960×540 default surface, DPR defaults,
`"running"` lifecycle, and existing showcase sizing. The runtime still defines
the ABI, including the unused `local_date_key` import, and publishes passive
diagnostics and CSS custom properties, but it never resizes or relayouts a
page and the unused date import has no effect unless the page opts in. All 13
showcase URLs, ids, titles, and default behavior remain unchanged.

The host is still presentation-only: it loads wasm, executes Canvas2D imports,
drives rAF, forwards raw pointer/key events, tracks size/DPR, publishes state,
writes the live region, synthesizes optional audio cues, reads/writes namespaced
local integers, and handles page lifecycle. Game rules, sound selection, record
semantics, and coordinate hit testing stay in MoonBit.

The shared runtime fails closed on invalid host inputs: `text_append` ignores
non-integer, out-of-range, or surrogate Unicode values instead of throwing;
non-finite color channels normalize to `0` instead of retaining a stale
Canvas2D style; non-finite font sizes use the `1px` fallback and finite sizes,
weights, and letter spacing are clamped to safe host bounds; non-finite or zero
stroke widths use the `1` fallback and finite widths are clamped; invalid or
out-of-range `set_transform` components reset to the DPR base transform instead
of keeping a stale matrix; `begin_frame` replaces non-finite or non-positive
dimensions with the logical canvas size and clamps finite dimensions;
rectangles, rounded rectangles, `draw_image`, and `fill_text` require finite
in-range geometry, with invalid rounded rectangles becoming no-ops; an invalid
path command marks the path failed so `fill_path`, `stroke_path`, and
`clip_path` do not paint partial geometry, and invalid clips use the empty
clip region; selector indices fall back to default options; non-finite wheel
deltas become `0`; malformed digit key codes are rejected; and pointer mapping
returns `null` for zero, negative, or non-finite canvas rectangles or client
coordinates, skipping capture and forwarding instead of sending `NaN` into
MoonBit. `window.__moCreativeRuntime.localPoint` exposes that mapping to browser
diagnostics, and browser smoke's `canvasHostBoundary` probe checks the
transform, stroke, text, geometry, path, clip, `draw_image`, and `fill_text`
guards alongside finite-input rendering parity.

`examples/browser_canvas` is wasm-gc-only because its surface delegates to
JavaScript imports. Its focused tests cover the pure width/height clamp
helpers, the pure local-date sanitizer (leap and non-leap days, month/day
boundaries, year bounds, zero/negative/malformed keys, and `19700101`), and
that `new()` keeps 960×540 while `new_sized` clamps explicit dimensions; browser
smoke exercises live diagnostics, CSS custom properties, pointer mapping
against current logical dimensions, a real coarse-pointer touch context with a
reversible coarse-pointer media toggle, live canvas-rect and hidden-canvas
zero-rect updates, fractional-DPR backing sizing, full-backing pixel
clearing/content after dynamic resize, invalid fallbacks, and reversible
720×1080 → 1280×720 restore as well as `publish_state`, `announce`, reduced
motion, and the separate lifecycle/game state keys end to end. Audio and
storage are optional host behavior: a page without the wasm imports still
renders, and blocked audio or storage degrades to no-op cues and fallback
integers.

Browser smoke also exercises the local date key through the production
diagnostic path on an existing Canvas2D entry. A Playwright init script
installed before runtime execution mocks local fixed dates for leap day and a
rotated local day, forces an invalid `Date` to confirm the `19700101` fallback,
and restores the normal `Date` before confirming the page remains running with
zero page or console errors.

The ambient score is also opt-in. A page that sets `data-ambient-score` starts
the synthesizer only after its first `pointerdown` or `keydown`; those captured
listeners share the runtime lifecycle signal, so non-persisted `pagehide`
cleanup removes them. It reads `muted` and an optional numeric `music_level`
(finite values clamped to 0–1, defaulting to 0.4 when absent) from the published
game state; `muted` or `music_level <= 0` keeps `level` and `gain` at 0 while
the score timer may remain active. Hidden `visibilitychange` and `pagehide`
stop the interval, reset `scoreNextTime`, and suspend a running `AudioContext`
while preserving `scoreStep`, the one score bus/master, and its drones; visible
`visibilitychange` and persisted `pageshow` resume only a previously started
score when lifecycle is not hidden, restoring the suspended context and exactly
one interval without duplicating contexts, bus/master graphs, drones, or
timers. Persisted `pageshow` while `document.hidden` remains true stays
suspended until a later visible `visibilitychange`, and non-persisted
`pagehide` stops/suspends audio and aborts lifecycle listeners so synthetic
later events cannot resume it. `play_sound(kind)` no-ops while lifecycle-hidden
(`pageHidden || pageHideSuspended`), and `ensureAudio` never creates or resumes
audio while hidden. The host exposes `window.__moCreativeScore` with exactly
`kind`, `started`, `level`, and `gain`, plus the additive example-level
diagnostic `window.__moCreativeScoreLifecycle` with `pageHidden`,
`pageHideSuspended`, `hidden`, `timerActive`, `contextState` (`none`,
`running`, `suspended`, `closed`), and `started`. Missing Web Audio or blocked
autoplay leaves the score silent without failing the frame loop.

Two optional page-chrome bindings are also opt-in. A `[data-command-deck]`
toolbar containing `button[data-command]` elements forwards each clicked
integer to the Toy's optional `runtime_command` export. Buttons with
`data-screens` are shown only while the published game state's `screen` matches
one of the space-separated values; buttons without the attribute stay visible.
Game semantics and legality remain on the MoonBit side. The host exposes
`window.__moCreativeCommandDeck` (`commands`, `last`, `visible`) as a browser
diagnostic. A `[data-fullscreen-toggle]` button toggles the document's
Fullscreen API, keeps `aria-pressed` in sync, and hides itself when Fullscreen
is unavailable.

Browser smoke deterministically covers these optional host tools on fresh
pages. The Moon Runner ambient-score probe intercepts the module HTML to add
`data-ambient-score`, installs a fake `AudioContext`/`webkitAudioContext` and
wrapped `setInterval`/`clearInterval`, and controls `document.hidden`/
`visibilityState` while dispatching real `visibilitychange` events. It verifies
that no-input hidden/visible transitions remain silent, first-pointer start
creates one audio graph, hidden/pagehide suspend and freeze scheduling, hidden
cues no-op, visible/persisted `pageshow` restore one interval and context,
persisted show while hidden stays suspended, mute keeps the timer active
without tones, final non-persisted `pagehide` stays suspended, and all
descriptors/timers/audio mocks restore with zero page or console errors. The
recorded sequence used one context/master, three drones, four resume/four
suspend calls, four timer creates/clears, 17 oscillator nodes (three drones
plus 14 tones), 23 gain nodes, 161 runtime ticks, and 0.8 level/gain; hidden
scheduling froze at 49 ticks / 0.515 context time over 260 ms, hidden
`play_sound(2)` deltas were all 0, mute kept the timer active with a 0.0001 bus
target and zero new tones, persisted `pageshow` restored 82 ticks / nine tones,
and final `pagehide` left zero active intervals. A
separate host ABI probe verifies `play_sound(2)` (three tones, suspended
visible resume), integer storage namespacing/round-trip/fallback and
throw-blocking without changing the ABI, then restores `Storage.prototype`
descriptors; it recorded one context/master, three tones for the first cue and
six after suspended visible resume (two resume / one suspend calls), raw `"42"`
at `moCreative:__moonRunnerState:918273645`, fallback 271828 for
missing/`NaN`/`Infinity`/blocked reads, and non-throwing blocked writes. On
Moon Runner, a pre-load WebAssembly proxy adds only a smoke-scoped
`runtime_command` while binding the real nine packaged exports (eight runtime
functions plus `memory`), and Fullscreen API mocks drive the injected command
deck through seeded `title` → `planning` state publishing and enter/exit:
hidden/disabled clicks are suppressed, accepted commands are `[7, 9, 8]` over
three deck calls, Fullscreen requests and exits once each with two
`fullscreenchange` syncs, unsupported Fullscreen hides the toggle, descriptors
restore, and page/console errors stay zero.
Existing viewport, local-date, reduced-motion, Frame/Video lifecycle, and
accessibility probes remain unchanged and pass.

## Host clock

Import the generic host clock with an alias such as `@host`:

```moonbit
import {
  "moui-mbt/mo_creative/sketch" @host,
}
```

[`sketch/pkg.generated.mbti`](../sketch/pkg.generated.mbti) exposes only
`FrameClock`:

- `FrameClock::new(steps_per_second?, max_frame_ms?, max_steps?)`
- `FrameClock::advance(now_ms) -> Int32`
- `FrameClock::frames()`, `started()`, and `step_seconds()`

`now_ms` is an absolute host timestamp. The first call starts the clock and
returns zero steps; later calls use the timestamp difference as the delta.
Non-finite timestamps are ignored and do not start or count a frame; valid
extreme deltas are handled by `FixedStep`'s cap ceiling and bounded backlog.

Moon Runner's `Runner` and p5 paint functions are not in this package. They live
in the Moon Runner example packages.

## Moon Runner entry points

### Rules and runner

`examples/moon_runner/game` owns `Game`, `Player`, `LevelGenerator`,
`ScoreState`, `GameConfig`, `GamePhase`, obstacles, crystals, semantic
`RunnerAction`, and the fixed-step `Runner`. Its generated interface is
[`pkg.generated.mbti`](../examples/moon_runner/game/pkg.generated.mbti).

### Paint

`examples/moon_runner/sketch` exposes `paint(@p5.Sketch, @game.Game)`. See
[`pkg.generated.mbti`](../examples/moon_runner/sketch/pkg.generated.mbti).

### Toy host

`examples/moon_runner/toy_wasm/` is a wasm-gc `foreign_library` that exports
`_start`, `runtime_tick`, `runtime_key`, `runtime_pointer_down/move/up`,
`runtime_pointer_cancel`, and `runtime_blur`. It is a composition root and host
adapter, not a second source of game rules. Key mapping lives in
`examples/moon_runner/game/input.mbt`; the browser controller only imports the
shared `examples/browser_canvas/runtime.js`.

## Creative sketch entry points

### Generative Orbit

`GenerativeOrbit` is defined in
`examples/generative_orbit/sketch/generative_orbit.mbt`. Its interface covers
`new(seed?)`, `setup`, `update`, `draw`, `snapshot`, `particle_count`, `time`,
and `frame_count`. The Toy entry is `examples/generative_orbit/toy_wasm/main.mbt`
with `_start`, `runtime_tick`, and the shared raw input ABI.

Generated interface:
[`examples/generative_orbit/sketch/pkg.generated.mbti`](../examples/generative_orbit/sketch/pkg.generated.mbti).

### Particle Type

`ParticleType` is defined in
`examples/particle_type/sketch/particle_type.mbt`. Its interface covers setup,
update, draw, pointer state, snapshots, and particle counts. The Toy entry is
`examples/particle_type/toy_wasm/main.mbt` with `_start`, `runtime_tick`,
`runtime_key`, and the shared pointer exports.

Generated interface:
[`examples/particle_type/sketch/pkg.generated.mbti`](../examples/particle_type/sketch/pkg.generated.mbti).

### P5 Playground

`P5Playground` is defined in `examples/p5_playground/sketch/`. It owns four
`@p5.Sketch` instances for Shapes, Flow, Bouncing Balls, and Introduction,
switches among them with `set_demo`/`next_demo`, and routes pointer, wheel, and
key input to the active sketch. Its Toy entry is
`examples/p5_playground/toy_wasm/main.mbt` with `_start`, `runtime_tick`,
`runtime_set_demo`, `runtime_next_demo`, `runtime_reset`, pointer, wheel, and
key exports.
See [`p5.md`](p5.md) for the migrated API scope and host boundary.

Generated interface:
[`examples/p5_playground/sketch/pkg.generated.mbti`](../examples/p5_playground/sketch/pkg.generated.mbti).

### Host Frame Player

`FramePlayer` in `examples/frame_player/sketch/` stores the latest host-supplied
RGBA frame in `p5.Image`, validates and copies it, tracks deterministic playback
state, and draws it scaled to the sketch canvas. Its interface includes
`set_frame`, `has_frame`, `width`, `height`, `frame_count`, `digest`,
`is_playing`, `set_playing`, `toggle_playing`, `speed`, `set_speed`, `advance`,
`pattern`, `set_pattern`, and `draw`. `set_speed` ignores non-finite rates and
clamps finite values to `0.1..=4.0`; `advance` ignores non-finite or
non-positive deltas.

The Toy entry `examples/frame_player/toy_wasm/main.mbt` exports the staged
`runtime_frame_begin` / `runtime_frame_chunk` / `runtime_frame_end` upload ABI
plus `runtime_last_frame_ok`, playback controls, and `runtime_tick`. The browser host
generates every frame in JavaScript; there is no built-in decoder. See
[`docs/video.md`](video.md) for the byte contract, PNG/WebM export, browser
support, and limitations.

### Video Player

`VideoPlayer` in `examples/video_player/sketch/` stores the latest RGBA frame
decoded by the browser’s hidden `<video>` element, validates and copies it into
`p5.Image`, tracks `frame_count`, `media_time_ms`, and an FNV-1a digest, and
draws it scaled to the sketch canvas. Its interface includes `set_frame`,
`set_media_time`, `has_frame`, `width`, `height`, `frame_count`,
`media_time_ms`, `digest`, and `draw`. `set_frame` and `set_media_time`
normalize non-finite timestamps to `0.0` and clamp negative values to `0.0`;
the Toy `runtime_set_media_time` bridge applies the same normalization.

The Toy entry `examples/video_player/toy_wasm/main.mbt` exports the same staged
`runtime_frame_begin` / `runtime_frame_chunk` / `runtime_frame_end` upload ABI
as the frame player, plus `runtime_set_media_time`, `runtime_media_time_ms`,
`runtime_frame_count`, `runtime_take_play_toggle`, and `runtime_tick`. The
browser loads and decodes
`examples/video_player/assets/sample.webm`; MoonBit never opens or decodes the
WebM. See [`docs/video.md`](video.md) for the asset license, codec/autoplay
boundaries, and PNG/WebM export contract.

### Image Playground

`ImagePlayground` in `examples/image_playground/sketch/` stores a host-decoded
source image and a filtered display image as `p5.Image`, tracks dimensions,
frame count, selected `FilterKind`, strength, and an FNV-1a digest, and draws the
display image scaled to the sketch canvas. Its interface includes
`set_image(width, height, rgba)`, `set_selection`, `set_filter`, `set_strength`,
`reset`, `has_image`, `width`, `height`, `frame_count`, `filter`, `strength`,
`digest`, `rgba`, and `draw`.

`FilterKind::{Original, Grayscale, Invert, Threshold, Blur}` is the example-level
UI selection. `Original` copies the source; Grayscale/Invert mix between source
and filtered pixels by strength; Threshold uses strength as the level; Blur maps
strength to `0..=8` pixels. Invalid strength raises
`ImageError::InvalidFilter` without changing the current selection.

The Toy entry `examples/image_playground/toy_wasm/main.mbt` exports the staged
`runtime_frame_begin` / `runtime_frame_chunk` / `runtime_frame_end` upload ABI
plus `runtime_set_filter`, `runtime_reset_filter`, `runtime_filter_kind`,
`runtime_filter_strength`, dimensions, frame count, and `runtime_tick`. The browser
fetches and decodes `examples/image_playground/assets/sample.png` with
`loadImageRgba` under the shared 8 MiB compressed-image budget, then uploads
RGBA. MoonBit never opens the file. See [`image.md`](image.md) and
[`assets.md`](assets.md).

### Typography Playground

`TypographyPlayground` in `examples/typography_playground/sketch/` stores the
editable text, font size, line height, letter spacing, wrap width, alignment,
family, and weight, applies the current `p5` text style, and draws the resulting
lines. Its interface includes `text`, `set_text`, `font_size`, `set_font_size`,
`line_height`, `set_line_height`, `letter_spacing`, `set_letter_spacing`,
`wrap_width`, `set_wrap_width`, `align`, `set_align`, `family`, `set_family`,
`weight`, `set_weight`, `frame_count`, `layout_width`, `layout_height`,
`line_count`, `ascent`, `descent`, `line_gap`, `truncated`, and `draw`.

The Toy entry `examples/typography_playground/toy_wasm/main.mbt` exports the
UTF-16 text upload ABI (`runtime_text_begin` / `runtime_text_append` /
`runtime_text_commit`), parameter setters, layout diagnostics, and
`runtime_tick`. The
browser surface measures each candidate line with Canvas2D `measureText` and
draws with local system font stacks; MoonBit never opens a font file. See
[`typography.md`](typography.md).

### Audio Reactive Visualizer

`AudioReactiveVisualizer` in `examples/audio_reactive/sketch/` stores normalized
host audio features, smooths RMS/bass/mid/treble, detects simple bass
transients, keeps pulse and energy history, and draws a radial spectrum with
p5. Its interface includes `setup`, `update`, `draw`, `push`, `features`,
`fft_bins`, `packet_count`, `frame_count`, `smooth_rms`, `smooth_bass`,
`smooth_mid`, `smooth_treble`, `beat`, `pulse`, `energy`, `intensity`,
`set_intensity`, `palette`, and `set_palette`.

The Toy entry `examples/audio_reactive/toy_wasm/main.mbt` exports the staged
`runtime_audio_begin` / `runtime_audio_bin` / `runtime_audio_commit` ABI, plus
intensity/palette setters, feature readers, and `runtime_tick`. The browser host
generates oscillator/seeded-noise signals or fetches and decodes the
self-generated `examples/audio_reactive/assets/sample.wav` loop with
`loadAudioBuffer` (`decodeAudioData` under the shared 2 MiB audio budget),
analyses it with `AnalyserNode`, and uploads only normalized `0..=1` features.
MoonBit never reads WAV bytes or decodes samples. See [`audio.md`](audio.md)
for the feature mapping, fixture provenance, fallback, and limitations, and
[`assets.md`](assets.md) for the shared host loader contract.

Generated interface:
[`examples/audio_reactive/sketch/pkg.generated.mbti`](../examples/audio_reactive/sketch/pkg.generated.mbti).

## Other playable examples

Each game has an independent rules package and a Toy composition root:

| Example | Rules | Generated interface | Toy entry |
|---|---|---|---|
| Star Merge | `examples/star_merge/game/` | [`pkg.generated.mbti`](../examples/star_merge/game/pkg.generated.mbti) | `examples/star_merge/toy_wasm/main.mbt` |
| Meteor Break | `examples/meteor_break/game/` | [`pkg.generated.mbti`](../examples/meteor_break/game/pkg.generated.mbti) | `examples/meteor_break/toy_wasm/main.mbt` |
| Moon Snake | `examples/moon_snake/game/` | [`pkg.generated.mbti`](../examples/moon_snake/game/pkg.generated.mbti) | `examples/moon_snake/toy_wasm/main.mbt` |

The 《异人棋局·一人之下》 autochess (game rules, p5 paint, snapshot, and Toy
entry) now lives in the separate private repository
`wzzc-dev/yiren-autochess`; it is not part of this public package map.

The shared Canvas2D surface is `examples/browser_canvas/`, and
`examples/browser_canvas/runtime.js` is the single browser runtime used by every
Toy and the showcase. `examples/creative_canvas/` only contains browser export
and image-decoding helpers. These are host adapters; rules stay in the example
game or sketch packages.

## Generated interfaces and documentation

The `.mbti` files are generated by `moon info` and committed for review. Do not
hand-edit them. After changing a public interface:

```sh
moon info
moon check
```

`moon doc` is supported by the pinned toolchain and generates documentation in
the ignored `_build/doc` directory. CI runs it as a read-only generation check;
the project does not publish a documentation site.

## Compatibility

The root, `p5/`, and `sketch/` packages follow the module version and the 0.x
policy in [`compatibility.md`](compatibility.md). The pre-release root
game-engine symbols are not present in 0.1.2; use
[`migration-0.1.2.md`](migration-0.1.2.md) for the old-to-new map and
migration examples.
