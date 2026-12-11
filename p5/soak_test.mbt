///|
/// Repeated image construction, deep copies, exports, and pixel writes should
/// leave every image independent and keep the 64 MiB guard intact.
test "image churn soak preserves pixels and copies" {
  let width = 64
  let height = 64
  let pixel_count = width * height
  for cycle in 0..<2_000 {
    let rgba = Bytes::makei(pixel_count * 4, index => {
      ((index * 37 + cycle * 13) & 0xFF).to_byte()
    })
    let image = try! @p5.Image::from_rgba(width, height, rgba)
    let copy = image.copy()
    let exported = image.to_rgba()
    assert_eq(exported.length(), pixel_count * 4)
    let copy_pixel = try! copy.get_pixel(width - 1, height - 1)
    let value = cycle % 256
    try! image.set_pixel(
      width - 1,
      height - 1,
      @p5.Rgba::new(value, 255 - value, value / 2, a=255),
    )
    assert_eq(
      try! image.get_pixel(width - 1, height - 1),
      @p5.Rgba::new(value, 255 - value, value / 2, a=255),
    )
    assert_eq(try! copy.get_pixel(width - 1, height - 1), copy_pixel)
    assert_eq(copy.width(), width)
    assert_eq(copy.height(), height)
  }
}

///|
/// Exercise both sides of the 64 MiB RGBA allocation boundary without
/// repeatedly copying full-size buffers in CI.
test "image soak enforces the 64 MiB boundary" {
  let image = @p5.Image::new(4096, 4096)
  assert_eq(image.width(), 4096)
  assert_eq(image.height(), 4096)
  try! image.set_pixel(4095, 4095, @p5.Rgba::new(12, 34, 56, a=78))
  assert_eq(try! image.get_pixel(4095, 4095), @p5.Rgba::new(12, 34, 56, a=78))
  try {
    ignore(@p5.Image::from_rgba(4097, 4096, b""))
    fail("expected ImageError::InvalidSize above the 64 MiB limit")
  } catch {
    @p5.ImageError::InvalidSize(width, height) => {
      assert_eq(width, 4097)
      assert_eq(height, 4096)
    }
    _ => fail("unexpected error for an oversized image")
  }
  try {
    ignore(@p5.Image::from_rgba(4096, 4096, b""))
    fail("expected ImageError::InvalidLength at the 64 MiB limit")
  } catch {
    @p5.ImageError::InvalidLength(expected, actual) => {
      assert_eq(expected, 67_108_864L)
      assert_eq(actual, 0)
    }
    _ => fail("unexpected error for a boundary image length")
  }
}

///|
/// Record and reset enough commands to catch an unbounded log or a stale
/// snapshot after `take`.
test "recorder soak resets one hundred thousand commands" {
  let recorder = @p5.Recorder::new()
  let surface = recorder as &@p5.Surface
  let commands_per_cycle = 15_000
  for cycle in 0..<10 {
    for index in 0..<5_000 {
      surface.fill_rect(
        index.to_double(),
        cycle.to_double(),
        2.0,
        3.0,
        @p5.Color::rgb(10.0, 20.0, 30.0, a=128.0),
      )
      surface.save()
      surface.restore()
    }
    let batch = recorder.take()
    assert_eq(batch.length(), commands_per_cycle)
    assert_true(batch[0].has_prefix("fill_rect"))
    assert_true(batch[1] == "save")
    assert_true(batch[2] == "restore")
    assert_eq(recorder.snapshot().length(), 0)
  }
  surface.fill_rect(0.0, 0.0, 1.0, 1.0, @p5.Color::white())
  assert_eq(recorder.snapshot().length(), 1)
  assert_true(recorder.take()[0].has_prefix("fill_rect"))
  assert_eq(recorder.snapshot().length(), 0)
}
