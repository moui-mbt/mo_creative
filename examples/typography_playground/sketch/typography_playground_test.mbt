///|
using @sketch {type TextAlignKind, type TypographyPlayground}

///|
test "typography defaults produce measured lines and a metrics panel" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let playground = TypographyPlayground::new()
  playground.draw(sketch)
  assert_eq(playground.frame_count(), 1)
  assert_true(playground.line_count() >= 3)
  assert_true(playground.layout_width() > 0.0)
  assert_true(playground.layout_height() > 0.0)
  assert_true(playground.ascent() > 0.0)
  assert_true(playground.descent() > 0.0)
  let events = recorder.snapshot()
  assert_true(
    events.any(event => event.contains("HOST FONT METRICS / NO MOONBIT SHAPING")),
  )
  assert_true(events.any(event => event.contains("MEASURED ")))
}

///|
test "typography empty text draws an explicit empty state" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let playground = TypographyPlayground::new()
  playground.set_text("")
  playground.draw(sketch)
  assert_eq(playground.line_count(), 0)
  assert_true(playground.layout_width() == 0.0)
  assert_true(playground.layout_height() == 0.0)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("空文本")))
  assert_true(events.any(event => event.contains("EMPTY TEXT")))
}

///|
test "typography wrapping and alignment react to controls" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let playground = TypographyPlayground::new()
  playground.set_text("alpha beta gamma delta")
  playground.set_font_size(24.0)
  playground.set_line_height(34.0)
  playground.set_letter_spacing(1.5)
  playground.set_wrap_width(150.0)
  playground.set_align(TextAlignKind::Center)
  playground.draw(sketch)
  let narrow_lines = playground.line_count()
  assert_true(narrow_lines > 1)
  assert_true(playground.truncated() == false)
  playground.set_wrap_width(760.0)
  playground.draw(sketch)
  assert_true(playground.line_count() < narrow_lines)
  assert_eq(playground.align(), TextAlignKind::Center)
  assert_eq(playground.font_size(), 24.0)
  assert_eq(playground.line_height(), 34.0)
  assert_eq(playground.letter_spacing(), 1.5)
}

///|
test "typography controls clamp invalid values" {
  let playground = TypographyPlayground::new()
  playground.set_font_size(-100.0)
  assert_eq(playground.font_size(), 12.0)
  playground.set_font_size(300.0)
  assert_eq(playground.font_size(), 120.0)
  playground.set_line_height(1.0)
  assert_eq(playground.line_height(), 120.0)
  playground.set_letter_spacing(-100.0)
  assert_eq(playground.letter_spacing(), -4.0)
  playground.set_letter_spacing(100.0)
  assert_eq(playground.letter_spacing(), 32.0)
  playground.set_wrap_width(1.0)
  assert_eq(playground.wrap_width(), 80.0)
  playground.set_wrap_width(2000.0)
  assert_eq(playground.wrap_width(), 816.0)
  playground.set_align_code(2)
  assert_eq(playground.align(), TextAlignKind::Right)
  assert_eq(TextAlignKind::from_code(99), TextAlignKind::Left)
  playground.set_weight(700)
  assert_eq(playground.weight(), 700)
  playground.set_family("Monospace")
  assert_eq(playground.family(), "monospace")
  playground.set_family("serif")
  assert_eq(playground.family(), "serif")
  playground.set_family("comic-sans")
  assert_eq(playground.family(), "sans-serif")
}

///|
test "typography max height truncates whole lines" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let playground = TypographyPlayground::new()
  playground.set_text("one two three four five six seven eight nine ten")
  playground.set_font_size(48.0)
  playground.set_line_height(60.0)
  playground.set_wrap_width(120.0)
  playground.draw(sketch)
  assert_true(playground.truncated())
  assert_true(playground.line_count() >= 1)
  let content_lines = recorder
    .snapshot()
    .filter(event => {
      event.has_prefix("text ") && event.contains("size=48 align=left/baseline")
    })
  assert_eq(content_lines.length(), playground.line_count())
}

///|
test "typography draws retained lines with anchor-relative alignment" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let playground = TypographyPlayground::new()
  playground.set_text("alpha\nbeta")
  playground.set_font_size(20.0)
  playground.set_line_height(30.0)
  playground.set_letter_spacing(0.0)
  playground.set_wrap_width(680.0)
  let cases : Array[(TextAlignKind, String, String)] = [
    (Left, "alpha at 68,180", "beta at 68,210"),
    (Center, "alpha at 455,180", "beta at 460,210"),
    (Right, "alpha at 842,180", "beta at 852,210"),
  ]
  for case in cases {
    let (align, expected_alpha, expected_beta) = case
    playground.set_align(align)
    ignore(recorder.take())
    playground.draw(sketch)
    assert_eq(playground.line_count(), 2)
    let events = recorder.snapshot()
    let content_lines = events.filter(event => {
      event.has_prefix("text ") && event.contains("size=20 align=left/baseline")
    })
    assert_eq(content_lines.length(), 2)
    assert_true(content_lines[0].contains(expected_alpha))
    assert_true(content_lines[1].contains(expected_beta))
  }
}
