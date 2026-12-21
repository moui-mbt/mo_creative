# Typography: host metrics and MoonBit layout

Mo Creative keeps font decoding, font shaping, and glyph rasterization in the
browser host. MoonBit stores text parameters, asks the active `p5.Surface` for
measurements, and performs simple line layout. It does not read font files,
parse OpenType tables, or run a shaping engine.

The reference implementation is
[`examples/typography_playground`](../examples/typography_playground). Its
runtime implements the measurement methods with Canvas2D `measureText`; the
MoonBit side uses the same `p5` layout API available to tests and other hosts.

The Typography Playground's default `#text-input` uses `rows="4"` so its
13 px/1.4 monospace text is fully visible at 390×844, 320×667, 1280×800, and
844×390; `min-height`, `resize`, padding, font size, and the exact default text
stay unchanged. Browser smoke's clip gate requires `clientHeight > 0`,
`scrollHeight <= clientHeight + 1`, intact default text, and no horizontal or
document overflow in initial, fill/apply, and restore states at all four
viewports. The 2026-12-22 run measured `clientHeight=87`, `scrollHeight=87`,
and 88.75 px rendered height without clipping or overflow.

For Bilibili Toy submission, the playground also gates player-edited text with
the platform's `checkInputSafety` SDK. The complete contract, blocked states,
non-Toy preview fallback, and packaging exception are in
[`bilibili-toy-input-safety.md`](bilibili-toy-input-safety.md).

## Host measurement contract

The portable contract is on the `p5.Surface` trait:

```moonbit
fn measure_width(Self, String, FontSpec) -> Double
fn text_metrics(Self, FontSpec) -> TextMetrics
```

`measure_width` returns the single-line advance for a string in logical pixels.
It must include the font's `letter_spacing`. `text_metrics` returns font-wide
ascent, descent, and line-gap values for the requested font; `width` is not used
by the layout algorithm.

The browser Toy surface uploads the UTF-16 code points of each measured string
and fills these Canvas2D fields:

| Host field | Canvas2D source |
| --- | --- |
| width | `measureText(text).width` |
| ascent | `fontBoundingBoxAscent`, falling back to `actualBoundingBoxAscent` |
| descent | `fontBoundingBoxDescent`, falling back to `actualBoundingBoxDescent` |
| line gap | `1.2 * fontSize - ascent - descent`, clamped to zero |

The ABI used by the bundled Canvas2D host is:

```text
host_measure_text(handle, fontSize, fontWeight, italic, familyCode,
                  letterSpacing, field) -> Double
```

`field` is `0` for width, `1` for ascent, `2` for descent, and `3` for line
gap. `familyCode` is `0` for the system sans-serif stack, `1` for monospace,
and `2` for serif. The browser maps those presets to local system stacks; it
does not download a web font. `host_fill_text` receives the same family code
and letter spacing, so layout measurement and drawing use matching parameters.

When `context.letterSpacing` is available, `measureText` includes tracking
directly. Otherwise the host sums per-code-point advances plus tracking. The
playground reports which path was used in
`window.__moCreativeHostTextMetrics.letterSpacingApi`.

### Incremental browser text handles

The shared browser surface (`examples/browser_canvas/host.mbt`) keeps one live
`TextMeasureSession` containing the host handle, font snapshot, previous text,
and cached width. On the next `measure_width` call it:

- returns the cached width for identical text and font parameters;
- appends only the new suffix when a candidate is a strict prefix extension of
  the previous candidate under the same font;
- ends the live handle and uploads the full string when the candidate is not
  prefix-extensible;
- calls `host_measure_text` on the exact whole candidate, so Canvas2D kerning,
  ligatures, and letter spacing remain exact.

`examples/browser_canvas/runtime.js` stores each handle's appended parts and
joins only parts added since the last read; handles are deleted on publish,
end, or fill. `window.__moCreativeHostTextMetrics` exposes additive diagnostics:
`appendedCodePoints`, `measuredCharacters`, and `incrementalMeasureReuses`.
Browser smoke compares an incrementally extended handle's width against a fresh
handle holding the same text, and gates positive `appendedCodePoints`,
`measuredCharacters`, `incrementalMeasureReuses`, and host call deltas after a
1,200-word Typography Playground layout. It also fails when the truncated
layout measures more than twice the fixture's bytes; the local run measured
13,741 characters for the 13,199-byte fixture.

## Style and metrics types

`@p5.FontSpec` is the text style struct:

```moonbit
pub(all) struct FontSpec {
  family : String
  size : Double
  weight : Int32
  italic : Bool
  leading : Double
  letter_spacing : Double
}
```

`FontSpec::new(family, size, weight~, italic~, leading~, letter_spacing~)`
constructs a style. The existing `@p5.TextStyle` enum remains the p5-style
weight/italic selector (`Normal`, `Italic`, `Bold`, `BoldItalic`); it is not a
second font-family struct.

`@p5.TextMetrics` carries measured values:

```moonbit
pub(all) struct TextMetrics {
  width : Double
  height : Double
  ascent : Double
  descent : Double
  line_gap : Double
}
```

`TextMetrics::new(width, height, ascent, descent, line_gap~)` validates no
fonts on its own: callers provide the values, and layout sanitizes non-finite
or negative values with deterministic fallbacks, saturating fallback products
at the largest finite `Double`.

## Measuring through a Sketch

```moonbit
sketch.text_font("sans-serif", size=42.0)
sketch.text_size(42.0)
sketch.text_leading(58.0)
sketch.text_letter_spacing(1.5)
sketch.text_style(@p5.TextStyle::Bold)

let metrics = sketch.measure_text("hello 世界")
let font_metrics = sketch.text_metrics()
let single_line_width = sketch.text_width("hello 世界")
let line_height = sketch.text_height()
let gap = sketch.text_line_gap()
```

`measure_text` returns width plus the current font-wide metrics. `text_width`
is the width-only shorthand. The browser surface supplies real Canvas2D
measurements; `Recorder` and `NullSurface` use the deterministic fallback
described below. `Sketch::text_size` ignores non-finite sizes and saturates its
derived leading, `text_leading` ignores non-finite values, `text_font` accepts
only a finite positive size, and
`text_letter_spacing` maps invalid spacing to `0.0`. `Sketch::text_height`
uses a positive finite `leading`, a positive finite measured `height`, or a
saturated `1.2 * size` fallback.

## Layout API

The public pure function is:

```moonbit
pub fn layout_text(
  content : String,
  font : FontSpec,
  metrics : TextMetrics,
  measure : (String) -> Double,
  max_width~ : Double = 0.0,
  max_height~ : Double = 0.0,
  align~ : HAlign = Left,
  wrap~ : TextWrap = Word,
) -> TextLayout
```

`Sketch::layout_text(content, max_width~, max_height~)` calls it with the
current style, alignment, and wrap mode. The result contains:

- `lines : Array[TextLine]`, where each line has `text`, measured `width`, and
  an anchor-relative `x` offset;
- `width`, the widest retained line;
- `height`, the number of retained lines multiplied by `line_height`;
- `line_height`, the selected line advance;
- `metrics`, sanitized font-wide measurements;
- `align`, `wrap`, and `truncated`.

`Sketch::text(content, x, y, ...)` uses the same layout path. Each line is
drawn with `x + line.x` and left-aligned glyph drawing, so `Left`, `HCenter`,
and `Right` can use one Canvas2D text baseline. Vertical alignment still
supports top, center, bottom, and baseline.

### Line height precedence

`line_height` is selected in this order:

1. positive finite `font.leading`;
2. positive finite `metrics.height`;
3. `font.size * 1.2`, saturated to a finite bound, with a `14 px` base if the
   size is invalid.

The browser `text_metrics` path reports ascent/descent/line gap, so its default
metrics height is normally `1.2 * size`.

### Wrapping and whitespace behavior

- LF and CRLF are explicit line breaks and are always preserved.
- Empty content produces zero lines, zero width, and zero height.
- A single newline (`"\n"`) produces two empty lines.
- Word wrapping uses ASCII space as the break opportunity. Spaces at a wrap
  boundary are omitted; spaces that fit on a line are preserved.
- A word wider than `max_width` is split by Unicode characters. A single
  character wider than the limit occupies its own line rather than looping.
- Trailing spaces are retained only when the resulting line fits.
- `TextWrap::Char` splits every line by character.
- A non-positive or non-finite `max_width` disables wrapping.
- A non-positive or non-finite `max_height` disables truncation. Otherwise
  layout stops once the retained lines are filled and one extra line is
  proven, removes complete lines that do not fit, sets `truncated`, and
  measures final widths only for retained lines.
- For finite positive `max_height`, the retained line count is
  `floor(max_height / line_height)` clamped to `[1, raw_line_count]`. A
  non-finite quotient (for example from tiny positive leading or huge
  `max_height`) or a quotient reaching the raw line count retains every line;
  `truncated` is true only when fewer lines are retained.
- `max_height` always keeps at least one line when the input has content.

When supplied metrics are invalid or non-positive, layout substitutes
overflow-safe `1.2 * size` height, `0.8 * size` ascent, `0.2 * size` descent,
and `0.0` line gap, saturating products at the largest finite `Double`. Huge
finite `leading` values are honored as line height, but the returned
`TextLayout.height` saturates instead of overflowing when multiplied by the
retained line count.

The measurer is called with the candidate strings that will be drawn; a host
that uses `measureText` therefore gets width decisions for the same font stack
that draws the result.

### Measured wrapping cost

The 2026-12-13 audit measured the candidate-based wrapping path with
`p5/text_layout_bench_test.mbt`, an opt-in native `moon bench` suite, and found
a superlinear near-full-width word case caused by rebuilding and remeasuring
whole candidate strings. The 2026-12-19 optimization preserves exact
whole-candidate measurement but reuses the measured candidate width when a
line is emitted, eliminating the duplicate measurement of fitting candidates
and final lines.

No width is approximated from glyph advances: Canvas2D `measureText` may
include kerning and ligatures, and negative letter spacing can even make a
prefix wider than a whole candidate. [`p5/text_layout_test.mbt`](../p5/text_layout_test.mbt)
guards this with a non-additive kerning measurer and call-count assertions: a
two-word wrap now takes four whole-candidate calls instead of six, and a
fitting line takes one instead of two. Overlong words and character wrapping
still measure the exact pieces they will draw.

The shared browser host also stores text-handle appends in an array and joins
once when a handle is measured or drawn, instead of concatenating a JavaScript
string on every code point.

Three consecutive before/after runs on 2026-12-19 gave:

| Input | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 99.93 µs (98.12–104.67 µs) | 101.52 µs (101.50–104.39 µs) | comparable |
| 900 chars, char wrapping | 163.40 µs (159.43–165.04 µs) | 163.10 µs (161.23–175.87 µs) | comparable |
| 1800 chars, char wrapping | 325.22 µs (315.97–339.44 µs) | 324.44 µs (314.87–371.24 µs) | comparable |
| 3600 chars, char wrapping | 640.11 µs (632.13–653.94 µs) | 634.23 µs (633.65–654.20 µs) | comparable |
| 900 near-full-width words | 5.21 ms (5.21–5.33 ms) | 2.84 ms (2.84–2.86 ms) | 45% lower |
| 1800 near-full-width words | 20.30 ms (19.19–20.99 ms) | 11.05 ms (10.75–11.19 ms) | 46% lower |

The near-full-width series still grows roughly 3.9× for twice the input
(2.84 ms → 11.05 ms) because exact layout continues to measure whole candidate
strings. Further asymptotic improvement would need a host-provided incremental
measurement contract that accounts for shaping, not additive width caching.
See [`performance.md`](performance.md#opt-in-text-layout-measurement).

The 2026-12-21 follow-up keeps the same exact whole-candidate semantics and
removes allocation, upload, join, layout, and redraw work:

- `split_chars_by_width` builds character-wrap candidates by direct `String`
  concatenation instead of repeated `StringBuilder` conversion. The
  whole-candidate word-wrapping path is unchanged.
- Typography Playground draws retained `layout.lines` directly instead of
  calling `sketch.text(self.text_, ...)` after it already laid out the text, so
  it no longer repeats the full-text layout and measurement pass.
- Its Toy uses `sketch.no_loop()` and explicit request-redraws, removing the
  previous full redraw on every runtime tick.
- The incremental browser text-handle session above appends only new suffixes
  and joins only newly appended parts, while Canvas2D still measures every
  exact whole candidate.

Three pinned (`taskset -c 31`) before/after runs with
`moon bench --target native --release p5/text_layout_bench_test.mbt` gave:

| Input | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 106.80 µs (106.78–107.34 µs) | 106.96 µs (106.12–113.49 µs) | comparable |
| 900 chars, char wrapping | 155.43 µs (154.32–160.32 µs) | 132.45 µs (126.86–135.76 µs) | 15% lower |
| 1800 chars, char wrapping | 325.96 µs (314.04–326.27 µs) | 255.73 µs (253.47–266.61 µs) | 22% lower |
| 3600 chars, char wrapping | 637.18 µs (614.10–680.27 µs) | 515.77 µs (502.92–530.41 µs) | 19% lower |

Near-full-width word cases were unchanged by this edit and remain dominated by
whole-candidate measurement; the 2026-12-19 width-reuse result above stands.

A temporary local probe, removed before merge, drove a 42 px bold sans-serif
layout over 300, 900, and 1800 five-character words in headless Chromium with
motion paused. Three interleaved baseline/modified rounds with three samples
per input (nine samples per variant per input) gave:

| Input | Baseline median (sample range) | Modified median (sample range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 23.7 ms (22.3–46.2 ms) | 14.1 ms (11.4–34.5 ms) | 41% lower |
| 900 words × 5 chars | 210.4 ms (173.9–332.3 ms) | 109.0 ms (79.7–263.3 ms) | 48% lower |
| 1800 words × 5 chars | 717.5 ms (700.1–1341.7 ms) | 314.7 ms (293.8–1043.3 ms) | 56% lower |

Across the modified probe sequence, host diagnostics recorded 37,341,034
measured characters, 110,500 appended code points (about 338× fewer boundary
uploads), 9,044 incremental measure reuses, and one fewer width call per run
(306 → 305, 906 → 905, 1806 → 1805). The baseline build lacked the full
optimization set: incremental host handle/session, runtime append/join, direct
retained-line draw, and `no_loop` redraw gating. Canvas2D still measures whole
candidates, so the modified build still grew about 2.9× from 900 to 1800 words
(109.0 → 314.7 ms); further asymptotic improvement needs a host-provided
incremental measurement contract that accounts for shaping, not additive width
caching.

The 2026-12-21 truncation follow-up keeps the same public semantics and exact
whole-candidate measurement while bounding work by the finite `max_height`
line budget. `layout_text` computes `floor(max_height / line_height).max(1)`
before wrapping, stops explicit lines and wrapped candidate production once
that budget is filled and one extra line is proven, and measures final widths
only for retained lines. `WordWrapCursor` streams words as their boundaries are
reached instead of building a unit array for the remaining text;
`split_chars_by_width` stops at the retained-line limit and reports whether
more pieces exist; `split_explicit_lines` avoids copying content without LF or
CR. `p5/text_layout_test.mbt` covers word/character truncation call bounds,
no-false-truncation fitting lines, non-monotonic first-overflow breaks,
all-space truncation, and CR behavior.

Three pinned (`taskset -c 31`) before/after runs against the `7b7f4f5`
baseline with `moon bench --target native --release p5/text_layout_bench_test.mbt`
gave:

| Input | Before median (run range) | After median (run range) | Change |
| --- | ---: | ---: | ---: |
| 300 words × 5 chars | 107.69 µs (107.01–110.02 µs) | 87.15 µs (85.99–87.93 µs) | 19% lower |
| 900 chars, char wrapping | 134.50 µs (129.89–136.36 µs) | 121.91 µs (119.62–123.93 µs) | 9% lower |
| 1800 chars, char wrapping | 259.63 µs (245.44–269.48 µs) | 238.12 µs (236.35–245.12 µs) | 8% lower |
| 3600 chars, char wrapping | 535.43 µs (526.97–555.01 µs) | 483.54 µs (471.21–558.59 µs) | 10% lower |
| 900 near-full-width words | 4.24 ms (4.16–4.34 ms) | 4.17 ms (4.16–4.92 ms) | comparable |
| 1800 near-full-width words | 17.02 ms (16.73–17.06 ms) | 16.52 ms (15.85–18.16 ms) | comparable |
| 3600 words × 10 chars, `max_height=230`, 3 retained lines | 1.70 ms (1.68–1.84 ms) | 161.78 µs (156.44–171.09 µs) | about 10.5× faster |

Near-full-width word cases stayed comparable because exact layout still
measures whole candidates; bounding truncation does not change that superlinear
path, which still needs a host-provided incremental measurement contract that
accounts for shaping. Browser smoke now gates the 1,200-word, 13,199 B
Typography Playground fixture at `measuredDelta <= longTextBytes * 2` and
records finite positive append, measure, reuse, and call deltas; the local run
recorded 13,741 measured characters (73% less than the previous 51,299), 14,067
appended code points, 6 incremental measure reuses, 55 measure calls, and
49 ms end-to-end while retaining three truncated lines.

## Native fallback

`Recorder` and `NullSurface` use a deterministic equal-advance approximation:

- each Unicode character advances `0.5 * font.size`;
- positive letter spacing adds `spacing` between adjacent characters;
- ascent is `0.8 * size`, descent is `0.2 * size`;
- line gap and metrics height are `0.2 * size` and `1.2 * size`.

Fallback products saturate at the largest finite `Double`; non-finite letter
spacing is treated as `0.0`, non-finite font sizes fall back to `14 px`, and
negative finite sizes clamp to `0.0`. The fallback stays finite for huge finite
sizes instead of producing `Infinity`.

This fallback exists for native tests, headless recording, and hosts with no
font backend. It is **not actual font measurement**, does not match browser
glyph widths, and must not be used to make product claims about a particular
font. It intentionally depends only on the text and `FontSpec`.

## Browser and font differences

Different operating systems and browsers ship different fonts, metrics,
fallback order, and glyph advances. The same string and nominal font size can
produce different line breaks across machines. This is expected: the host
measurement contract makes MoonBit use the active browser's real metrics
instead of hard-coded font assumptions.

Mo Creative does not bundle or download fonts in CI. The bundled presets use
local system stacks:

```text
system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif
"SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace
Georgia, "Times New Roman", "Songti SC", "SimSun", serif
```

The playground waits for `document.fonts.ready` when the Font Loading API is
available and reports a font-stack status. A font-status failure is surfaced as
a warning; layout continues with the browser's local fallback rather than
crashing.

## Shaping and Unicode limits

This is simple line layout, not a complete typesetting engine. MoonBit does not
implement:

- Arabic, Indic, or other contextual glyph joining;
- bidirectional text ordering;
- kerning/ligature shaping beyond what the browser does while drawing a line;
- grapheme-cluster segmentation (combining marks and emoji ZWJ sequences may
  be split as individual Unicode characters during wrapping);
- font fallback selection, font decoding, or glyph atlas management.

Canvas2D may apply the browser's own shaping when the host draws a line. The
host's `measureText` result is the source of truth for line breaks, but no
MoonBit code inspects glyph IDs or guarantees script-specific behavior. The
UI labels the boundary explicitly as **host font metrics, no MoonBit shaping**.

## Minimal testable example

Inject measurements to test layout without a system font:

```moonbit
let metrics = @p5.TextMetrics::new(
  width=0.0,
  height=20.0,
  ascent=16.0,
  descent=4.0,
  line_gap=0.0,
)
let font = @p5.FontSpec::new("monospace", 16.0, leading=20.0)
let measure = fn(text) { text.length().to_double() * 8.0 }
let layout = @p5.layout_text(
  "alpha beta gamma",
  font,
  metrics,
  measure,
  max_width=64.0,
  align=@p5.HAlign::HCenter,
)
```

The reference tests are in
[`p5/text_layout_test.mbt`](../p5/text_layout_test.mbt) and
[`examples/typography_playground/sketch/typography_playground_test.mbt`](../examples/typography_playground/sketch/typography_playground_test.mbt).
They cover injected metrics, explicit and wrapped lines, alignment offsets,
letter spacing, line height, overlong words, whitespace, empty text, and
max-width/max-height boundaries without asserting a concrete system font's
glyph advances.

Run them under both targets:

```sh
moon test p5 --target native
moon test p5 --target wasm-gc
moon test examples/typography_playground/sketch --target native
moon test examples/typography_playground/sketch --target wasm-gc
```
