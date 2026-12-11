///|
using @sketch {type FilterKind, type ImagePlayground}

///|
test "host-decoded image reaches draw_image with filtered real pixels" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let player = ImagePlayground::new()
  player.set_image(2, 1, b"\xFF\x00\x00\x0A\x00\xFF\x00\x14")
  assert_eq(player.width(), 2)
  assert_eq(player.height(), 1)
  assert_eq(player.frame_count(), 1)
  assert_true(player.has_image())
  assert_true(player.digest() != 0U)
  assert_eq(player.filter(), FilterKind::Grayscale)
  player.draw(sketch)
  let events = recorder.snapshot()
  let image_event = events[events.length() - 1]
  assert_true(image_event.contains("image 2x1 at 0,0 size=960x540"))
  assert_true(image_event.contains("first=76,76,76,10"))
  assert_true(!image_event.contains("first=0,0,0,0"))
}

///|
test "filter strength mixes grayscale and invert and threshold uses level" {
  let player = ImagePlayground::new()
  player.set_image(1, 1, b"\x64\x32\x00\x80")
  assert_eq(player.rgba(), b"\x3B\x3B\x3B\x80")
  player.set_selection(FilterKind::Invert, 0.5)
  assert_eq(player.rgba(), b"\x80\x80\x80\x80")
  player.set_selection(FilterKind::Invert, 0.0)
  assert_eq(player.rgba(), b"\x64\x32\x00\x80")
  player.set_selection(FilterKind::Threshold, 0.5)
  assert_eq(player.rgba(), b"\x00\x00\x00\x80")
  player.set_selection(FilterKind::Grayscale, 1.0)
  assert_eq(player.rgba(), b"\x3B\x3B\x3B\x80")
  player.set_selection(FilterKind::Original, 1.0)
  assert_eq(player.rgba(), b"\x64\x32\x00\x80")
}

///|
test "blur strength maps to a bounded radius and keeps edge behavior" {
  let source = FixedArray::make(36, b'\x00')
  for value in 0..<9 {
    source[value * 4] = value.to_byte()
    source[value * 4 + 3] = value.to_byte()
  }
  let player = ImagePlayground::new()
  player.set_image(3, 3, source.unsafe_reinterpret_as_bytes())
  player.set_selection(FilterKind::Blur, 0.125)
  let blurred = player.rgba()
  let expected = [1, 2, 3, 3, 4, 5, 5, 6, 7]
  for pixel in 0..<9 {
    assert_eq(blurred[pixel * 4].to_int(), expected[pixel])
    assert_eq(blurred[pixel * 4 + 3].to_int(), expected[pixel])
  }
  player.set_selection(FilterKind::Blur, 0.0)
  assert_eq(player.rgba()[0], b'\x00')
  assert_eq(player.rgba()[8 * 4].to_int(), 8)
}

///|
test "playground reset restores grayscale at full strength" {
  let player = ImagePlayground::new()
  player.set_image(1, 1, b"\x64\x32\x00\x80")
  player.set_selection(FilterKind::Invert, 0.2)
  player.reset()
  assert_eq(player.filter(), FilterKind::Grayscale)
  assert_eq(player.strength(), 1.0)
  assert_eq(player.rgba(), b"\x3B\x3B\x3B\x80")
  player.set_selection(FilterKind::Threshold, 0.1)
  assert_eq(player.filter(), FilterKind::Threshold)
}

///|
test "invalid host frame keeps the previous filtered image" {
  let player = ImagePlayground::new()
  player.set_image(1, 1, b"\x01\x02\x03\x04")
  let before = player.digest()
  let before_rgba = player.rgba()
  try {
    player.set_image(2, 2, b"\x00")
    fail("expected ImageError::InvalidLength")
  } catch {
    @p5.ImageError::InvalidLength(expected, actual) => {
      assert_eq(expected, 16L)
      assert_eq(actual, 1)
    }
    _ => fail("unexpected error")
  }
  assert_eq(player.digest(), before)
  assert_eq(player.rgba(), before_rgba)
  assert_eq(player.frame_count(), 1)
}

///|
test "invalid strength is rejected without changing the selection" {
  let player = ImagePlayground::new()
  player.set_image(1, 1, b"\x10\x20\x30\x40")
  player.set_selection(FilterKind::Invert, 0.25)
  let before = player.rgba()
  let invalid = [-0.1, 1.1, 0.0 / 0.0]
  for strength in invalid {
    try {
      player.set_selection(FilterKind::Blur, strength)
      fail("expected ImageError::InvalidFilter")
    } catch {
      @p5.ImageError::InvalidFilter(message) =>
        assert_true(message.contains("strength"))
      _ => fail("unexpected error")
    }
  }
  assert_eq(player.filter(), FilterKind::Invert)
  assert_eq(player.rgba(), before)
  player.set_strength(0.5)
}

///|
test "filter kind codes and empty image behavior" {
  assert_eq(FilterKind::from_code(0), FilterKind::Original)
  assert_eq(FilterKind::from_code(1), FilterKind::Grayscale)
  assert_eq(FilterKind::from_code(2), FilterKind::Invert)
  assert_eq(FilterKind::from_code(3), FilterKind::Threshold)
  assert_eq(FilterKind::from_code(4), FilterKind::Blur)
  assert_eq(FilterKind::from_code(99), FilterKind::Original)
  assert_eq(FilterKind::Blur.code(), 4)
  let player = ImagePlayground::new()
  player.set_selection(FilterKind::Threshold, 0.4)
  assert_true(!player.has_image())
  assert_eq(player.rgba(), b"")
  assert_eq(player.digest(), 0U)
}
