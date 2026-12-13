///|
using @mo_creative {
  type Aabb,
  type Camera,
  type Circle,
  type FixedStep,
  type ParticleSystem,
  type Rng,
  type Vec2,
  clamp,
  ease_out_cubic,
  key_event,
  lerp,
  normalize_key,
  parallax_offset,
  pointer_event,
  smoothstep,
}

///|
test "aabb overlap rejects touching edges" {
  let left = Aabb::new(0.0, 0.0, 10.0, 10.0)
  let touching = Aabb::new(10.0, 0.0, 10.0, 10.0)
  let overlap = Aabb::new(9.5, 4.0, 2.0, 2.0)
  assert_false(left.overlaps(touching))
  assert_true(left.overlaps(overlap))
  assert_true(overlap.overlaps(left))
}

///|
test "circle collisions handle corners and distance" {
  let box = Aabb::new(10.0, 10.0, 20.0, 20.0)
  let corner = Circle::new(8.0, 8.0, 4.0)
  let far = Circle::new(0.0, 0.0, 2.0)
  assert_true(corner.overlaps_aabb(box))
  assert_false(far.overlaps_aabb(box))
  assert_true(Circle::new(0.0, 0.0, 5.0).overlaps(Circle::new(8.0, 0.0, 4.0)))
  assert_false(Circle::new(0.0, 0.0, 5.0).overlaps(Circle::new(10.0, 0.0, 4.0)))
}

///|
test "math helpers clamp, interpolate, and wrap" {
  assert_eq(clamp(5.0, 0.0, 3.0), 3.0)
  assert_eq(lerp(0.0, 10.0, 0.5), 5.0)
  assert_eq(ease_out_cubic(0.5), 0.875)
  assert_eq(smoothstep(0.0, 1.0, 0.5), 0.5)
  assert_eq(parallax_offset(10.0, 2.0, 6.0), 2.0)
  assert_eq(parallax_offset(-10.0, 1.0, 6.0), 2.0)
  assert_eq(parallax_offset(10.0, 1.0, 0.0), 0.0)
}

///|
test "vec2 supports vector arithmetic and distances" {
  let a = Vec2::new(3.0, 4.0)
  let b = Vec2::new(1.0, -1.0)
  assert_eq(Vec2::zero(), Vec2::new(0.0, 0.0))
  assert_eq(a.add(b), Vec2::new(4.0, 3.0))
  assert_eq(b.scale(2.0), Vec2::new(2.0, -2.0))
  assert_eq(a.length(), 5.0)
  assert_eq(Vec2::new(0.0, 0.0).distance(a), 5.0)
}

///|
test "camera shake decays back to zero" {
  let camera = Camera::new()
  assert_eq(camera.offset(), Vec2::zero())
  camera.shake(12.0, 0.4)
  assert_true(camera.offset().length() > 0.0)
  camera.update(0.2)
  let mid = camera.offset().length()
  assert_true(mid > 0.0)
  assert_true(mid < 12.0)
  for _ in 0..<8 {
    camera.update(0.05)
  }
  assert_eq(camera.offset(), Vec2::zero())
  assert_eq(camera.time(), 0.6)
}

///|
test "fixed step clamps host stalls" {
  let step = FixedStep::new(
    steps_per_second=50.0,
    max_frame_ms=100.0,
    max_steps=4,
  )
  assert_eq(step.push(60.0), 3)
  assert_true(step.accumulator_ms() < 20.0)
  assert_eq(step.push(1000.0), 4)
  assert_true(step.accumulator_ms() >= 0.0)
  assert_eq(step.push(-5.0), 1)
  assert_eq(step.push(-5.0), 0)
}

///|
test "rng is deterministic by seed" {
  let a = Rng::new(0xB11B)
  let b = Rng::new(0xB11B)
  let c = Rng::new(7)
  let mut same = true
  for _ in 0..<16 {
    let left = a.unit()
    let right = b.unit()
    if (left - right).abs() > 1.0e-12 {
      same = false
    }
  }
  assert_true(same)
  assert_true(a.unit() != c.unit())
  assert_eq(Rng::new(9).int_range(3, 3), 3)
  assert_eq(Rng::new(9).range(5.0, 1.0), 5.0)
}

///|
test "particle system emits, updates, and clears pooled particles" {
  let particles = ParticleSystem::new(7)
  particles.emit(@mo_creative.Glow, 10.0, 20.0, 3)
  assert_eq(particles.live_count(), 3)
  for particle in particles.particles() {
    assert_eq(particle.x, 10.0)
    assert_eq(particle.y, 20.0)
    assert_eq(particle.kind, @mo_creative.Glow)
    assert_true(particle.life > 0.0)
  }
  particles.update(0.2)
  assert_eq(particles.live_count(), 3)
  particles.update(2.0)
  assert_eq(particles.live_count(), 0)
  particles.emit(@mo_creative.Dust, 0.0, 0.0, 2)
  assert_eq(particles.live_count(), 2)
  particles.clear()
  assert_eq(particles.live_count(), 0)
}

///|
test "particle update reuses the pooled particle array" {
  let particles = ParticleSystem::new(17)
  particles.emit(@mo_creative.Dust, 0.0, 0.0, 6, life=1.0)
  let pooled = particles.particles()
  let initial_life = pooled[0].life
  particles.update(0.1)
  assert_eq(particles.live_count(), 6)
  assert_true(physical_equal(pooled, particles.particles()))
  assert_true(particles.particles()[0].life < initial_life)
}

///|
test "seeded particle systems repeat the same emission" {
  let left = ParticleSystem::new(0xB11B)
  let right = ParticleSystem::new(0xB11B)
  left.emit(@mo_creative.Spark, 1.0, 2.0, 5)
  right.emit(@mo_creative.Spark, 1.0, 2.0, 5)
  for index in 0..<5 {
    let a = left.particles()[index]
    let b = right.particles()[index]
    assert_eq(a.vx, b.vx)
    assert_eq(a.vy, b.vy)
    assert_eq(a.size, b.size)
    assert_eq(a.life, b.life)
  }
}

///|
test "input events normalize keys and pointer presses" {
  assert_eq(normalize_key(" "), "Space")
  assert_eq(normalize_key("Spacebar"), "Space")
  assert_eq(normalize_key("Esc"), "Escape")
  assert_eq(normalize_key("Up"), "ArrowUp")
  assert_eq(normalize_key("KeyQ"), "KeyQ")
  assert_eq(key_event(" ", true), @mo_creative.KeyDown("Space"))
  assert_eq(key_event("ArrowUp", false), @mo_creative.KeyUp("ArrowUp"))
  assert_eq(key_event("Escape", true), @mo_creative.KeyDown("Escape"))
  assert_eq(pointer_event(true), @mo_creative.PointerDown)
  assert_eq(pointer_event(false), @mo_creative.PointerUp)
}
