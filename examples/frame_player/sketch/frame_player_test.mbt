///|
using @sketch {type FramePlayer}

///|
test "host frame reaches draw_image with real pixels" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let player = FramePlayer::new()
  player.set_frame(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80")
  assert_eq(player.width(), 2)
  assert_eq(player.height(), 1)
  assert_eq(player.frame_count(), 1)
  assert_true(player.has_frame())
  assert_true(player.digest() != 0U)
  player.draw(sketch)
  let events = recorder.snapshot()
  let image_event = events[events.length() - 1]
  assert_true(image_event.contains("image 2x1 at 0,0 size=960x540"))
  assert_true(image_event.contains("first=16,32,48,255"))
  assert_true(!image_event.contains("first=0,0,0,0"))
}

///|
test "host frame length validation keeps the previous frame" {
  let player = FramePlayer::new()
  player.set_frame(1, 1, b"\x01\x02\x03\x04")
  let before = player.digest()
  try {
    player.set_frame(2, 2, b"\x00")
    fail("expected ImageError::InvalidLength")
  } catch {
    @p5.ImageError::InvalidLength(expected, actual) => {
      assert_eq(expected, 16L)
      assert_eq(actual, 1)
    }
    _ => fail("unexpected error")
  }
  assert_eq(player.digest(), before)
  assert_eq(player.frame_count(), 1)
}

///|
test "playback state advances only while playing and respects speed" {
  let player = FramePlayer::new()
  assert_true(player.is_playing())
  player.set_speed(2.0)
  player.advance(16.0)
  assert_true((player.time_ms() - 32.0).abs() < 1.0e-9)
  player.set_playing(false)
  player.advance(100.0)
  assert_true((player.time_ms() - 32.0).abs() < 1.0e-9)
  assert_true(player.toggle_playing())
  player.advance(10.0)
  assert_true((player.time_ms() - 52.0).abs() < 1.0e-9)
  player.set_speed(99.0)
  assert_true((player.speed() - 4.0).abs() < 1.0e-9)
  player.set_speed(0.0)
  assert_true((player.speed() - 0.1).abs() < 1.0e-9)
  player.set_pattern(3)
  assert_eq(player.pattern(), 3)
}

///|
test "non-finite playback deltas and speeds are ignored" {
  let player = FramePlayer::new()
  player.set_speed(2.0)
  player.advance(16.0)
  let before = player.time_ms()
  assert_true((before - 32.0).abs() < 1.0e-9)
  player.advance(1.0 / 0.0)
  player.advance(-1.0 / 0.0)
  player.advance(0.0 / 0.0)
  assert_true((player.time_ms() - before).abs() < 1.0e-9)
  player.set_speed(1.0 / 0.0)
  assert_true((player.speed() - 2.0).abs() < 1.0e-9)
  player.set_speed(-1.0 / 0.0)
  assert_true((player.speed() - 2.0).abs() < 1.0e-9)
  player.set_speed(0.0 / 0.0)
  assert_true((player.speed() - 2.0).abs() < 1.0e-9)
  player.advance(10.0)
  assert_true((player.time_ms() - 52.0).abs() < 1.0e-9)
}
