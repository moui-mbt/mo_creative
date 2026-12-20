///|
test "recorder captures the full surface vocabulary" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  let path = @p5.Path::new()
  path.move_to(0.0, 0.0)
  path.line_to(10.0, 5.0)
  path.close()
  let color = @p5.Color::rgb(255.0, 128.0, 0.0, a=128.0)
  surface.fill_rect(1.0, 2.0, 3.0, 4.0, color)
  surface.fill_rounded_rect(5.0, 6.0, 7.0, 8.0, 2.0, @p5.Color::black())
  surface.stroke_rounded_rect(
    9.0,
    10.0,
    11.0,
    12.0,
    3.0,
    @p5.Color::white(),
    2.5,
  )
  surface.clear_rect(0.0, 0.0, 960.0, 540.0)
  surface.fill_path(path, color)
  surface.stroke_path(
    path,
    @p5.Color::black(),
    3.0,
    @p5.StrokeCap::Round,
    @p5.StrokeJoin::Miter,
  )
  surface.clip_path(path)
  surface.clip_end()
  let events = recorder.snapshot()
  assert_true(events.length() == 8)
  assert_true(events[0].contains("fill_rect rgba(255,128,0,0.502)"))
  assert_true(events[0].contains("1,2,3,4"))
  assert_true(events[1].has_prefix("rrect rgb(0,0,0)"))
  assert_true(events[2].has_prefix("srrect rgb(255,255,255) w=2.5"))
  assert_true(events[3] == "clear_rect 0,0,960,540")
  assert_true(events[4].has_prefix("fill rgba(255,128,0,0.502)"))
  assert_true(events[4].contains("M0,0 L10,5 Z"))
  assert_true(events[5].has_prefix("stroke rgb(0,0,0) w=3"))
  assert_true(events[6].has_prefix("clip M0,0"))
  assert_true(events[7] == "clip_end")
}

///|
test "recorder captures transforms, state, text, and images" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  surface.set_transform(@p5.Matrix::translation(2.0, 3.0))
  surface.save()
  surface.restore()
  surface.set_blend_mode(@p5.BlendMode::Screen)
  surface.set_smoothing(false)
  surface.fill_text(
    "Hi",
    10.0,
    20.0,
    @p5.Color::white(),
    Some(@p5.Color::black()),
    2.0,
    @p5.FontSpec::new(size=16.0),
    @p5.HAlign::HCenter,
    @p5.VAlign::VCenter,
  )
  surface.draw_image(
    @p5.Image::new(32, 16),
    4.0,
    5.0,
    64.0,
    32.0,
    0.5,
    Some(@p5.Color::rgb(255.0, 0.0, 0.0)),
  )
  let events = recorder.snapshot()
  assert_true(events[0] == "transform 1 0 0 1 2 3")
  assert_true(events[1] == "save")
  assert_true(events[2] == "restore")
  assert_true(events[3] == "blend screen")
  assert_true(events[4] == "smooth false")
  assert_true(events[5].contains("text rgb(255,255,255) Hi at 10,20 size=16"))
  assert_true(events[5].contains("stroke=rgb(0,0,0) w=2"))
  assert_true(events[5].contains("align=center/middle"))
  assert_true(events[6].contains("image 32x16 at 4,5"))
  assert_true(events[6].contains("tint=rgb(255,0,0)"))
}

///|
test "recorder draw_image carries real RGBA pixels and scaling parameters" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  let image = @p5.Image::from_rgba(1, 1, b"\x0A\x14\x1E\x80")
  surface.draw_image(image, 0.0, 0.0, 100.0, 50.0, 0.5, None)
  let events = recorder.snapshot()
  assert_true(events[0].contains("image 1x1 at 0,0 size=100x50"))
  assert_true(events[0].contains("opacity=0.5 tint=none"))
  assert_true(events[0].contains("first=10,20,30,128"))
  assert_true(!events[0].contains("first=0,0,0,0"))
}

///|
test "sketch image defaults to the image pixel size" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 10.0, 10.0)
  let image = @p5.Image::from_rgba(2, 1, b"\x01\x02\x03\xFF\x04\x05\x06\x40")
  sketch.image(image, 3.0, 4.0, opacity=1.5)
  let events = recorder.snapshot()
  let event = events[events.length() - 1]
  assert_true(event.contains("image 2x1 at 3,4 size=2x1 opacity=1"))
  assert_true(event.contains("first=1,2,3,255"))
}

///|
test "recorder take clears the log while snapshot preserves it" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  surface.clear_rect(0.0, 0.0, 1.0, 1.0)
  assert_eq(recorder.snapshot().length(), 1)
  let taken = recorder.take()
  assert_eq(taken.length(), 1)
  assert_eq(recorder.snapshot().length(), 0)
}

///|
test "recorder text measurement and metrics are deterministic" {
  let recorder = @p5.Recorder::new()
  let font = @p5.FontSpec::new(size=20.0)
  assert_true(close(recorder.measure_width("hello", font), 50.0))
  let metrics = recorder.text_metrics(font)
  assert_true(close(metrics.height, 24.0))
  assert_true(close(metrics.ascent, 16.0))
  assert_true(close(metrics.descent, 4.0))
}

///|
test "null surface is callable and provides fallback text metrics" {
  let null = @p5.NullSurface::new()
  assert_true(null.is_null())
  let surface = null as &@p5.Surface
  let path = @p5.Path::new()
  path.rect_at(0.0, 0.0, 1.0, 1.0)
  surface.set_transform(@p5.Matrix::identity())
  surface.save()
  surface.restore()
  surface.fill_path(path, @p5.Color::black())
  surface.stroke_path(
    path,
    @p5.Color::white(),
    1.0,
    @p5.StrokeCap::Round,
    @p5.StrokeJoin::RoundJoin,
  )
  surface.fill_rect(0.0, 0.0, 1.0, 1.0, @p5.Color::black())
  surface.fill_rounded_rect(0.0, 0.0, 1.0, 1.0, 0.5, @p5.Color::black())
  surface.clear_rect(0.0, 0.0, 1.0, 1.0)
  surface.draw_image(@p5.Image::new(1, 1), 0.0, 0.0, 1.0, 1.0, 1.0, None)
  surface.clip_path(path)
  surface.clip_end()
  surface.fill_text(
    "x",
    0.0,
    0.0,
    @p5.Color::black(),
    None,
    1.0,
    @p5.FontSpec::new(),
    @p5.HAlign::Left,
    @p5.VAlign::Top,
  )
  surface.set_blend_mode(@p5.BlendMode::Add)
  surface.set_smoothing(true)
  let font = @p5.FontSpec::new(size=10.0)
  assert_true(close(surface.measure_width("abcd", font), 20.0))
  let metrics = surface.text_metrics(font)
  assert_true(close(metrics.height, 12.0))
}

///|
test "recorder color formatting normalizes raw non-finite fields" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  let infinity = 1.0e309
  let nan = infinity - infinity
  let raw : @p5.Color = { r: nan, g: infinity, b: -infinity, a: nan, }
  surface.fill_rect(0.0, 0.0, 1.0, 1.0, raw)
  let events = recorder.snapshot()
  assert_true(events[0].contains("fill_rect rgba(0,255,0,0)"))
}
