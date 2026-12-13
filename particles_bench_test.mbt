///|
fn particles_bench_system(count : Int32) -> ParticleSystem {
  let particles = ParticleSystem::new(0xBE0C)
  particles.emit(Dust, 480.0, 270.0, count, life=60.0)
  particles
}

///|
test "bench ParticleSystem::update live=128 x1000" (it : @bench.T) {
  it.bench(fn() {
    let particles = particles_bench_system(128)
    for _ in 0..<1000 {
      particles.update(1.0 / 60.0)
    }
    it.keep(particles)
  })
}

///|
test "bench ParticleSystem::update live=12 x1000" (it : @bench.T) {
  it.bench(fn() {
    let particles = particles_bench_system(12)
    for _ in 0..<1000 {
      particles.update(1.0 / 60.0)
    }
    it.keep(particles)
  })
}
