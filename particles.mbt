///|
/// Small deterministic particle layer. It deliberately covers only pooled
/// point particles with velocity, gravity, drag, and a finite lifetime.
#derive(Eq, Debug)
pub(all) enum ParticleKind {
  Dust
  Spark
  Glow
  Debris
}

///|
pub(all) struct Particle {
  mut x : Double
  mut y : Double
  mut vx : Double
  mut vy : Double
  mut life : Double
  max_life : Double
  size : Double
  kind : ParticleKind
}

///|
pub struct ParticleSystem {
  priv particles : Array[Particle]
  priv rng : Rng
}

///|
pub fn ParticleSystem::new(seed : UInt32) -> ParticleSystem {
  { particles: [], rng: Rng::new(seed), }
}

///|
pub fn ParticleSystem::particles(self : ParticleSystem) -> Array[Particle] {
  self.particles
}

///|
pub fn ParticleSystem::live_count(self : ParticleSystem) -> Int32 {
  self.particles.length()
}

///|
pub fn ParticleSystem::clear(self : ParticleSystem) -> Unit {
  self.particles.clear()
}

///|
pub fn ParticleSystem::emit(
  self : ParticleSystem,
  kind : ParticleKind,
  x : Double,
  y : Double,
  count : Int32,
  speed~ : Double = 80.0,
  size~ : Double = 3.0,
  life~ : Double = 0.6,
) -> Unit {
  let origin_x = finite_or(x, 0.0)
  let origin_y = finite_or(y, 0.0)
  let emission_speed = finite_or(speed, 80.0)
  let emission_size = finite_or(size, 3.0)
  let emission_life = finite_or(life, 0.6)
  for _ in 0..<count.max(0) {
    let angle = self.rng.range(0.0, particle_tau())
    let magnitude = self.rng.range(emission_speed * 0.35, emission_speed)
    let lifetime = self.rng.range(emission_life * 0.55, emission_life)
    self.particles.push({
      x: origin_x,
      y: origin_y,
      vx: @cmath.cos(angle) * magnitude,
      vy: @cmath.sin(angle) * magnitude,
      life: lifetime,
      max_life: lifetime,
      size: self.rng.range(emission_size * 0.55, emission_size),
      kind,
    })
  }
}

///|
pub fn ParticleSystem::update(self : ParticleSystem, delta_s : Double) -> Unit {
  if delta_s.is_nan() {
    return
  }
  if delta_s <= 0.0 {
    return
  }
  if delta_s.is_inf() {
    self.clear()
    return
  }
  let mut write = 0
  for read in 0..<self.particles.length() {
    let particle = self.particles[read]
    particle.life = particle.life - delta_s
    if particle.life <= 0.0 {
      continue
    }
    let gravity = match particle.kind {
      Dust => 90.0
      Spark => 520.0
      Glow => 160.0
      Debris => 900.0
    }
    particle.vy = particle.vy + gravity * delta_s
    let drag = match particle.kind {
      Dust => 0.92
      Spark => 0.80
      Glow => 0.88
      Debris => 0.94
    }
    particle.vx = particle.vx * drag
    particle.x = particle.x + particle.vx * delta_s
    particle.y = particle.y + particle.vy * delta_s
    if !particle_is_finite(particle) {
      continue
    }
    if read != write {
      self.particles[write] = particle
    }
    write = write + 1
  }
  self.particles.truncate(write)
}

///|
fn particle_tau() -> Double {
  6.283185307179586
}

///|
fn finite_or(value : Double, fallback : Double) -> Double {
  if value.is_finite() {
    value
  } else {
    fallback
  }
}

///|
fn particle_is_finite(particle : Particle) -> Bool {
  particle.x.is_finite() &&
  particle.y.is_finite() &&
  particle.vx.is_finite() &&
  particle.vy.is_finite() &&
  particle.life.is_finite() &&
  particle.max_life.is_finite() &&
  particle.size.is_finite()
}
