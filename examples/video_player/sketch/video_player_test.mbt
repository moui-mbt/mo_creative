///|
using @sketch {type VideoPlayer}

///|
test "browser video frame reaches draw_image with real pixels" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let player = VideoPlayer::new()
  player.set_frame(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80", 1250.5)
  assert_eq(player.width(), 2)
  assert_eq(player.height(), 1)
  assert_eq(player.frame_count(), 1)
  assert_true(player.has_frame())
  assert_true(player.digest() != 0U)
  assert_true((player.media_time_ms() - 1250.5).abs() < 1.0e-9)
  player.draw(sketch)
  let events = recorder.snapshot()
  let image_event = events[events.length() - 1]
  assert_true(image_event.contains("image 2x1 at 0,0 size=960x540"))
  assert_true(image_event.contains("first=16,32,48,255"))
}

///|
test "invalid video frame keeps the previous frame and timestamp" {
  let player = VideoPlayer::new()
  player.set_frame(1, 1, b"\x01\x02\x03\x04", 400.0)
  let before = player.digest()
  let before_time = player.media_time_ms()
  try {
    player.set_frame(2, 2, b"\x00", 900.0)
    fail("expected ImageError::InvalidLength")
  } catch {
    @p5.ImageError::InvalidLength(expected, actual) => {
      assert_eq(expected, 16L)
      assert_eq(actual, 1)
    }
    _ => fail("unexpected error")
  }
  assert_eq(player.digest(), before)
  assert_eq(player.media_time_ms(), before_time)
  assert_eq(player.frame_count(), 1)
}

///|
test "media clock updates and normalizes non-finite input" {
  let player = VideoPlayer::new()
  player.set_media_time(2400.0)
  assert_true((player.media_time_ms() - 2400.0).abs() < 1.0e-9)
  player.set_media_time(-20.0)
  assert_eq(player.media_time_ms(), 0.0)
  player.set_media_time(2400.0)
  player.set_media_time(0.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
  player.set_media_time(2400.0)
  player.set_media_time(1.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
  player.set_media_time(2400.0)
  player.set_media_time(-1.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
}

///|
test "non-finite frame timestamps normalize to zero and keep frame updates" {
  let player = VideoPlayer::new()
  player.set_frame(1, 1, b"\x01\x02\x03\x04", 1.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
  assert_eq(player.frame_count(), 1)
  assert_true(player.has_frame())
  player.set_frame(1, 1, b"\x05\x06\x07\x08", 0.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
  assert_eq(player.frame_count(), 2)
  player.set_frame(1, 1, b"\x09\x0A\x0B\x0C", -1.0 / 0.0)
  assert_eq(player.media_time_ms(), 0.0)
  assert_eq(player.frame_count(), 3)
  player.set_frame(1, 1, b"\x0D\x0E\x0F\x10", 777.5)
  assert_true((player.media_time_ms() - 777.5).abs() < 1.0e-9)
  assert_eq(player.frame_count(), 4)
}
