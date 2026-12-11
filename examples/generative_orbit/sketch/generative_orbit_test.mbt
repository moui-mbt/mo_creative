///|
using @sketch {type GenerativeOrbit}

///|
test "seeded orbit state repeats and advances with time" {
  let left = GenerativeOrbit::new(seed=0x0B17)
  let right = GenerativeOrbit::new(seed=0x0B17)
  assert_eq(left.particle_count(), 84)
  assert_eq(left.snapshot(), right.snapshot())
  let before = left.snapshot()[0]
  left.update(1.0 / 60.0)
  right.update(1.0 / 60.0)
  let after = left.snapshot()[0]
  assert_eq(left.snapshot(), right.snapshot())
  assert_true(before.angle != after.angle)
  assert_true((left.time() - 1.0 / 60.0).abs() <= 1.0e-12)
  assert_eq(left.frame_count(), 1)
}

///|
test "different seeds produce different orbit motion" {
  let left = GenerativeOrbit::new(seed=11.0)
  let right = GenerativeOrbit::new(seed=12.0)
  assert_true(left.snapshot() != right.snapshot())
}

///|
test "renderer records a non-empty deterministic animation" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let orbit = GenerativeOrbit::new(seed=0x0B17)
  orbit.setup(sketch)
  let mut frames = 0
  for _ in 0..<6 {
    orbit.update(1.0 / 60.0)
    orbit.draw(sketch)
    frames = frames + 1
    assert_eq(sketch.frame_count, 0)
  }
  let events = recorder.snapshot()
  assert_true(events.length() > 500)
  let mut labels = 0
  for event in events {
    if event.contains("GENERATIVE ORBIT / SEED 0x0B17") {
      labels = labels + 1
    }
  }
  assert_true(labels > 0)
  assert_eq(frames, 6)
  assert_true(orbit.frame_count() > 0)
}

///|
test "the sketch lifecycle drives the same seeded renderer" {
  let left_recorder = @p5.Recorder::new()
  let right_recorder = @p5.Recorder::new()
  let left_sketch = @p5.Sketch::new(left_recorder as &@p5.Surface, 960.0, 540.0)
  let right_sketch = @p5.Sketch::new(
    right_recorder as &@p5.Surface,
    960.0,
    540.0,
  )
  let left = GenerativeOrbit::new(seed=0x0B17)
  let right = GenerativeOrbit::new(seed=0x0B17)
  left_sketch.setup(fn(s) { left.setup(s) })
  left_sketch.draw(fn(s) {
    left.update(s.delta_time / 1000.0)
    left.draw(s)
  })
  right_sketch.setup(fn(s) { right.setup(s) })
  right_sketch.draw(fn(s) {
    right.update(s.delta_time / 1000.0)
    right.draw(s)
  })
  for frame in 0..<4 {
    assert_eq(left_sketch.frame(frame.to_double() * 16.6667), true)
    assert_eq(right_sketch.frame(frame.to_double() * 16.6667), true)
  }
  assert_eq(left.frame_count(), 4)
  assert_eq(left_sketch.frame_count, 4)
  assert_eq(left_recorder.snapshot(), right_recorder.snapshot())
}
