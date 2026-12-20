///|
test "frame lifecycle runs setup once and advances frame time" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 320.0, 180.0)
  let mut setup_count = 0
  let mut draw_count = 0
  sketch.setup(fn(_) { setup_count = setup_count + 1 })
  sketch.draw(fn(_) { draw_count = draw_count + 1 })
  assert_true(sketch.frame(1000.0))
  assert_eq(setup_count, 1)
  assert_eq(draw_count, 1)
  assert_eq(sketch.frame_count, 1)
  assert_true(sketch.delta_time == 0.0)
  assert_true(sketch.millis() == 0.0)
  assert_true(sketch.frame(1016.0))
  assert_eq(setup_count, 1)
  assert_eq(draw_count, 2)
  assert_eq(sketch.frame_count, 2)
  assert_true(close(sketch.delta_time, 16.0))
  assert_true(close(sketch.millis(), 16.0))
  assert_false(sketch.frame(1016.0))
  assert_eq(draw_count, 2)
}

///|
test "non-finite host timestamps and frame rates are ignored" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 320.0, 180.0)
  let mut setup_count = 0
  let mut draw_count = 0
  sketch.setup(fn(_) { setup_count = setup_count + 1 })
  sketch.draw(fn(_) { draw_count = draw_count + 1 })
  assert_false(sketch.frame(1.0 / 0.0))
  assert_false(sketch.frame(-1.0 / 0.0))
  assert_false(sketch.frame(0.0 / 0.0))
  assert_eq(setup_count, 0)
  assert_eq(draw_count, 0)
  assert_eq(sketch.frame_count, 0)
  assert_true(sketch.millis() == 0.0)
  assert_true(sketch.frame(1000.0))
  assert_eq(setup_count, 1)
  assert_eq(draw_count, 1)
  assert_eq(sketch.frame_count, 1)
  assert_false(sketch.frame(1.0 / 0.0))
  assert_false(sketch.frame(-1.0 / 0.0))
  assert_false(sketch.frame(0.0 / 0.0))
  assert_eq(setup_count, 1)
  assert_eq(draw_count, 1)
  assert_eq(sketch.frame_count, 1)
  assert_true(sketch.millis() == 0.0)
  assert_true(sketch.delta_time == 0.0)
  assert_true(sketch.frame(1016.0))
  assert_eq(sketch.frame_count, 2)
  assert_true(close(sketch.delta_time, 16.0))
  assert_true(close(sketch.millis(), 16.0))
  assert_true(close(sketch.get_frame_rate(), 60.0))
  sketch.frame_rate(30.0)
  assert_true(close(sketch.get_frame_rate(), 30.0))
  sketch.frame_rate(1.0 / 0.0)
  sketch.frame_rate(-1.0 / 0.0)
  sketch.frame_rate(0.0 / 0.0)
  sketch.frame_rate(0.0)
  sketch.frame_rate(-15.0)
  assert_true(close(sketch.get_frame_rate(), 30.0))
}

///|
test "no_loop and request_redraw control draw scheduling" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let mut draws = 0
  sketch.draw(fn(_) { draws = draws + 1 })
  assert_true(sketch.frame(0.0))
  sketch.no_loop()
  assert_false(sketch.is_looping())
  assert_false(sketch.frame(16.0))
  assert_eq(draws, 1)
  sketch.request_redraw(frames=2)
  assert_true(sketch.frame(16.0))
  assert_true(sketch.frame(16.0))
  assert_false(sketch.frame(16.0))
  assert_eq(draws, 3)
  sketch.loop_()
  assert_true(sketch.frame(32.0))
  assert_eq(draws, 4)
}

///|
test "push and pop restore style and matrix across nested transforms" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  let default_fill = sketch.get_fill()
  sketch.push()
  sketch.translate(10.0, 20.0)
  sketch.scale(2.0, y=3.0)
  sketch.fill(@p5.Color::rgb(255.0, 0.0, 0.0))
  let inner = sketch.get_matrix()
  let (inner_x, inner_y) = inner.transform_point(1.0, 1.0)
  assert_true(close(inner_x, 12.0))
  assert_true(close(inner_y, 23.0))
  assert_true(sketch.get_fill() == Some(@p5.Color::rgb(255.0, 0.0, 0.0)))
  sketch.pop()
  assert_true(sketch.get_fill() == default_fill)
  assert_true(sketch.get_matrix().is_identity())
  sketch.pop()
  assert_true(sketch.get_matrix().is_identity())
  let events = recorder.snapshot()
  assert_eq(events.length(), 2)
  assert_true(events[0] == "save")
  assert_true(events[1] == "restore")
}

///|
test "translate rotate and scale compose into canvas coordinates" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  sketch.translate(50.0, 60.0)
  sketch.rotate(@p5.HALF_PI)
  sketch.scale(2.0, y=2.0)
  let (x, y) = sketch.get_matrix().transform_point(10.0, 0.0)
  assert_true(close(x, 50.0))
  assert_true(close(y, 80.0))
  assert_true(close(sketch.get_matrix().scale_factor(), 2.0))
  sketch.angle_mode(@p5.AngleMode::Degrees)
  sketch.reset_matrix()
  sketch.rotate(90.0)
  let (rx, ry) = sketch.get_matrix().transform_point(1.0, 0.0)
  assert_true(close(rx, 0.0))
  assert_true(close(ry, 1.0))
  sketch.reset_matrix()
  assert_true(sketch.get_matrix().is_identity())
}

///|
test "pointer input updates position, drag state, and callbacks" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 300.0, 200.0)
  let mut presses = 0
  let mut moves = 0
  let mut drags = 0
  let mut releases = 0
  sketch.on_mouse_pressed(fn(_) { presses = presses + 1 })
  sketch.on_mouse_moved(fn(_) { moves = moves + 1 })
  sketch.on_mouse_dragged(fn(_) { drags = drags + 1 })
  sketch.on_mouse_released(fn(_) { releases = releases + 1 })
  sketch.set_mouse_position(10.0, 20.0)
  assert_true(sketch.frame(0.0))
  sketch.pointer_move(15.0, 25.0)
  assert_eq(moves, 1)
  assert_eq(drags, 0)
  sketch.pointer_down(40.0, 50.0)
  assert_eq(presses, 1)
  assert_true(sketch.mouse_is_pressed)
  assert_eq(sketch.mouse_button, 0)
  assert_true(close(sketch.moved_x, 25.0))
  assert_true(close(sketch.moved_y, 25.0))
  sketch.pointer_move(60.0, 70.0)
  assert_eq(drags, 1)
  assert_eq(moves, 1)
  sketch.pointer_up(80.0, 90.0)
  assert_eq(releases, 1)
  assert_false(sketch.mouse_is_pressed)
  assert_true(close(sketch.mouse_x, 80.0))
  assert_true(close(sketch.mouse_y, 90.0))
  assert_true(sketch.frame(16.0))
  assert_true(close(sketch.pmouse_x, 10.0))
  assert_true(close(sketch.pmouse_y, 20.0))
}

///|
test "keyboard touch focus and text input update sketch state" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 300.0, 200.0)
  let mut keys = 0
  sketch.on_key_pressed(fn(_) { keys = keys + 1 })
  sketch.key_down("a", code="KeyA", key_code=65)
  assert_eq(keys, 1)
  assert_true(sketch.key_is_pressed)
  assert_true(sketch.key_is_down("a"))
  assert_true(sketch.key == "a")
  assert_true(sketch.code == "KeyA")
  assert_eq(sketch.key_code, 65)
  sketch.key_up("a")
  assert_false(sketch.key_is_pressed)
  assert_false(sketch.key_is_down("a"))
  let mut touches_started = 0
  let mut touches_ended = 0
  sketch.on_touch_started(fn(_) { touches_started = touches_started + 1 })
  sketch.on_touch_ended(fn(_) { touches_ended = touches_ended + 1 })
  sketch.touch_started_at(7, 12.0, 34.0, pressure=2.0)
  assert_eq(touches_started, 1)
  assert_eq(sketch.touches.length(), 1)
  assert_true(close(sketch.touches[0].pressure, 1.0))
  sketch.touch_moved_to(7, 20.0, 40.0)
  assert_true(close(sketch.touches[0].x, 20.0))
  sketch.touch_ended_at(7)
  assert_eq(touches_ended, 1)
  assert_true(sketch.touches.is_empty())
  sketch.text_input("moon")
  assert_true(sketch.last_input_text == "moon")
  sketch.composition_start()
  assert_true(sketch.composing)
  sketch.composition_update("cre")
  assert_true(sketch.composition_text == "cre")
  sketch.composition_end("creative")
  assert_false(sketch.composing)
  assert_true(sketch.composition_text == "")
  assert_true(sketch.last_input_text == "creative")
  sketch.focus_changed(false)
  assert_false(sketch.focused)
}

///|
test "shape vertices produce path fill and rect primitives" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  sketch.background(@p5.Color::rgb(8.0, 12.0, 24.0))
  sketch.no_stroke()
  sketch.begin_shape()
  sketch.vertex(10.0, 10.0)
  sketch.vertex(40.0, 10.0)
  sketch.quadratic_vertex(50.0, 20.0, 40.0, 30.0)
  sketch.end_shape(close=true)
  sketch.rect(60.0, 70.0, 20.0, 10.0, tl=4.0, tr=4.0, br=4.0, bl=4.0)
  sketch.circle(100.0, 100.0, 12.0)
  let events = recorder.snapshot()
  assert_true(events.length() >= 4)
  let mut background = false
  let mut shaped = false
  let mut rounded = 0
  for event in events {
    if event.has_prefix("fill_rect rgb(8,12,24)") && event.contains("200,200") {
      background = true
    }
    if event.has_prefix("fill ") &&
      event.contains("M10,10 L40,10 Q50,20 40,30 Z") {
      shaped = true
    }
    if event.has_prefix("rrect ") {
      rounded = rounded + 1
    }
  }
  assert_true(background)
  assert_true(shaped)
  assert_eq(rounded, 2)
}

///|
test "invalid colors and transforms keep sketch state finite" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  let infinity = 1.0e309
  let nan = infinity - infinity
  let raw : @p5.Color = { r: nan, g: infinity, b: -infinity, a: nan, }
  sketch.fill(raw)
  let stored = sketch.get_fill().unwrap()
  assert_true(close(stored.green(), 255.0))
  assert_true(close(stored.alpha(), 0.0))
  assert_true(close(sketch.red(raw), 0.0))
  assert_true(close(sketch.green(raw), 255.0))
  sketch.translate(nan, infinity)
  sketch.rotate(infinity)
  sketch.scale(infinity, y=nan)
  sketch.shear_x(infinity)
  sketch.shear_y(nan)
  sketch.apply_matrix(nan, infinity, -infinity, nan, infinity, nan)
  let matrix = sketch.get_matrix()
  let (x, y) = matrix.transform_point(1.0, 1.0)
  assert_true(x.is_finite() && y.is_finite())
  assert_true(matrix.scale_factor().is_finite())

  let image = sketch.create_image(2, 2)
  sketch.image(image, 0.0, 0.0, tint=Some(raw))
  let first_events = recorder.take()
  let first_draw = first_events[first_events.length() - 1]
  assert_true(first_draw.contains("tint=rgba(0,255,0,0)"))
  image.draw_as_image(sketch, 4.0, 4.0, 2.0, 2.0, 0.5, Some(raw))
  let second_events = recorder.take()
  let second_draw = second_events[second_events.length() - 1]
  assert_true(second_draw.contains("tint=rgba(0,255,0,0)"))
  image.draw_as_image(sketch, nan, infinity, infinity, nan, nan, Some(raw))
  let third_events = recorder.take()
  let third_draw = third_events[third_events.length() - 1]
  assert_true(third_draw.contains("at 0,0 size=0x0 opacity=0"))
  assert_true(sketch_event_is_finite(third_draw))
}

///|
fn sketch_event_is_finite(event : String) -> Bool {
  !(event.contains("NaN") ||
  event.contains("nan") ||
  event.contains("Inf") ||
  event.contains("inf"))
}

///|
test "sketch numeric style canvas and text setters ignore non-finite values" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 100.0)
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  sketch.text_size(16.0)
  assert_true(close(sketch.get_text_size(), 16.0))
  assert_true(close(sketch.get_text_leading(), 19.2))
  sketch.text_size(nan)
  sketch.text_size(infinity)
  assert_true(close(sketch.get_text_size(), 16.0))
  assert_true(close(sketch.get_text_leading(), 19.2))
  sketch.text_leading(22.0)
  sketch.text_leading(nan)
  sketch.text_leading(infinity)
  assert_true(close(sketch.get_text_leading(), 22.0))
  sketch.text_font("serif", size=infinity)
  sketch.text_font("serif", size=nan)
  assert_true(close(sketch.get_text_size(), 16.0))
  sketch.text_letter_spacing(2.0)
  assert_true(close(sketch.get_text_letter_spacing(), 2.0))
  sketch.text_letter_spacing(nan)
  assert_true(close(sketch.get_text_letter_spacing(), 0.0))
  sketch.text_size(max)
  assert_true(sketch.get_text_size().is_finite())
  assert_true(sketch.get_text_leading().is_finite())
  assert_true(sketch.text_height().is_finite())

  sketch.stroke_weight(3.0)
  sketch.stroke_weight(nan)
  sketch.stroke_weight(infinity)
  sketch.line(0.0, 0.0, 10.0, 10.0)
  let line_event = recorder.snapshot()[recorder.snapshot().length() - 1]
  assert_true(line_event.contains("stroke rgb(0,0,0) w=3"))
  assert_true(sketch_event_is_finite(line_event))

  sketch.resize_canvas(320.0, 180.0)
  sketch.resize_canvas(nan, infinity)
  sketch.resize_canvas(400.0, nan)
  assert_true(close(sketch.width, 400.0))
  assert_true(close(sketch.height, 180.0))

  let invalid_recorder = @p5.Recorder::new()
  let invalid_canvas = @p5.Sketch::new(
    invalid_recorder as &@p5.Surface,
    nan,
    infinity,
  )
  assert_true(invalid_canvas.width.is_finite())
  assert_true(invalid_canvas.height.is_finite())
  invalid_canvas.background(@p5.Color::white())
  let background_events = invalid_recorder.snapshot()
  assert_true(
    background_events[background_events.length() - 1].contains(
      "fill_rect rgb(255,255,255) 0,0,0,0",
    ),
  )

  let mutated_recorder = @p5.Recorder::new()
  let mutated = @p5.Sketch::new(mutated_recorder as &@p5.Surface, 10.0, 10.0)
  mutated.resize_canvas(nan, infinity)
  mutated.background(@p5.Color::white())
  mutated.clear()
  let mutated_events = mutated_recorder.snapshot()
  assert_eq(mutated_events.length(), 4)
  assert_true(
    mutated_events[1].contains("fill_rect rgb(255,255,255) 0,0,10,10"),
  )
  assert_eq(mutated_events[3], "clear_rect 0,0,10,10")
}

///|
test "sketch geometry saturates non-finite and overflowing coordinates" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  sketch.point(nan, infinity)
  sketch.line(nan, infinity, -infinity, nan)
  sketch.rect(nan, infinity, -infinity, nan)
  sketch.rect(
    0.0,
    0.0,
    20.0,
    10.0,
    tl=infinity,
    tr=infinity,
    br=infinity,
    bl=infinity,
  )
  sketch.rect(0.0, 0.0, 20.0, 10.0, tl=4.0, tr=4.0, br=4.0, bl=4.0)
  sketch.rect_mode(@p5.ShapeMode::Radius)
  sketch.rect(max, max, max, max)
  sketch.rect_mode(@p5.ShapeMode::Corners)
  sketch.rect(-max, -max, max, max)
  sketch.ellipse_mode(@p5.ShapeMode::Center)
  sketch.ellipse(nan, infinity, -infinity, height=nan)
  sketch.ellipse_mode(@p5.ShapeMode::Radius)
  sketch.ellipse(max, max, max, height=max)
  sketch.arc(nan, infinity, max, max, nan, infinity)
  sketch.triangle(nan, infinity, -infinity, nan, infinity, -infinity)
  sketch.spline_tightness(0.25)
  sketch.spline_tightness(nan)
  sketch.spline_tightness(infinity)
  sketch.curve(0.0, 0.0, 10.0, 10.0, 20.0, 0.0, 30.0, 10.0)
  sketch.curve(max, max, -max, -max, max, -max, -max, max)
  sketch.begin_shape()
  sketch.curve_vertex(max, max)
  sketch.curve_vertex(-max, -max)
  sketch.curve_vertex(nan, infinity)
  sketch.spline_vertex(infinity, nan)
  sketch.vertex(-infinity, infinity)
  sketch.end_shape(close=true)
  let events = recorder.snapshot()
  assert_true(events.length() > 0)
  for event in events {
    assert_true(sketch_event_is_finite(event))
  }
  let mut rounded_events = 0
  let mut saw_radius_four = false
  for event in events {
    if event.has_prefix("rrect ") {
      rounded_events = rounded_events + 1
      if event.contains("r=4") {
        saw_radius_four = true
      }
    }
  }
  assert_true(saw_radius_four)
  assert_eq(rounded_events, 2)
}

///|
test "sketch image text and scoped clip sanitize geometry and transform" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 100.0)
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  let image = @p5.Image::from_rgba(2, 1, b"\x01\x02\x03\xFF\x04\x05\x06\x40")
  sketch.image(image, nan, infinity, width=infinity, height=nan, opacity=nan)
  let image_events = recorder.snapshot()
  let image_event = image_events[image_events.length() - 1]
  assert_true(image_event.contains("image 2x1 at 0,0 size=2x1 opacity=0"))
  assert_true(sketch_event_is_finite(image_event))

  sketch.text_size(max)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Bottom)
  sketch.text("Hi", -max, -max)
  let text_event = recorder.snapshot()[recorder.snapshot().length() - 1]
  assert_true(text_event.contains("text "))
  assert_true(sketch_event_is_finite(text_event))
  assert_true(sketch.text_width("Hi").is_finite())
  assert_true(sketch.text_height().is_finite())

  let scoped_recorder = @p5.Recorder::new()
  let scoped = @p5.Sketch::new(scoped_recorder as &@p5.Surface, 100.0, 100.0)
  scoped.translate(12.0, 34.0)
  let path = @p5.Path::new()
  path.rect_at(0.0, 0.0, 10.0, 10.0)
  scoped.clip(path, fn(_) { () })
  let scoped_events = scoped_recorder.snapshot()
  assert_eq(scoped_events.length(), 3)
  assert_eq(scoped_events[0], "transform 1 0 0 1 12 34")
  assert_eq(scoped_events[1], "clip M0,0 L10,0 L10,10 L0,10 Z")
  assert_eq(scoped_events[2], "clip_end")
  let begin_recorder = @p5.Recorder::new()
  let begin_sketch = @p5.Sketch::new(
    begin_recorder as &@p5.Surface,
    100.0,
    100.0,
  )
  begin_sketch.translate(12.0, 34.0)
  begin_sketch.clip_path_begin(path)
  let begin_events = begin_recorder.snapshot()
  assert_eq(scoped_events[0], begin_events[0])
  assert_eq(scoped_events[1], begin_events[1])
}

///|
test "pointer touch and wheel inputs sanitize non-finite geometry" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 200.0)
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  let mut wheel = 1.0
  sketch.on_mouse_wheel(fn(_, delta) { wheel = delta })
  sketch.set_mouse_position(nan, infinity)
  assert_true(sketch.mouse_x.is_finite())
  assert_true(sketch.mouse_y.is_finite())
  assert_true(sketch.pmouse_x.is_finite())
  assert_true(sketch.pmouse_y.is_finite())
  sketch.pointer_down(max, -max)
  assert_true(sketch.moved_x.is_finite())
  assert_true(sketch.moved_y.is_finite())
  sketch.pointer_move(-max, max)
  assert_true(sketch.moved_x.is_finite())
  assert_true(sketch.moved_y.is_finite())
  assert_eq(sketch.moved_x, -max)
  assert_eq(sketch.moved_y, max)
  sketch.pointer_up(nan, infinity)
  assert_true(sketch.mouse_x.is_finite())
  assert_true(sketch.mouse_y.is_finite())
  assert_true(sketch.moved_x.is_finite())
  assert_true(sketch.moved_y.is_finite())
  assert_eq(sketch.mouse_x, 0.0)
  assert_eq(sketch.mouse_y, 0.0)
  sketch.pointer_clicked(infinity, nan)
  assert_eq(sketch.mouse_x, 0.0)
  assert_eq(sketch.mouse_y, 0.0)
  sketch.pointer_double_clicked(-infinity, nan)
  assert_true(sketch.mouse_x.is_finite())
  assert_true(sketch.mouse_y.is_finite())
  sketch.pointer_wheel(infinity)
  assert_eq(wheel, 0.0)
  sketch.pointer_wheel(nan)
  assert_eq(wheel, 0.0)
  sketch.touch_started_at(1, nan, infinity, pressure=nan)
  assert_eq(sketch.touches.length(), 1)
  let touch = sketch.touches[0]
  assert_eq(touch.x, 0.0)
  assert_eq(touch.y, 0.0)
  assert_eq(touch.win_x, 0.0)
  assert_eq(touch.win_y, 0.0)
  assert_eq(touch.pressure, 1.0)
}

///|
test "reset restores defaults and clears lifecycle and input state" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 200.0, 100.0)
  let mut setups = 0
  sketch.setup(fn(_) { setups = setups + 1 })
  assert_true(sketch.frame(1000.0))
  assert_true(sketch.frame(1016.0))
  sketch.pointer_down(15.0, 25.0)
  sketch.pointer_move(40.0, 50.0)
  sketch.key_down("a", code="KeyA", key_code=65)
  sketch.touch_started_at(7, 10.0, 20.0)
  sketch.text_input("draft")
  sketch.composition_start()
  sketch.composition_update("preedit")
  sketch.focus_changed(false)
  sketch.no_loop()
  sketch.frame_rate(30.0)
  sketch.no_smooth()
  sketch.blend_mode(@p5.BlendMode::Screen)
  sketch.no_fill()
  sketch.no_stroke()
  sketch.text_size(28.0)
  sketch.text_letter_spacing(3.0)
  sketch.translate(12.0, 34.0)
  sketch.push()
  let epoch = sketch.canvas_epoch()
  ignore(recorder.take())
  sketch.reset_sketch()
  let reset_log = recorder.take().join("\n")
  assert_true(reset_log.contains("restore"))
  assert_true(reset_log.contains("blend blend"))
  assert_true(reset_log.contains("smooth true"))
  assert_eq(setups, 1)
  assert_true(sketch.is_looping())
  assert_true(close(sketch.get_frame_rate(), 60.0))
  assert_eq(sketch.frame_count, 0)
  assert_true(sketch.delta_time == 0.0)
  assert_true(sketch.millis() == 0.0)
  assert_eq(sketch.mouse_x, 0.0)
  assert_eq(sketch.mouse_y, 0.0)
  assert_eq(sketch.pmouse_x, 0.0)
  assert_eq(sketch.pmouse_y, 0.0)
  assert_eq(sketch.moved_x, 0.0)
  assert_eq(sketch.moved_y, 0.0)
  assert_false(sketch.mouse_is_pressed)
  assert_eq(sketch.mouse_button, 0)
  assert_true(sketch.key == "")
  assert_true(sketch.code == "")
  assert_eq(sketch.key_code, 0)
  assert_false(sketch.key_is_pressed)
  assert_false(sketch.key_is_down("a"))
  assert_true(sketch.focused)
  assert_true(sketch.touches.is_empty())
  assert_false(sketch.composing)
  assert_eq(sketch.composition_text, "")
  assert_eq(sketch.last_input_text, "")
  assert_true(sketch.get_matrix().is_identity())
  assert_true(sketch.get_fill() == Some(@p5.Color::rgb(255.0, 255.0, 255.0)))
  assert_true(sketch.get_stroke() == Some(@p5.Color::rgb(0.0, 0.0, 0.0)))
  assert_true(close(sketch.get_text_size(), 14.0))
  assert_true(close(sketch.get_text_leading(), 17.0))
  assert_true(close(sketch.get_text_letter_spacing(), 0.0))
  assert_eq(sketch.canvas_epoch(), epoch + 1)
  ignore(recorder.take())
  assert_true(sketch.frame(2000.0))
  assert_eq(setups, 2)
  assert_eq(sketch.frame_count, 1)
  sketch.line(0.0, 0.0, 10.0, 10.0)
  let draw_log = recorder.take().join("\n")
  assert_true(draw_log.contains("stroke rgb(0,0,0) w=1 M0,0 L10,10"))
}

///|
test "frame keeps elapsed and delta finite and never reports negative delta" {
  let max = 1.7976931348623157e308
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let mut draws = 0
  sketch.draw(fn(_) { draws = draws + 1 })
  assert_true(sketch.frame(-max))
  assert_true(sketch.millis() == 0.0)
  assert_true(sketch.frame(max))
  assert_eq(draws, 2)
  assert_true(sketch.millis().is_finite())
  assert_true(sketch.millis() > 0.0)
  assert_true(sketch.delta_time.is_finite())
  assert_true(sketch.delta_time > 0.0)

  let backward_recorder = @p5.Recorder::new()
  let backward = @p5.Sketch::new(
    backward_recorder as &@p5.Surface,
    100.0,
    100.0,
  )
  assert_true(backward.frame(1000.0))
  assert_true(backward.frame(1016.0))
  assert_true(close(backward.delta_time, 16.0))
  backward.request_redraw()
  assert_true(backward.frame(1000.0))
  assert_true(backward.delta_time == 0.0)
  assert_true(close(backward.millis(), 16.0))
  assert_true(backward.frame(1032.0))
  assert_true(close(backward.delta_time, 16.0))
  assert_true(close(backward.millis(), 32.0))
}

///|
test "canvas dimensions clamp negative finite axes and background uses zero" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, -10.0, -20.0)
  assert_eq(sketch.width, 0.0)
  assert_eq(sketch.height, 0.0)
  sketch.resize_canvas(320.0, 180.0)
  sketch.resize_canvas(-10.0, 120.0)
  assert_eq(sketch.width, 0.0)
  assert_eq(sketch.height, 120.0)
  sketch.resize_canvas(1.0 / 0.0, 40.0)
  assert_eq(sketch.width, 0.0)
  assert_eq(sketch.height, 40.0)
  sketch.resize_canvas(-5.0, 40.0)
  ignore(recorder.take())
  sketch.background(@p5.Color::white())
  let log = recorder.snapshot().join("\n")
  assert_true(log.contains("fill_rect rgb(255,255,255) 0,0,0,40"))
}
