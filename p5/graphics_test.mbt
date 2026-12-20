///|
test "create_image exposes p5 pixel accessors and resize" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 10.0, 10.0)
  let image = sketch.create_image(2, 2)
  assert_eq(image.width(), 2)
  assert_eq(image.height(), 2)
  assert_eq(image.get(1, 1), @p5.Rgba::new(0, 0, 0, a=0))
  image.set(1, 1, @p5.Rgba::new(255, 0, 0, a=255))
  assert_eq(image.get(1, 1), @p5.Rgba::new(255, 0, 0, a=255))
  assert_eq(
    image.to_rgba(),
    b"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xFF\x00\x00\xFF",
  )
  // Tolerant p5 access: out-of-bounds writes are ignored and reads are
  // transparent.
  image.set(-1, 0, @p5.Rgba::new(255, 255, 255, a=255))
  image.set(2, 0, @p5.Rgba::new(255, 255, 255, a=255))
  assert_eq(image.get(-1, 0), @p5.Rgba::new(0, 0, 0, a=0))
  assert_eq(image.get(2, 0), @p5.Rgba::new(0, 0, 0, a=0))
  image.load_pixels()
  image.update_pixels()
  assert_eq(image.get(1, 1), @p5.Rgba::new(255, 0, 0, a=255))
  image.resize(2, 1)
  assert_eq(image.width(), 2)
  assert_eq(image.height(), 1)
  assert_eq(image.to_rgba(), b"\x00\x00\x00\x00\x00\x00\x00\x00")
  let empty = sketch.create_image(-4, -2)
  assert_eq(empty.width(), 0)
  assert_eq(empty.height(), 0)
  assert_eq(empty.to_rgba().length(), 0)
}

///|
test "image tinted multiplies RGB and alpha on a copy" {
  let white = @p5.Image::from_rgba(1, 1, b"\xFF\xFF\xFF\xFF")
  let tinted = white.tinted(@p5.Rgba::new(255, 0, 0, a=128))
  assert_eq(tinted.get(0, 0), @p5.Rgba::new(255, 0, 0, a=128))
  assert_eq(white.get(0, 0), @p5.Rgba::new(255, 255, 255, a=255))
  let half = @p5.Image::from_rgba(1, 1, b"\x80\x40\x20\xFF")
  assert_eq(
    half.tinted(@p5.Rgba::new(128, 64, 32, a=255)).get(0, 0),
    @p5.Rgba::new(64, 16, 4, a=255),
  )
}

///|
test "tint state is recorded on image draws and no_tint clears it" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  sketch.setup(fn(p) {
    let image = p.create_image(1, 1)
    p.tint(@p5.Color::rgb(255.0, 0.0, 0.0))
    p.image(image, 0.0, 0.0)
    p.no_tint()
    p.image(image, 1.0, 1.0)
  })
  ignore(sketch.frame(0.0))
  let log = recorder.take().join("\n")
  assert_true(log.contains("tint=rgb(255,0,0)"))
  assert_true(log.contains("image 1x1 at 1,1 size=1x1 opacity=1 tint=none"))
  assert_eq(sketch.get_tint(), None)
}

///|
test "explicit image tint overrides the sticky sketch tint" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let image = sketch.create_image(1, 1)
  sketch.tint(@p5.Color::rgb(0.0, 255.0, 0.0))
  sketch.image(image, 0.0, 0.0, tint=Some(@p5.Color::rgb(255.0, 0.0, 0.0)))
  let log = recorder.take().join("\n")
  assert_true(log.contains("tint=rgb(255,0,0)"))
  assert_true(!log.contains("tint=rgb(0,255,0)"))
}

///|
test "create_graphics records vector ops for image replay" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(10, 10)
  assert_eq(graphics.width, 10.0)
  assert_eq(graphics.height, 10.0)
  graphics.no_stroke()
  graphics.fill(@p5.Color::rgb(255.0, 0.0, 0.0))
  graphics.rect(0.0, 0.0, 10.0, 10.0)
  sketch.image(graphics, 20.0, 30.0, width=20.0, height=20.0)
  let log = recorder.take().join("\n")
  assert_true(log.contains("transform 2 0 0 2 20 30"))
  assert_true(log.contains("fill rgb(255,0,0) M0,0 L10,0 L10,10 L0,10 Z"))
}

///|
test "create_graphics replays rounded primitives and text" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(100, 100)
  graphics.no_stroke()
  graphics.fill("red")
  graphics.circle(30.0, 40.0, 20.0)
  graphics.no_fill()
  graphics.stroke("blue")
  graphics.stroke_weight(2.0)
  graphics.rect(50.0, 50.0, 30.0, 20.0, tl=6.0, tr=6.0, br=6.0, bl=6.0)
  graphics.fill("white")
  graphics.text_size(12.0)
  graphics.text("hi", 4.0, 8.0)
  sketch.image(graphics, 0.0, 0.0)
  let log = recorder.take().join("\n")
  assert_true(log.contains("rrect rgb(255,0,0) 20,30,20,20 r=10"))
  assert_true(log.contains("srrect rgb(0,0,255) w=2 50,50,30,20 r=6"))
  assert_true(log.contains("text rgb(255,255,255) hi at 4,8 size=12"))
}

///|
test "graphics replay applies parent transform and nested image tint" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(2, 2)
  let image = @p5.Image::from_rgba(1, 1, b"\xFF\xFF\xFF\xFF")
  graphics.image(image, 1.0, 1.0, opacity=0.5)
  sketch.translate(5.0, 6.0)
  sketch.scale(2.0, y=2.0)
  sketch.tint(@p5.Color::rgb(255.0, 0.0, 0.0))
  sketch.image(graphics, 10.0, 20.0)
  let log = recorder.take().join("\n")
  assert_true(log.contains("transform 2 0 0 2 25 46"))
  assert_true(log.contains("opacity=0.5 tint=rgb(255,0,0)"))
}

///|
test "graphics image opacity scales recorded vector colors" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(10, 10)
  graphics.no_stroke()
  graphics.fill(@p5.Color::rgb(255.0, 0.0, 0.0))
  graphics.rect(0.0, 0.0, 10.0, 10.0)
  sketch.image(graphics, 0.0, 0.0, opacity=0.5)
  let log = recorder.take().join("\n")
  assert_true(log.contains("fill rgba(255,0,0,0.5)"))
}

///|
test "opaque graphics background clears earlier recorded ops" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 10.0, 10.0)
  let graphics = sketch.create_graphics(10, 10)
  graphics.no_stroke()
  graphics.fill(@p5.Color::rgb(255.0, 0.0, 0.0))
  graphics.rect(0.0, 0.0, 10.0, 10.0)
  graphics.background(@p5.Color::rgb(0.0, 0.0, 0.0))
  sketch.image(graphics, 0.0, 0.0)
  let log = recorder.take().join("\n")
  assert_true(!log.contains("fill rgb(255,0,0)"))
  assert_true(log.contains("fill_rect rgb(0,0,0) 0,0,10,10"))
}

///|
test "graphics clip replay closes every opened clip" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let graphics = sketch.create_graphics(10, 10)
  let path = @p5.Path::new()
  path.rect_at(0.0, 0.0, 5.0, 5.0)
  graphics.clip_path_begin(path)
  graphics.no_stroke()
  graphics.fill(@p5.Color::black())
  graphics.rect(0.0, 0.0, 5.0, 5.0)
  graphics.clip_path_end()
  sketch.image(graphics, 0.0, 0.0)
  let log = recorder.take().join("\n")
  assert_true(log.contains("clip M0,0 L5,0 L5,5 L0,5 Z"))
  assert_true(log.contains("clip_end"))
  assert_true(log.contains("fill rgb(0,0,0) M0,0 L5,0 L5,5 L0,5 Z"))
}

///|
test "graphics image snapshots survive source mutation and resize" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 64.0, 64.0)
  let graphics = sketch.create_graphics(2, 1)
  let source = @p5.Image::new(2, 1)
  source.set(0, 0, @p5.Rgba::new(255, 0, 0, a=255))
  source.set(1, 0, @p5.Rgba::new(0, 0, 255, a=255))
  let expected = source.copy()
  let original_digest = expected.content_digest().to_uint()
  graphics.image(source, 0.0, 0.0)
  graphics.image(source, 1.0, 0.0)
  let twin = source
  twin.set(0, 0, @p5.Rgba::new(0, 255, 0, a=255))
  try! source.set_pixel(1, 0, @p5.Rgba::new(255, 255, 0, a=255))
  source.filter_in_place(@p5.Filter::Invert)
  source.resize(1, 1)
  let changed_digest = source.content_digest().to_uint()
  graphics.image(source, 2.0, 0.0)
  sketch.image(graphics, 0.0, 0.0)
  let log = recorder.take().join("\n")
  assert_true(
    log.contains(
      "image 2x1 at 0,0 size=2x1 opacity=1 tint=none pixels=\{original_digest} first=255,0,0,255",
    ),
  )
  assert_true(
    log.contains(
      "image 2x1 at 1,0 size=2x1 opacity=1 tint=none pixels=\{original_digest} first=255,0,0,255",
    ),
  )
  assert_true(
    log.contains(
      "image 1x1 at 2,0 size=1x1 opacity=1 tint=none pixels=\{changed_digest} first=0,0,0,0",
    ),
  )
}

///|
test "graphics image snapshots survive nested replay" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 64.0, 64.0)
  let inner = sketch.create_graphics(1, 1)
  let outer = sketch.create_graphics(1, 1)
  let source = @p5.Image::new(1, 1)
  source.set(0, 0, @p5.Rgba::new(255, 64, 0, a=255))
  let expected = source.copy()
  let original_digest = expected.content_digest().to_uint()
  inner.image(source, 0.0, 0.0)
  outer.image(inner, 0.0, 0.0)
  source.set(0, 0, @p5.Rgba::new(0, 0, 255, a=255))
  sketch.image(outer, 0.0, 0.0)
  let log = recorder.take().join("\n")
  assert_true(
    log.contains(
      "image 1x1 at 0,0 size=1x1 opacity=1 tint=none pixels=\{original_digest} first=255,64,0,255",
    ),
  )
  assert_eq(source.get(0, 0), @p5.Rgba::new(0, 0, 255, a=255))
}

///|
test "graphics image snapshots survive every in-place filter" {
  let pixels = b"\xFF\x20\x10\x80\x10\xFF\x20\xFF\x20\x10\xFF\xC0\x80\x40\x20\x40"
  let filters : Array[@p5.Filter] = [
    @p5.Filter::Threshold(0.5),
    @p5.Filter::Gray,
    @p5.Filter::Opaque,
    @p5.Filter::Invert,
    @p5.Filter::Posterize(4),
    @p5.Filter::Blur(1.0),
    @p5.Filter::Erode,
    @p5.Filter::Dilate,
  ]
  for filter in filters {
    let recorder = @p5.Recorder::new()
    let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 64.0, 64.0)
    let graphics = sketch.create_graphics(2, 2)
    let source = @p5.Image::new(2, 2)
    for index in 0..<4 {
      source.set(
        index % 2,
        index / 2,
        @p5.Rgba::new(
          pixels[index * 4].to_int(),
          pixels[index * 4 + 1].to_int(),
          pixels[index * 4 + 2].to_int(),
          a=pixels[index * 4 + 3].to_int(),
        ),
      )
    }
    let expected = source.copy()
    let original_digest = expected.content_digest().to_uint()
    graphics.image(source, 0.0, 0.0)
    try! source.filter_in_place(filter)
    sketch.image(graphics, 0.0, 0.0)
    let log = recorder.take().join("\n")
    assert_true(
      log.contains(
        "image 2x2 at 0,0 size=2x2 opacity=1 tint=none pixels=\{original_digest} first=255,32,16,128",
      ),
    )
  }
}

///|
test "zero-size and non-finite graphics inputs draw nothing" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 100.0, 100.0)
  let zero = sketch.create_graphics(-4, -2)
  assert_eq(zero.width, 0.0)
  assert_eq(zero.height, 0.0)
  zero.no_stroke()
  zero.fill(@p5.Color::rgb(255.0, 0.0, 0.0))
  zero.rect(0.0, 0.0, 10.0, 10.0)
  ignore(recorder.take())
  sketch.image(zero, 0.0, 0.0)
  assert_true(recorder.take().is_empty())
  sketch.image(zero, 0.0, 0.0, width=50.0, height=50.0)
  assert_true(recorder.take().is_empty())

  let graphics = sketch.create_graphics(10, 10)
  graphics.no_stroke()
  graphics.fill(@p5.Color::rgb(0.0, 255.0, 0.0))
  graphics.rect(0.0, 0.0, 10.0, 10.0)
  sketch.image(graphics, 0.0, 0.0, width=0.0, height=10.0)
  assert_true(recorder.take().is_empty())
  graphics.draw_as_image(sketch, 0.0, 0.0, 0.0, 10.0, 1.0, None)
  assert_true(recorder.take().is_empty())
  graphics.draw_as_image(sketch, 0.0, 0.0, 20.0, 20.0, 0.5, None)
  assert_true(recorder.take().length() > 0)

  let infinity = 1.0e309
  let nan = infinity - infinity
  graphics.draw_as_image(
    sketch,
    nan,
    infinity,
    infinity,
    nan,
    nan,
    Some(@p5.Color::rgb(0.0, 0.0, 0.0)),
  )
  assert_true(recorder.take().is_empty())
  graphics.draw_as_image(sketch, nan, infinity, 20.0, 20.0, 1.0, None)
  let finite_events = recorder.take()
  assert_true(finite_events.length() > 0)
  for event in finite_events {
    assert_true(!(event.contains("NaN") || event.contains("Inf")))
  }
}
