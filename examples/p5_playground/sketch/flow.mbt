///|
/// Flow-field demo: Perlin-noise vectors, 300 particles, press to reseed, and
/// wheel to change speed.
priv struct FlowParticle {
  mut x : Double
  mut y : Double
}

///|
priv struct FlowState {
  particles : Array[FlowParticle]
  mut speed : Double
}

///|
fn FlowState::new() -> FlowState {
  { particles: [], speed: 1.0, }
}

///|
fn FlowState::reset(
  self : FlowState,
  p : @p5.Sketch,
  width : Double,
  height : Double,
) -> Unit {
  self.particles.clear()
  for _ in 0..<300 {
    let x = p.random_range(0.0, width)
    let y = p.random_range(0.0, height)
    self.particles.push({ x, y, })
  }
}

///|
fn configure_flow(
  p : @p5.Sketch,
  state : FlowState,
  width : Double,
  height : Double,
) -> Unit {
  p.setup(p => {
    p.random_seed(19.0)
    p.noise_seed(19.0)
    p.set_mouse_position(width / 2.0, height / 2.0)
    p.background((7.0, 9.0, 16.0))
    state.reset(p, width, height)
    p.color_mode(@p5.HSB)
  })
  p.draw(p => {
    p.color_mode(@p5.RGB)
    p.no_stroke()
    p.background((7.0, 9.0, 16.0))
    p.color_mode(@p5.HSB)
    let z = p.millis() * 0.00012 * state.speed +
      p.frame_count.to_double() * 0.001
    p.stroke_weight(1.15)
    for particle in state.particles {
      let angle = p.noise(particle.x * 0.0028, y=particle.y * 0.0028, z~) *
        @p5.TAU *
        2.0
      particle.x = particle.x + p.cos(angle) * 1.35 * state.speed
      particle.y = particle.y + p.sin(angle) * 1.35 * state.speed
      if particle.x < 0.0 ||
        particle.x > width ||
        particle.y < 0.0 ||
        particle.y > height {
        particle.x = p.random_range(0.0, width)
        particle.y = p.random_range(0.0, height)
      }
      let dx = p.cos(angle)
      let dy = p.sin(angle)
      p.stroke((angle * 57.2958 % 360.0, 62.0, 100.0, 0.58))
      p.line(
        particle.x - dx * 9.0,
        particle.y - dy * 9.0,
        particle.x + dx * 3.0,
        particle.y + dy * 3.0,
      )
    }
    p.color_mode(@p5.RGB)
    p.fill((235.0, 238.0, 245.0))
    p.text_size(20.0)
    p.text("flow field", 24.0, 38.0)
    p.fill((145.0, 156.0, 178.0))
    p.text_size(13.0)
    p.text("Perlin noise · vectors · 300 particles", 24.0, 60.0)
    p.fill((120.0, 132.0, 154.0))
    p.text("press reseeds · wheel changes speed", width - 245.0, height - 24.0)
  })
  p.on_mouse_pressed(p => state.reset(p, width, height))
  p.on_mouse_wheel((_, delta) => {
    state.speed = (state.speed + delta * 0.002).max(0.2).min(4.0)
  })
  p.on_key_pressed(p => if p.key == "r" { state.reset(p, width, height) })
}
