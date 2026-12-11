///|
/// Long-running, deterministic pressure check for the pooled particle layer.
/// It keeps the live set intentionally small so the test exercises repeated
/// emit/update/death cycles without turning into a wall-clock benchmark.
test "particle system soak completes 100k updates without degradation" {
  let particles = @mo_creative.ParticleSystem::new(0x50A4)
  let mut max_live = 0
  let mut total_updates = 0
  for frame in 0..<100_000 {
    if frame % 25 == 0 {
      particles.emit(
        @mo_creative.Dust,
        480.0,
        270.0,
        6,
        speed=120.0,
        size=2.0,
        life=0.35,
      )
    }
    particles.update(0.016)
    total_updates = total_updates + 1
    let live = particles.live_count()
    max_live = max_live.max(live)
    if frame % 499 == 0 {
      for particle in particles.particles() {
        assert_true(particle.x.is_finite())
        assert_true(particle.y.is_finite())
        assert_true(particle.life > 0.0)
      }
    }
  }
  assert_eq(total_updates, 100_000)
  assert_true(max_live > 0)
  assert_true(max_live <= 12)
  particles.update(5.0)
  assert_eq(particles.live_count(), 0)
}
