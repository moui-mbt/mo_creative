///|
/// Pointer-reactive particle lettering. Target points come from a small bitmap
/// mask, then spring back to their homes while a pointer repels them. This is
/// a drawing study, not a game.

///|
#derive(Eq, Debug)
pub(all) struct TypeParticle {
  mut home_x : Double
  mut home_y : Double
  mut x : Double
  mut y : Double
  mut vx : Double
  mut vy : Double
  mut size : Double
  mut hue : Double
}

///|
pub struct ParticleType {
  seed : Double
  mut pointer_x : Double
  mut pointer_y : Double
  mut pointer_active : Bool
  mut frame_count : Int32
  mut time : Double
  particles : Array[TypeParticle]
}

///|
fn letter_mask(letter : Int32) -> Array[String] {
  match letter {
    0 => ["10001", "11011", "10101", "10101", "10001", "10001", "10001"]
    1 => ["01110", "10001", "10001", "10001", "10001", "10001", "01110"]
    _ => []
  }
}

///|
pub fn ParticleType::new(seed~ : Double = 0x7E97) -> ParticleType {
  let rng = @p5.Random::new(seed)
  let particles : Array[TypeParticle] = []
  let cell = 28.0
  let gap = 18.0
  let letter_width = 5.0 * cell
  let total_width = letter_width * 2.0 + gap
  let origin_x = 480.0 - total_width / 2.0
  let origin_y = 270.0 - 7.0 * cell / 2.0
  for letter in 0..<2 {
    let mask = letter_mask(letter)
    let letter_x = origin_x + letter.to_double() * (letter_width + gap)
    for row in 0..<7 {
      for column in 0..<5 {
        if mask[row].to_array()[column] == '1' {
          for particle in 0..<4 {
            let jitter_x = rng.range(-8.0, 8.0)
            let jitter_y = rng.range(-8.0, 8.0)
            let x = letter_x + (column.to_double() + 0.5) * cell + jitter_x
            let y = origin_y + (row.to_double() + 0.5) * cell + jitter_y
            particles.push({
              home_x: x,
              home_y: y,
              x,
              y,
              vx: 0.0,
              vy: 0.0,
              size: rng.range(2.6, 5.4) + particle.to_double() * 0.12,
              hue: rng.range(168.0, 226.0),
            })
          }
        }
      }
    }
  }
  {
    seed,
    pointer_x: 480.0,
    pointer_y: 270.0,
    pointer_active: false,
    frame_count: 0,
    time: 0.0,
    particles,
  }
}

///|
pub fn ParticleType::setup(self : ParticleType, sketch : @p5.Sketch) -> Unit {
  let _ = self
  sketch.color_mode(@p5.ColorMode::HSB)
  sketch.background(@p5.Color::rgb(3.0, 8.0, 20.0))
  sketch.smooth()
}

///|
pub fn ParticleType::set_pointer(
  self : ParticleType,
  x : Double,
  y : Double,
  active : Bool,
) -> Unit {
  self.pointer_x = x
  self.pointer_y = y
  self.pointer_active = active
}

///|
pub fn ParticleType::update(self : ParticleType, dt : Double) -> Unit {
  let dt = dt.max(0.0).min(0.04)
  self.time = self.time + dt
  self.frame_count = self.frame_count + 1
  for particle in self.particles {
    let mut ax = (particle.home_x - particle.x) * 34.0
    let mut ay = (particle.home_y - particle.y) * 34.0
    if self.pointer_active {
      let dx = particle.x - self.pointer_x
      let dy = particle.y - self.pointer_y
      let distance = @p5.dist(
        particle.x,
        particle.y,
        self.pointer_x,
        self.pointer_y,
      )
      if distance < 132.0 {
        let force = (1.0 - distance / 132.0) * 2400.0
        let safe = distance.max(1.0)
        ax = ax + dx / safe * force
        ay = ay + dy / safe * force
      }
    }
    particle.vx = particle.vx + ax * dt
    particle.vy = particle.vy + ay * dt
    particle.vx = particle.vx * (1.0 - 7.0 * dt)
    particle.vy = particle.vy * (1.0 - 7.0 * dt)
    particle.x = particle.x + particle.vx * dt
    particle.y = particle.y + particle.vy * dt
  }
}

///|
pub fn ParticleType::particle_count(self : ParticleType) -> Int32 {
  self.particles.length()
}

///|
pub fn ParticleType::frame_count(self : ParticleType) -> Int32 {
  self.frame_count
}

///|
pub fn ParticleType::time(self : ParticleType) -> Double {
  self.time
}

///|
pub fn ParticleType::snapshot(self : ParticleType) -> Array[TypeParticle] {
  let output : Array[TypeParticle] = []
  for particle in self.particles {
    output.push({
      home_x: particle.home_x,
      home_y: particle.home_y,
      x: particle.x,
      y: particle.y,
      vx: particle.vx,
      vy: particle.vy,
      size: particle.size,
      hue: particle.hue,
    })
  }
  output
}

///|
pub fn ParticleType::pointer_offset(self : ParticleType) -> (Double, Double) {
  let mut max_x = 0.0
  let mut total_y = 0.0
  for particle in self.particles {
    max_x = max_x.max((particle.home_x - particle.x).abs())
    total_y = total_y + (particle.home_y - particle.y).abs()
  }
  (max_x, total_y / self.particles.length().max(1).to_double())
}

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b, a~)
}

///|
pub fn ParticleType::draw(self : ParticleType, sketch : @p5.Sketch) -> Unit {
  sketch.background(rgba(3.0, 8.0, 20.0, 46.0))
  sketch.no_stroke()
  for particle in self.particles {
    let distance = if self.pointer_active {
      @p5.dist(particle.x, particle.y, self.pointer_x, self.pointer_y)
    } else {
      999.0
    }
    let energy = @p5.constrain(1.0 - distance / 170.0, 0.0, 1.0)
    let hue = particle.hue + energy * 42.0
    sketch.fill(rgba(92.0, 224.0, 255.0, 24.0 + energy * 40.0))
    sketch.circle(particle.x, particle.y, particle.size * (3.4 + energy * 2.0))
    sketch.fill((hue, 58.0, 98.0))
    sketch.circle(particle.x, particle.y, particle.size)
  }

  sketch.push()
  sketch.translate(self.pointer_x, self.pointer_y)
  sketch.rotate(self.time * 0.7)
  sketch.no_fill()
  sketch.stroke(rgba(121.0, 230.0, 255.0, 120.0))
  sketch.stroke_weight(1.0)
  sketch.circle(0.0, 0.0, 44.0 + @p5.constrain(self.time * 18.0, 0.0, 20.0))
  sketch.pop()

  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(132.0, 206.0, 255.0, 190.0))
  sketch.text_font("system-ui")
  sketch.text_size(11.0)
  sketch.text("PARTICLE TYPE / POINTER STUDY", 36.0, 30.0)
  sketch.fill(rgba(226.0, 244.0, 255.0, 214.0))
  sketch.text_size(24.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text("move the pointer through the letters", 36.0, 48.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(150.0, 182.0, 222.0, 150.0))
  sketch.text_size(11.0)
  sketch.text(
    "particles " + self.particles.length().to_string() + " · spring field",
    36.0,
    sketch.height - 34.0,
  )
}
