///|
/// A deterministic generative sketch driven only by the p5 drawing layer.
/// There is no gameplay state: particles orbit a seeded flow field and are
/// repainted from the same seed every run.

///|
#derive(Eq, Debug)
pub(all) struct OrbitParticle {
  mut id : Int32
  mut radius : Double
  mut angle : Double
  mut speed : Double
  mut size : Double
  mut phase : Double
  mut hue : Double
}

///|
pub struct GenerativeOrbit {
  seed : Double
  mut time : Double
  mut frame_count : Int32
  particles : Array[OrbitParticle]
}

///|
pub fn GenerativeOrbit::new(seed~ : Double = 0x0B17) -> GenerativeOrbit {
  let rng = @p5.Random::new(seed)
  let particles : Array[OrbitParticle] = []
  for index in 0..<84 {
    particles.push({
      id: index,
      radius: rng.range(58.0, 226.0),
      angle: rng.range(0.0, @p5.TAU),
      speed: rng.range(-0.36, 0.36),
      size: rng.range(2.0, 8.5),
      phase: rng.range(0.0, @p5.TAU),
      hue: rng.range(0.0, 360.0),
    })
  }
  { seed, time: 0.0, frame_count: 0, particles, }
}

///|
pub fn GenerativeOrbit::setup(
  self : GenerativeOrbit,
  sketch : @p5.Sketch,
) -> Unit {
  sketch.noise_seed(self.seed)
  sketch.random_seed(self.seed)
  sketch.color_mode(@p5.ColorMode::HSB)
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
}

///|
pub fn GenerativeOrbit::update(self : GenerativeOrbit, dt : Double) -> Unit {
  let dt = dt.max(0.0).min(0.05)
  self.time = self.time + dt
  self.frame_count = self.frame_count + 1
  for particle in self.particles {
    particle.angle = particle.angle + particle.speed * dt
  }
}

///|
pub fn GenerativeOrbit::time(self : GenerativeOrbit) -> Double {
  self.time
}

///|
pub fn GenerativeOrbit::frame_count(self : GenerativeOrbit) -> Int32 {
  self.frame_count
}

///|
pub fn GenerativeOrbit::particle_count(self : GenerativeOrbit) -> Int32 {
  self.particles.length()
}

///|
pub fn GenerativeOrbit::snapshot(
  self : GenerativeOrbit,
) -> Array[OrbitParticle] {
  let output : Array[OrbitParticle] = []
  for particle in self.particles {
    output.push({
      id: particle.id,
      radius: particle.radius,
      angle: particle.angle,
      speed: particle.speed,
      size: particle.size,
      phase: particle.phase,
      hue: particle.hue,
    })
  }
  output
}

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b, a~)
}

///|
pub fn GenerativeOrbit::draw(
  self : GenerativeOrbit,
  sketch : @p5.Sketch,
) -> Unit {
  let width = sketch.width
  let height = sketch.height
  let cx = width / 2.0
  let cy = height / 2.0
  sketch.background(rgba(3.0, 7.0, 18.0, 34.0))

  sketch.push()
  sketch.translate(cx, cy)
  sketch.rotate(self.time * 0.11)
  sketch.no_fill()
  for ring in 0..<5 {
    let orbit = 72.0 + ring.to_double() * 42.0
    sketch.stroke(rgba(92.0, 176.0, 255.0, 34.0 - ring.to_double() * 4.0))
    sketch.stroke_weight(1.0)
    sketch.ellipse(
      0.0,
      0.0,
      orbit * 2.0,
      height=orbit * (0.78 + ring.to_double() * 0.025),
    )
  }
  sketch.pop()

  for particle in self.particles {
    let flow = sketch.noise(
      particle.angle * 0.63 + self.time * 0.09,
      y=particle.id.to_double() * 0.027,
      z=self.time * 0.04,
    )
    let radius = particle.radius * (0.76 + flow * 0.46)
    let x = cx + @cmath.cos(particle.angle) * radius
    let y = cy + @cmath.sin(particle.angle) * radius * 0.66
    let size = particle.size * (0.62 + flow * 0.9)
    sketch.push()
    sketch.translate(x, y)
    sketch.rotate(particle.angle + particle.phase + self.time * 0.2)
    sketch.no_stroke()
    sketch.fill(rgba(60.0, 180.0, 255.0, 26.0 + flow * 22.0))
    sketch.circle(0.0, 0.0, size * 3.6)
    sketch.fill((particle.hue, 64.0, 98.0))
    sketch.rect(0.0, 0.0, size * 1.8, size * 0.55)
    sketch.fill(rgba(240.0, 255.0, 255.0, 190.0))
    sketch.circle(0.0, 0.0, size * 0.52)
    sketch.pop()
  }

  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(132.0, 206.0, 255.0, 190.0))
  sketch.text_font("system-ui")
  sketch.text_size(11.0)
  sketch.text("GENERATIVE ORBIT / SEED 0x0B17", 36.0, 30.0)
  sketch.fill(rgba(226.0, 244.0, 255.0, 214.0))
  sketch.text_size(24.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text("noise · random · color · transform", 36.0, 48.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(150.0, 182.0, 222.0, 150.0))
  sketch.text_size(11.0)
  sketch.text(
    "frame " + self.frame_count.to_string() + " · deterministic motion study",
    36.0,
    height - 34.0,
  )
}
