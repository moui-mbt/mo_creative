///|
fn fixed_measure(text : String) -> Double {
  let mut count = 0
  for _ in text {
    count = count + 1
  }
  count.to_double() * 10.0
}

///|
fn fixed_metrics() -> @p5.TextMetrics {
  @p5.TextMetrics::new(
    width=0.0,
    height=15.0,
    ascent=12.0,
    descent=3.0,
    line_gap=2.0,
  )
}

///|
test "layout_text uses injected measurements and line height" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0, letter_spacing=2.0)
  let layout = @p5.layout_text("ab", font, fixed_metrics(), fn(text) {
    let mut count = 0
    for _ in text {
      count = count + 1
    }
    count.to_double() * 10.0 + (count - 1).to_double() * font.letter_spacing
  })
  assert_eq(layout.lines.length(), 1)
  assert_true(close(layout.width, 22.0))
  assert_true(close(layout.height, 15.0))
  assert_true(close(layout.line_height, 15.0))
  assert_true(close(layout.metrics.ascent, 12.0))
  assert_true(close(layout.metrics.descent, 3.0))
  assert_true(close(layout.metrics.line_gap, 2.0))
}

///|
test "layout_text wraps words and drops boundary spaces" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let layout = @p5.layout_text(
    "alpha beta",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=60.0,
  )
  assert_eq(layout.lines.length(), 2)
  assert_eq(layout.lines[0].text, "alpha")
  assert_eq(layout.lines[1].text, "beta")
  assert_true(close(layout.lines[0].width, 50.0))
  assert_true(close(layout.lines[1].width, 40.0))
  assert_true(close(layout.width, 50.0))
  assert_true(close(layout.height, 30.0))
}

///|
test "layout_text alignment uses anchor-relative offsets" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let left = @p5.layout_text(
    "alpha\nbeta",
    font,
    fixed_metrics(),
    fixed_measure,
    align=@p5.HAlign::Left,
  )
  let center = @p5.layout_text(
    "alpha\nbeta",
    font,
    fixed_metrics(),
    fixed_measure,
    align=@p5.HAlign::HCenter,
  )
  let right = @p5.layout_text(
    "alpha\nbeta",
    font,
    fixed_metrics(),
    fixed_measure,
    align=@p5.HAlign::Right,
  )
  assert_true(close(left.lines[0].x, 0.0))
  assert_true(close(center.lines[0].x, -25.0))
  assert_true(close(center.lines[1].x, -20.0))
  assert_true(close(right.lines[0].x, -50.0))
  assert_true(close(right.lines[1].x, -40.0))
}

///|
test "layout_text preserves explicit newlines and handles empty content" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let empty = @p5.layout_text(
    "",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=20.0,
  )
  assert_eq(empty.lines.length(), 0)
  assert_true(close(empty.height, 0.0))
  assert_true(close(empty.width, 0.0))
  let newline = @p5.layout_text("\n", font, fixed_metrics(), fixed_measure)
  assert_eq(newline.lines.length(), 2)
  assert_eq(newline.lines[0].text, "")
  assert_eq(newline.lines[1].text, "")
  assert_true(close(newline.height, 30.0))
  let mixed = @p5.layout_text("a\n\nb", font, fixed_metrics(), fixed_measure)
  assert_eq(mixed.lines.length(), 3)
  assert_eq(mixed.lines[1].text, "")
  assert_true(close(mixed.height, 45.0))
}

///|
test "layout_text splits an overlong word by characters" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let layout = @p5.layout_text(
    "abcdefghij",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=35.0,
  )
  assert_eq(layout.lines.length(), 4)
  assert_eq(layout.lines[0].text, "abc")
  assert_eq(layout.lines[1].text, "def")
  assert_eq(layout.lines[2].text, "ghi")
  assert_eq(layout.lines[3].text, "j")
}

///|
test "layout_text preserves whitespace when it fits" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let layout = @p5.layout_text(
    "  hello  ",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=100.0,
  )
  assert_eq(layout.lines.length(), 1)
  assert_eq(layout.lines[0].text, "  hello  ")
  let wrapped = @p5.layout_text(
    "hello world",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=50.0,
  )
  assert_eq(wrapped.lines.length(), 2)
  assert_eq(wrapped.lines[0].text, "hello")
  assert_eq(wrapped.lines[1].text, "world")
}

///|
test "layout_text max width and max height boundaries" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let exact = @p5.layout_text(
    "12345",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=50.0,
  )
  assert_eq(exact.lines.length(), 1)
  let unlimited = @p5.layout_text(
    "alpha beta",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=0.0,
  )
  assert_eq(unlimited.lines.length(), 1)
  let clipped = @p5.layout_text(
    "a\nb\nc\nd",
    font,
    fixed_metrics(),
    fixed_measure,
    max_height=37.0,
  )
  assert_eq(clipped.lines.length(), 2)
  assert_true(clipped.truncated)
  assert_true(close(clipped.height, 30.0))
}

///|
test "recorder fallback includes letter spacing deterministically" {
  let recorder = @p5.Recorder::new()
  let font = @p5.FontSpec::new(size=10.0, letter_spacing=2.0)
  assert_true(close(recorder.measure_width("abc", font), 19.0))
  let metrics = recorder.text_metrics(font)
  assert_true(close(metrics.height, 12.0))
  assert_true(close(metrics.line_gap, 2.0))
}

///|
test "sketch text layout and measure_text use the injected surface" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 100.0)
  sketch.text_size(10.0)
  sketch.text_leading(15.0)
  sketch.text_letter_spacing(2.0)
  sketch.text_align(@p5.HAlign::HCenter)
  let layout = sketch.layout_text("alpha beta", max_width=60.0)
  assert_eq(layout.lines.length(), 2)
  assert_true(close(sketch.measure_text("abc").width, 19.0))
  assert_true(close(sketch.text_metrics().ascent, 8.0))
  assert_true(close(sketch.text_line_gap(), 2.0))
}
