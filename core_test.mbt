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
test "aabb normalizes invalid inputs and ignores zero-extent boxes" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let invalid = Aabb::new(nan, infinity, -5.0, infinity)
  assert_eq(invalid.x, 0.0)
  assert_eq(invalid.y, 0.0)
  assert_eq(invalid.width, 0.0)
  assert_eq(invalid.height, 0.0)
  assert_eq(invalid.right(), 0.0)
  assert_eq(invalid.bottom(), 0.0)
  assert_eq(invalid.center_x(), 0.0)
  assert_eq(invalid.center_y(), 0.0)
  assert_false(invalid.overlaps(Aabb::new(-1.0, -1.0, 2.0, 2.0)))

  let reversed = Aabb::new(10.0, 0.0, -15.0, 10.0)
  assert_eq(reversed.width, 0.0)
  assert_eq(reversed.right(), 10.0)
  assert_false(reversed.overlaps(Aabb::new(-10.0, 0.0, 25.0, 10.0)))

  let zero_width = Aabb::new(10.0, 0.0, 0.0, 10.0)
  let zero_height = Aabb::new(0.0, 5.0, 10.0, 0.0)
  assert_false(zero_width.overlaps(Aabb::new(-10.0, 0.0, 25.0, 10.0)))
  assert_false(zero_height.overlaps(Aabb::new(0.0, -10.0, 10.0, 25.0)))
  assert_false(
    Aabb::new(0.0, 0.0, 0.0, 0.0).overlaps(Aabb::new(-1.0, -1.0, 2.0, 2.0)),
  )

  let overflowing = Aabb::new(1.0e308, 1.0e308, 1.0e308, 1.0e308)
  assert_eq(overflowing.width, 0.0)
  assert_eq(overflowing.height, 0.0)
  assert_eq(overflowing.right(), 1.0e308)
  assert_eq(overflowing.bottom(), 1.0e308)
  assert_true(overflowing.center_x().is_finite())
  assert_true(overflowing.center_y().is_finite())

  let raw : Aabb = { x: nan, y: infinity, width: -4.0, height: infinity, }
  assert_eq(raw.right(), 0.0)
  assert_eq(raw.bottom(), 0.0)
  assert_eq(raw.center_x(), 0.0)
  assert_eq(raw.center_y(), 0.0)
  assert_false(raw.overlaps(Aabb::new(-1.0, -1.0, 2.0, 2.0)))
}

///|
test "circle normalizes invalid inputs and keeps huge distances finite" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let invalid = Circle::new(nan, infinity, nan)
  assert_eq(invalid.x, 0.0)
  assert_eq(invalid.y, 0.0)
  assert_eq(invalid.radius, 0.0)
  assert_false(invalid.overlaps(Circle::new(0.0, 0.0, 1.0)))
  assert_false(invalid.overlaps_aabb(Aabb::new(-1.0, -1.0, 2.0, 2.0)))

  let negative = Circle::new(1.0, 2.0, -4.0)
  assert_eq(negative.radius, 0.0)
  assert_false(negative.overlaps(Circle::new(1.0, 2.0, 0.0)))
  assert_false(negative.overlaps_aabb(Aabb::new(0.0, 0.0, 10.0, 10.0)))

  let infinite_radius = Circle::new(0.0, 0.0, infinity)
  assert_eq(infinite_radius.radius, 0.0)
  assert_false(infinite_radius.overlaps(Circle::new(1.0, 0.0, 1.0)))

  let huge_left = Circle::new(-1.0e200, 0.0, 1.1e200)
  let huge_right = Circle::new(1.0e200, 0.0, 1.1e200)
  assert_true(huge_left.overlaps(huge_right))
  assert_true(
    huge_left.overlaps_aabb(Aabb::new(0.0, -1.0e200, 1.1e200, 2.0e200)),
  )

  let raw : Circle = { x: nan, y: infinity, radius: -2.0, }
  assert_false(raw.overlaps(Circle::new(0.0, 0.0, 1.0)))
  assert_false(raw.overlaps_aabb(Aabb::new(-1.0, -1.0, 2.0, 2.0)))
  assert_false(
    Circle::new(4.0, 4.0, 2.0).overlaps_aabb(Aabb::new(4.0, 4.0, 0.0, 4.0)),
  )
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
test "math helpers sanitize non-finite and overflowing inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max_finite = 1.7976931348623157e308

  assert_eq(clamp(nan, 0.0, 3.0), 0.0)
  assert_eq(clamp(5.0, nan, 3.0), 3.0)
  assert_eq(clamp(5.0, 0.0, nan), 0.0)
  assert_eq(clamp(infinity, 0.0, 3.0), 3.0)
  assert_eq(clamp(-infinity, 0.0, 3.0), 0.0)
  assert_eq(clamp(5.0, -infinity, 3.0), 3.0)
  assert_eq(clamp(5.0, 0.0, infinity), 5.0)
  assert_eq(clamp(5.0, infinity, 3.0), max_finite)
  assert_eq(clamp(5.0, 3.0, 1.0), 3.0)

  assert_eq(lerp(1.0e308, -1.0e308, 0.5), 0.0)
  assert_eq(lerp(-1.0e308, 1.0e308, 0.25), -5.0e307)
  assert_eq(lerp(-1.0e308, 1.0e308, 0.75), 5.0e307)
  assert_eq(lerp(nan, 10.0, 0.5), 5.0)
  assert_eq(lerp(0.0, infinity, 0.5), max_finite / 2.0)
  assert_eq(lerp(infinity, -infinity, 0.5), 0.0)
  assert_eq(lerp(0.0, 10.0, nan), 0.0)
  assert_eq(lerp(0.0, 10.0, infinity), 10.0)
  assert_eq(lerp(0.0, 10.0, -infinity), 0.0)
  assert_eq(lerp(0.0, 10.0, 1.0e308), 10.0)
  assert_eq(lerp(0.0, 10.0, -1.0e308), 0.0)

  assert_eq(ease_out_cubic(nan), 0.0)
  assert_eq(ease_out_cubic(infinity), 1.0)
  assert_eq(ease_out_cubic(-infinity), 0.0)

  assert_eq(smoothstep(nan, 1.0, 0.5), 0.5)
  assert_eq(smoothstep(1.0, nan, 0.5), 0.0)
  assert_eq(smoothstep(0.0, 1.0, nan), 0.0)
  assert_eq(smoothstep(0.0, 1.0, infinity), 1.0)
  assert_eq(smoothstep(0.0, 1.0, -infinity), 0.0)
  assert_eq(smoothstep(-1.0e308, 1.0e308, 0.0), 0.5)
  assert_eq(smoothstep(-1.0e308, 1.0e308, -5.0e307), 0.15625)
  assert_eq(smoothstep(-infinity, infinity, 0.0), 0.5)
  assert_eq(smoothstep(-1.0e308, 0.0, 1.0e308), 1.0)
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
test "vec2 normalizes invalid components and saturates overflow" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max_finite = 1.7976931348623157e308

  let invalid = Vec2::new(nan, infinity)
  assert_eq(invalid, Vec2::zero())
  assert_eq(invalid.length(), 0.0)
  assert_eq(invalid.add(Vec2::new(3.0, 4.0)), Vec2::new(3.0, 4.0))
  assert_eq(invalid.scale(2.0), Vec2::zero())

  let raw : Vec2 = { x: nan, y: infinity, }
  assert_eq(raw.length(), 0.0)
  assert_eq(raw.add(Vec2::new(3.0, 4.0)), Vec2::new(3.0, 4.0))
  assert_eq(raw.scale(2.0), Vec2::zero())
  assert_eq(raw.distance(Vec2::new(3.0, 4.0)), 5.0)

  let huge = Vec2::new(1.0e308, 2.0)
  assert_eq(huge.add(Vec2::new(1.0e308, 3.0)), Vec2::new(1.0e308, 5.0))
  assert_eq(huge.scale(2.0), Vec2::new(1.0e308, 4.0))
  assert_eq(huge.scale(nan), huge)
  assert_eq(huge.scale(infinity), huge)

  let large_length = Vec2::new(1.0e308, 1.0e308).length()
  assert_true(large_length.is_finite())
  assert_true(large_length > 1.4e308)
  assert_eq(Vec2::new(max_finite, max_finite).length(), max_finite)
  assert_eq(
    Vec2::new(-max_finite, 0.0).distance(Vec2::new(max_finite, 0.0)),
    max_finite,
  )
  assert_eq(
    Vec2::new(-1.0e308, 0.0).distance(Vec2::new(1.0e308, 0.0)),
    max_finite,
  )
  assert_eq(Vec2::new(3.0, 4.0).distance(Vec2::new(3.0, 4.0)), 0.0)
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
test "camera and parallax ignore non-finite values" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let camera = Camera::new()
  camera.shake(12.0, 0.4)
  let baseline_time = camera.time()
  let baseline_offset = camera.offset()
  camera.shake(nan, 0.4)
  camera.shake(12.0, infinity)
  assert_eq(camera.time(), baseline_time)
  assert_eq(camera.offset(), baseline_offset)

  camera.update(nan)
  camera.update(infinity)
  assert_eq(camera.time(), baseline_time)
  assert_eq(camera.offset(), baseline_offset)

  camera.update(0.2)
  let active_time = camera.time()
  let active_offset = camera.offset()
  assert_eq(active_time, 0.2)
  camera.update(nan)
  camera.update(infinity)
  assert_eq(camera.time(), active_time)
  assert_eq(camera.offset(), active_offset)
  camera.update(1.0e308)
  let large_time = camera.time()
  assert_true(large_time.is_finite())
  camera.update(1.0e308)
  assert_eq(camera.time(), large_time)
  let settled_offset = camera.offset()
  assert_true(settled_offset.x.is_finite())
  assert_true(settled_offset.y.is_finite())

  let oversized = Camera::new()
  oversized.shake(1.0e308, 1.0)
  oversized.update(-1.0e308)
  assert_eq(oversized.offset(), Vec2::zero())

  assert_eq(parallax_offset(nan, 2.0, 6.0), 0.0)
  assert_eq(parallax_offset(10.0, infinity, 6.0), 0.0)
  assert_eq(parallax_offset(10.0, 2.0, nan), 0.0)
  assert_eq(parallax_offset(10.0, 2.0, infinity), 0.0)
  assert_eq(parallax_offset(1.0e308, 10.0, 6.0), 0.0)
  assert_eq(parallax_offset(-10.0, 2.0, 6.0), 4.0)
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
test "fixed step sanitizes non-finite configuration and deltas" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let infinite_rate = FixedStep::new(steps_per_second=infinity)
  assert_true((infinite_rate.step_seconds() - 1.0 / 60.0).abs() < 1.0e-12)
  assert_eq(infinite_rate.push(infinity), 4)
  assert_true(infinite_rate.accumulator_ms().is_finite())
  let nan_rate = FixedStep::new(steps_per_second=nan)
  assert_true((nan_rate.step_seconds() - 1.0 / 60.0).abs() < 1.0e-12)
  assert_eq(nan_rate.push(20.0), 1)
  let infinite_cap = FixedStep::new(max_frame_ms=infinity)
  assert_eq(infinite_cap.push(40.0), 2)
  assert_true(infinite_cap.accumulator_ms().is_finite())
  let residual = infinite_cap.accumulator_ms()
  assert_eq(infinite_cap.push(nan), 0)
  assert_eq(infinite_cap.accumulator_ms(), residual)
  assert_eq(infinite_cap.push(-infinity), 0)
  assert_eq(infinite_cap.accumulator_ms(), residual)
  let zero_cap = FixedStep::new(max_frame_ms=0.0)
  assert_eq(zero_cap.push(1000.0), 0)
  assert_eq(zero_cap.accumulator_ms(), 0.0)
  let negative_cap = FixedStep::new(max_frame_ms=-25.0)
  assert_eq(negative_cap.push(1000.0), 0)
  assert_eq(negative_cap.accumulator_ms(), 0.0)
}

///|
test "fixed step clamps finite frame caps to the adaptive ceiling" {
  let at_limit = FixedStep::new(
    steps_per_second=50.0,
    max_frame_ms=1000.0,
    max_steps=50,
  )
  assert_eq(at_limit.push(1.0e12), 50)
  assert_eq(at_limit.accumulator_ms(), 0.0)
  let capped = FixedStep::new(
    steps_per_second=50.0,
    max_frame_ms=1.0e12,
    max_steps=50,
  )
  assert_eq(capped.push(1.0e12), 50)
  assert_eq(capped.accumulator_ms(), 0.0)
  assert_eq(capped.push(1.0e309), 50)
  assert_eq(capped.accumulator_ms(), 0.0)
  let low_rate = FixedStep::new(
    steps_per_second=1.0,
    max_frame_ms=1.0e12,
    max_steps=4,
  )
  assert_eq(low_rate.push(1.0e12), 4)
  assert_eq(low_rate.accumulator_ms(), 0.0)
  let sub_step_cap = FixedStep::new(
    steps_per_second=60.0,
    max_frame_ms=5.0,
    max_steps=4,
  )
  assert_eq(sub_step_cap.push(5.0), 0)
  assert_eq(sub_step_cap.push(5.0), 0)
  assert_eq(sub_step_cap.push(5.0), 0)
  assert_eq(sub_step_cap.push(5.0), 1)
  assert_eq(sub_step_cap.accumulator_ms(), 0.0)
}

///|
test "fixed step drains bounded backlog after repeated pathological frames" {
  let step = FixedStep::new(
    steps_per_second=50.0,
    max_frame_ms=1.0e12,
    max_steps=4,
  )
  assert_eq(step.push(1.0e12), 4)
  assert_eq(step.accumulator_ms(), 920.0)
  assert_eq(step.push(1.0e12), 4)
  assert_eq(step.accumulator_ms(), 920.0)
  for _ in 0..<11 {
    assert_eq(step.push(0.0), 4)
  }
  assert_eq(step.accumulator_ms(), 40.0)
  assert_eq(step.push(0.0), 2)
  assert_eq(step.accumulator_ms(), 0.0)
  assert_eq(step.push(0.0), 0)
}

///|
test "fixed step bounds retained backlog under repeated full-cap frames" {
  let step = FixedStep::new(
    steps_per_second=50.0,
    max_frame_ms=100.0,
    max_steps=4,
  )
  assert_eq(step.push(100.0), 4)
  assert_eq(step.accumulator_ms(), 20.0)
  assert_eq(step.push(100.0), 4)
  assert_eq(step.accumulator_ms(), 20.0)
  assert_eq(step.push(0.0), 1)
  assert_eq(step.accumulator_ms(), 0.0)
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
test "rng guards non-finite bounds and full int32 spans" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let rng = Rng::new(9)
  assert_eq(rng.range(nan, 1.0), 0.0)
  assert_eq(rng.range(0.0, infinity), 0.0)
  assert_eq(rng.range(-1.0e308, 1.0e308), -1.0e308)
  for _ in 0..<32 {
    let value = rng.range(-3.0, 5.0)
    assert_true(value.is_finite())
    assert_true(value >= -3.0 && value <= 5.0)
  }
  let broad = Rng::new(17)
  let first = broad.int_range(-2147483648, 2147483647)
  assert_true(first >= -2147483648)
  assert_true(first < 2147483647)
  let mut changed = false
  for _ in 0..<64 {
    let value = broad.int_range(-2147483648, 2147483647)
    assert_true(value >= -2147483648)
    assert_true(value < 2147483647)
    if value != first {
      changed = true
    }
  }
  assert_true(changed)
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
test "particle system rejects non-finite updates and emission inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let particles = ParticleSystem::new(23)
  particles.emit(@mo_creative.Glow, 10.0, 20.0, 2, life=1.0)
  let initial_life = particles.particles()[0].life
  particles.update(nan)
  assert_eq(particles.live_count(), 2)
  assert_eq(particles.particles()[0].life, initial_life)
  particles.emit(
    @mo_creative.Spark,
    nan,
    infinity,
    1,
    speed=nan,
    size=infinity,
    life=nan,
  )
  assert_eq(particles.live_count(), 3)
  let spawned = particles.particles()[2]
  assert_eq(spawned.x, 0.0)
  assert_eq(spawned.y, 0.0)
  assert_true(spawned.vx.is_finite())
  assert_true(spawned.vy.is_finite())
  assert_true(spawned.life.is_finite())
  assert_true(spawned.life > 0.0)
  assert_true(spawned.max_life.is_finite())
  assert_true(spawned.size.is_finite())
  particles.update(infinity)
  assert_eq(particles.live_count(), 0)
}

///|
test "particle system expires all particles on huge finite deltas" {
  let particles = ParticleSystem::new(29)
  particles.emit(@mo_creative.Debris, 0.0, 0.0, 3, life=1.0)
  particles.update(1.0e308)
  assert_eq(particles.live_count(), 0)
}

///|
test "particle compaction drops non-finite pooled records" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let particles = ParticleSystem::new(31)
  particles.emit(@mo_creative.Dust, 0.0, 0.0, 3, life=1.0)
  particles.particles()[1].x = nan
  particles.update(0.1)
  assert_eq(particles.live_count(), 2)
  for particle in particles.particles() {
    assert_true(particle.x.is_finite())
    assert_true(particle.y.is_finite())
    assert_true(particle.life.is_finite())
  }
}

///|
test "particle snapshot isolates external mutation and later pool updates" {
  let particles = ParticleSystem::new(41)
  particles.emit(@mo_creative.Dust, 1.0, 2.0, 3, life=1.0)
  let snapshot = particles.particles_copy()
  assert_false(physical_equal(snapshot, particles.particles()))
  assert_eq(snapshot.length(), 3)
  assert_eq(snapshot[0].x, 1.0)
  snapshot[0].x = 99.0
  snapshot[0].life = 0.0
  snapshot.clear()
  assert_eq(particles.live_count(), 3)
  assert_eq(particles.particles()[0].x, 1.0)
  assert_true(particles.particles()[0].life > 0.0)

  let before = particles.particles_copy()
  let initial_life = before[0].life
  particles.update(0.1)
  assert_eq(before[0].life, initial_life)
  assert_eq(before[0].x, 1.0)
  assert_true(particles.particles()[0].life < initial_life)
  assert_eq(particles.live_count(), 3)
  let empty = ParticleSystem::new(43)
  assert_eq(empty.particles_copy().length(), 0)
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
