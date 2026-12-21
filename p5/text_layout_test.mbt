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
/// Models pair-wise kerning: `'a'` followed by `'V'` advances five units
/// instead of the twenty units two independent glyphs would add, so additive
/// width sums are not exact.
fn kerned_measure(text : String) -> Double {
  let mut width = 0.0
  let mut previous = 0
  for ch in text {
    let code = ch.to_int()
    if code == 86 && previous == 97 {
      width = width - 15.0
    }
    width = width + 10.0
    previous = code
  }
  width
}

///|
/// Deliberately non-monotonic at word boundaries: two words are wider than
/// three words, while four words overflow again. Sequential wrapping must stop
/// at the first overflowing candidate instead of searching for a later fit.
fn wave_word_measure(text : String) -> Double {
  let mut spaces = 0
  for ch in text {
    if ch.to_int() == 32 {
      spaces = spaces + 1
    }
  }
  match spaces {
    0 => 10.0
    1 => 30.0
    2 => 20.0
    _ => 40.0
  }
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
test "layout_text uses exact whole-candidate measurements for kerning" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let joined = @p5.layout_text(
    "abaV",
    font,
    fixed_metrics(),
    kerned_measure,
    max_width=28.0,
  )
  assert_eq(joined.lines.length(), 1)
  assert_eq(joined.lines[0].text, "abaV")
  assert_true(close(joined.width, 25.0))
  let split = @p5.layout_text(
    "abaV",
    font,
    fixed_metrics(),
    kerned_measure,
    max_width=22.0,
  )
  assert_eq(split.lines.length(), 2)
  assert_eq(split.lines[0].text, "ab")
  assert_eq(split.lines[1].text, "aV")
  assert_true(close(split.lines[0].width, 20.0))
  assert_true(close(split.lines[1].width, 5.0))
}

///|
test "layout_text keeps first-overflow word breaks for non-monotonic measures" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let layout = @p5.layout_text(
    "a b c d",
    font,
    fixed_metrics(),
    wave_word_measure,
    max_width=25.0,
  )
  assert_eq(layout.lines.length(), 4)
  assert_eq(layout.lines[0].text, "a")
  assert_eq(layout.lines[1].text, "b")
  assert_eq(layout.lines[2].text, "c")
  assert_eq(layout.lines[3].text, "d")
}

///|
test "layout_text reuses candidate widths without duplicate measurement" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let mut wrapped_calls = 0
  let wrapped_measure = fn(text) {
    wrapped_calls = wrapped_calls + 1
    fixed_measure(text)
  }
  let wrapped = @p5.layout_text(
    "alpha beta",
    font,
    fixed_metrics(),
    wrapped_measure,
    max_width=60.0,
  )
  assert_eq(wrapped.lines.length(), 2)
  assert_eq(wrapped_calls, 4)
  let mut fit_calls = 0
  let fit_measure = fn(text) {
    fit_calls = fit_calls + 1
    fixed_measure(text)
  }
  let fitting = @p5.layout_text(
    "hello",
    font,
    fixed_metrics(),
    fit_measure,
    max_width=100.0,
  )
  assert_eq(fitting.lines.length(), 1)
  assert_eq(fit_calls, 1)
  let mut clipped_calls = 0
  let clipped_measure = fn(text) {
    clipped_calls = clipped_calls + 1
    fixed_measure(text)
  }
  let clipped = @p5.layout_text(
    "a\nb\nc",
    font,
    fixed_metrics(),
    clipped_measure,
    max_height=30.0,
  )
  assert_eq(clipped.lines.length(), 2)
  assert_eq(clipped_calls, 2)
  let mut char_clipped_calls = 0
  let char_clipped_measure = fn(text) {
    char_clipped_calls = char_clipped_calls + 1
    fixed_measure(text)
  }
  let char_clipped = @p5.layout_text(
    "abcdefghij",
    font,
    fixed_metrics(),
    char_clipped_measure,
    max_width=20.0,
    max_height=15.0,
    wrap=@p5.TextWrap::Char,
  )
  assert_eq(char_clipped.lines.length(), 1)
  assert_eq(char_clipped.lines[0].text, "ab")
  assert_eq(char_clipped_calls, 4)
}

///|
test "layout_text stops word wrapping after retained max-height lines" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let mut calls = 0
  let measure = fn(text) {
    calls = calls + 1
    fixed_measure(text)
  }
  let text = "aa bb cc dd ee ff gg hh ii jj kk ll mm nn oo pp"
  let layout = @p5.layout_text(
    text,
    font,
    fixed_metrics(),
    measure,
    max_width=40.0,
    max_height=30.0,
  )
  assert_eq(layout.lines.length(), 2)
  assert_eq(layout.lines[0].text, "aa")
  assert_eq(layout.lines[1].text, "bb")
  assert_true(layout.truncated)
  assert_eq(calls, 5)
}

///|
test "layout_text stops character wrapping at the truncation boundary" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let mut calls = 0
  let measure = fn(text) {
    calls = calls + 1
    fixed_measure(text)
  }
  let layout = @p5.layout_text(
    "abcdefghijklmnopqrst",
    font,
    fixed_metrics(),
    measure,
    max_width=20.0,
    max_height=45.0,
    wrap=@p5.TextWrap::Char,
  )
  assert_eq(layout.lines.length(), 3)
  assert_eq(layout.lines[0].text, "ab")
  assert_eq(layout.lines[1].text, "cd")
  assert_eq(layout.lines[2].text, "ef")
  assert_true(layout.truncated)
  assert_eq(calls, 10)
}

///|
test "layout_text does not truncate when wrapped lines fit max height" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let layout = @p5.layout_text(
    "aa bb",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=40.0,
    max_height=30.0,
  )
  assert_eq(layout.lines.length(), 2)
  assert_eq(layout.lines[0].text, "aa")
  assert_eq(layout.lines[1].text, "bb")
  assert_false(layout.truncated)
}

///|
test "layout_text keeps first-overflow truncation for non-monotonic measures" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let mut calls = 0
  let measure = fn(text) {
    calls = calls + 1
    wave_word_measure(text)
  }
  let layout = @p5.layout_text(
    "a b c d",
    font,
    fixed_metrics(),
    measure,
    max_width=25.0,
    max_height=30.0,
  )
  assert_eq(layout.lines.length(), 2)
  assert_eq(layout.lines[0].text, "a")
  assert_eq(layout.lines[1].text, "b")
  assert_true(layout.truncated)
  assert_eq(calls, 5)
}

///|
test "layout_text truncates all-space lines without scanning extra pieces" {
  let font = @p5.FontSpec::new(size=10.0, leading=15.0)
  let mut calls = 0
  let measure = fn(text) {
    calls = calls + 1
    fixed_measure(text)
  }
  let layout = @p5.layout_text(
    "   ",
    font,
    fixed_metrics(),
    measure,
    max_width=10.0,
    max_height=15.0,
  )
  assert_eq(layout.lines.length(), 1)
  assert_eq(layout.lines[0].text, " ")
  assert_true(layout.truncated)
  assert_eq(calls, 4)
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
  let carriage = @p5.layout_text(
    "a\rb\r\nc\r",
    font,
    fixed_metrics(),
    fixed_measure,
  )
  assert_eq(carriage.lines.length(), 2)
  assert_eq(carriage.lines[0].text, "ab")
  assert_eq(carriage.lines[1].text, "c")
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
  let overflow_spaces = @p5.layout_text(
    "   ",
    font,
    fixed_metrics(),
    fixed_measure,
    max_width=25.0,
  )
  assert_eq(overflow_spaces.lines.length(), 2)
  assert_eq(overflow_spaces.lines[0].text, "  ")
  assert_eq(overflow_spaces.lines[1].text, " ")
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

///|
test "layout_text keeps fallback metrics finite for huge or invalid fonts" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  let font = @p5.FontSpec::new(size=max, leading=0.0)
  let metrics = @p5.TextMetrics::new(
    width=nan,
    height=infinity,
    ascent=nan,
    descent=infinity,
    line_gap=infinity,
  )
  let layout = @p5.layout_text("a\nb", font, metrics, fixed_measure)
  assert_eq(layout.lines.length(), 2)
  assert_true(layout.width.is_finite())
  assert_true(layout.height.is_finite())
  assert_true(layout.line_height.is_finite())
  assert_true(layout.line_height > 0.0)
  assert_true(layout.metrics.width.is_finite())
  assert_true(layout.metrics.height.is_finite())
  assert_true(layout.metrics.ascent.is_finite())
  assert_true(layout.metrics.descent.is_finite())
  assert_true(layout.metrics.line_gap.is_finite())
  for line in layout.lines {
    assert_true(line.width.is_finite())
    assert_true(line.x.is_finite())
  }
}

///|
test "layout_text saturates overflow for multiple lines and tiny leading" {
  let max = 1.7976931348623157e308
  let huge = @p5.FontSpec::new(size=10.0, leading=max)
  let saturated = @p5.layout_text("a\nb", huge, fixed_metrics(), fixed_measure)
  assert_eq(saturated.lines.length(), 2)
  assert_true(saturated.height.is_finite())
  assert_eq(saturated.height, max)
  let tiny = @p5.FontSpec::new(size=10.0, leading=1.0e-308)
  let unlimited = @p5.layout_text(
    "a\nb\nc",
    tiny,
    fixed_metrics(),
    fixed_measure,
    max_height=max,
  )
  assert_eq(unlimited.lines.length(), 3)
  assert_false(unlimited.truncated)
  assert_true(unlimited.height.is_finite())
}
