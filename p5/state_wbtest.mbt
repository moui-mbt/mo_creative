///|
test "graphics image_size sanitizes mutated canvas dimensions" {
  let recorder = Recorder::new()
  let sketch = Sketch::new(recorder as &Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(10, 10)
  graphics.no_stroke()
  graphics.fill(Color::rgb(0.0, 0.0, 255.0))
  graphics.rect(0.0, 0.0, 10.0, 10.0)
  let infinity = 1.0e309
  let nan = infinity - infinity

  graphics.width = nan
  graphics.height = 10.0
  let (first_width, first_height) = graphics.image_size()
  assert_eq(first_width, 0.0)
  assert_eq(first_height, 10.0)
  sketch.image(graphics, 0.0, 0.0)
  assert_true(recorder.take().is_empty())
  sketch.image(graphics, 0.0, 0.0, width=50.0, height=50.0)
  assert_true(recorder.take().length() > 0)

  graphics.width = 10.0
  graphics.height = infinity
  let (second_width, second_height) = graphics.image_size()
  assert_eq(second_width, 10.0)
  assert_eq(second_height, 0.0)
  sketch.image(graphics, 0.0, 0.0)
  assert_true(recorder.take().is_empty())

  graphics.width = -5.0
  graphics.height = 10.0
  let (third_width, third_height) = graphics.image_size()
  assert_eq(third_width, 0.0)
  assert_eq(third_height, 10.0)
  sketch.image(graphics, 0.0, 0.0)
  assert_true(recorder.take().is_empty())
}

///|
test "graphics replay rejects non-finite and negative recording dimensions" {
  let recorder = Recorder::new()
  let sketch = Sketch::new(recorder as &Surface, 100.0, 100.0)
  let infinity = 1.0e309
  let nan = infinity - infinity

  sketch.replay_graphics(
    RecordingSurface::new(nan, 10.0),
    0.0,
    0.0,
    50.0,
    50.0,
    1.0,
    None,
  )
  assert_true(recorder.take().is_empty())
  sketch.replay_graphics(
    RecordingSurface::new(10.0, infinity),
    0.0,
    0.0,
    50.0,
    50.0,
    1.0,
    None,
  )
  assert_true(recorder.take().is_empty())
  sketch.replay_graphics(
    RecordingSurface::new(-5.0, 10.0),
    0.0,
    0.0,
    50.0,
    50.0,
    1.0,
    None,
  )
  assert_true(recorder.take().is_empty())
  sketch.replay_graphics(
    RecordingSurface::new(10.0, 10.0),
    nan,
    infinity,
    infinity,
    nan,
    nan,
    None,
  )
  assert_true(recorder.take().is_empty())
  sketch.replay_graphics(
    RecordingSurface::new(10.0, 10.0),
    0.0,
    0.0,
    50.0,
    50.0,
    1.0,
    None,
  )
  assert_true(recorder.take().length() > 0)
}

///|
test "background and clear sanitize mutated canvas dimensions" {
  let recorder = Recorder::new()
  let sketch = Sketch::new(recorder as &Surface, 100.0, 100.0)
  let infinity = 1.0e309
  let nan = infinity - infinity

  sketch.width = nan
  sketch.height = -20.0
  sketch.background(Color::white())
  let background_events = recorder.take()
  assert_true(
    background_events[background_events.length() - 1].contains(
      "fill_rect rgb(255,255,255) 0,0,0,0",
    ),
  )
  sketch.clear()
  let clear_events = recorder.take()
  assert_eq(clear_events[clear_events.length() - 1], "clear_rect 0,0,0,0")

  sketch.width = infinity
  sketch.height = 50.0
  sketch.background(Color::white())
  let huge_events = recorder.take()
  assert_true(
    huge_events[huge_events.length() - 1].contains(
      "fill_rect rgb(255,255,255) 0,0,0,50",
    ),
  )
  sketch.clear()
  let huge_clear = recorder.take()
  assert_eq(huge_clear[huge_clear.length() - 1], "clear_rect 0,0,0,50")
}
