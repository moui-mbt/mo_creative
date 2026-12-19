///|
test "frame clock establishes an origin and advances fixed steps" {
  let clock = @sketch.FrameClock::new(
    steps_per_second=50.0,
    max_frame_ms=100.0,
    max_steps=4,
  )
  assert_false(clock.started())
  assert_eq(clock.advance(1000.0), 0)
  assert_true(clock.started())
  assert_eq(clock.frames(), 1)
  assert_eq(clock.advance(1060.0), 3)
  assert_true(clock.step_seconds() > 0.0199)
  assert_true(clock.step_seconds() < 0.0201)
  assert_eq(clock.advance(2060.0), 4)
  assert_eq(clock.frames(), 3)
}

///|
test "frame clock ignores non-finite host timestamps" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let clock = @sketch.FrameClock::new(
    steps_per_second=50.0,
    max_frame_ms=100.0,
    max_steps=4,
  )
  assert_eq(clock.advance(nan), 0)
  assert_eq(clock.advance(infinity), 0)
  assert_false(clock.started())
  assert_eq(clock.frames(), 0)
  assert_eq(clock.advance(1000.0), 0)
  assert_true(clock.started())
  assert_eq(clock.frames(), 1)
  assert_eq(clock.advance(nan), 0)
  assert_eq(clock.frames(), 1)
  assert_eq(clock.advance(1060.0), 3)
  assert_eq(clock.frames(), 2)
}

///|
test "frame clock bounds extreme finite timestamp gaps" {
  let clock = @sketch.FrameClock::new(
    steps_per_second=50.0,
    max_frame_ms=100.0,
    max_steps=4,
  )
  assert_eq(clock.advance(0.0), 0)
  assert_eq(clock.advance(1.0e12), 4)
  assert_eq(clock.advance(1.0e12 + 1000.0), 4)
  assert_eq(clock.advance(1.0e12 + 1020.0), 2)
  assert_eq(clock.frames(), 4)
}
