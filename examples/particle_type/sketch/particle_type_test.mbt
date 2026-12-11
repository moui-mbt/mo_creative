///|
using @sketch {type ParticleType}

///|
test "particle targets are deterministic and fill the word mask" {
  let left = ParticleType::new(seed=0x7E97)
  let right = ParticleType::new(seed=0x7E97)
  assert_eq(left.particle_count(), right.particle_count())
  assert_true(left.particle_count() > 120)
  assert_eq(left.snapshot(), right.snapshot())
  for particle in left.snapshot() {
    assert_true(particle.home_x > 200.0 && particle.home_x < 760.0)
    assert_true(particle.home_y > 150.0 && particle.home_y < 390.0)
  }
  assert_true(ParticleType::new(seed=1.0).snapshot() != left.snapshot())
}

///|
test "pointer repulsion moves particles away and the spring restores them" {
  let particles = ParticleType::new(seed=0x7E97)
  let before = particles.snapshot()[0]
  particles.set_pointer(before.x + 14.0, before.y + 7.0, true)
  for _ in 0..<12 {
    particles.update(1.0 / 60.0)
  }
  let pushed = particles.snapshot()[0]
  let (offset_x, _) = particles.pointer_offset()
  assert_true(offset_x > 0.2)
  assert_true(@p5.dist(pushed.x, pushed.y, before.x, before.y) > 0.2)
  particles.set_pointer(480.0, 270.0, false)
  for _ in 0..<180 {
    particles.update(1.0 / 60.0)
  }
  let (settled_x, settled_y) = particles.pointer_offset()
  assert_true(settled_x < offset_x)
  assert_true(settled_y < 4.0)
}

///|
test "renderer records particle lettering and pointer ring" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let particles = ParticleType::new(seed=0x7E97)
  particles.setup(sketch)
  particles.set_pointer(480.0, 270.0, true)
  for _ in 0..<3 {
    particles.update(1.0 / 60.0)
    particles.draw(sketch)
  }
  let events = recorder.snapshot()
  assert_true(events.length() > 500)
  let mut labels = 0
  for event in events {
    if event.contains("PARTICLE TYPE / POINTER STUDY") {
      labels = labels + 1
    }
  }
  assert_true(labels > 0)
  let mut circles = 0
  for event in events {
    if event.has_prefix("rrect ") {
      circles = circles + 1
    }
  }
  assert_true(circles >= particles.particle_count() * 2)
}

///|
test "sketch input drives a repeatable particle animation" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let particles = ParticleType::new(seed=0x7E97)
  sketch.setup(fn(s) { particles.setup(s) })
  sketch.draw(fn(s) {
    particles.update(s.delta_time / 1000.0)
    particles.draw(s)
  })
  sketch.set_mouse_position(480.0, 270.0)
  sketch.pointer_move(520.0, 300.0)
  particles.set_pointer(520.0, 300.0, true)
  assert_eq(sketch.frame(0.0), true)
  assert_eq(sketch.frame(16.6667), true)
  assert_eq(sketch.frame(33.3334), true)
  assert_eq(sketch.frame_count, 3)
  assert_eq(particles.frame_count(), 3)
  assert_true(sketch.mouse_x == 520.0)
  assert_true(sketch.moved_x == 40.0)
  assert_true(sketch.mouse_is_pressed == false)
}
