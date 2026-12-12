///|
/// Bouncing-balls demo: gravity, wall collisions, pointer repulsion, and
/// click/space to add a ball.
priv struct Ball {
  mut x : Double
  mut y : Double
  mut vx : Double
  mut vy : Double
  radius : Double
  hue : Double
}

///|
priv struct BallState {
  balls : Array[Ball]
}

///|
fn BallState::new() -> BallState {
  { balls: [], }
}

///|
fn BallState::reset(
  self : BallState,
  p : @p5.Sketch,
  width : Double,
  height : Double,
) -> Unit {
  self.balls.clear()
  for index in 0..<18 {
    self.balls.push({
      x: p.random_range(60.0, width - 60.0),
      y: p.random_range(60.0, height / 2.0),
      vx: p.random_range(-2.5, 2.5),
      vy: p.random_range(-1.0, 1.0),
      radius: p.random_range(10.0, 28.0),
      hue: index.to_double() * 20.0,
    })
  }
}

///|
fn BallState::add_ball(self : BallState, p : @p5.Sketch) -> Unit {
  self.balls.push({
    x: p.mouse_x,
    y: p.mouse_y,
    vx: p.random_range(-3.0, 3.0),
    vy: p.random_range(-4.0, -1.0),
    radius: p.random_range(8.0, 22.0),
    hue: p.random_range(0.0, 360.0),
  })
  if self.balls.length() > 60 {
    ignore(self.balls.remove(0))
  }
}

///|
fn configure_balls(
  p : @p5.Sketch,
  state : BallState,
  width : Double,
  height : Double,
) -> Unit {
  p.setup(p => {
    p.random_seed(31.0)
    p.set_mouse_position(width / 2.0, height / 2.0)
    p.background((10.0, 12.0, 18.0))
    state.reset(p, width, height)
  })
  p.draw(p => {
    p.color_mode(@p5.RGB)
    p.no_stroke()
    p.background((10.0, 12.0, 18.0))
    p.color_mode(@p5.HSB)
    for ball in state.balls {
      ball.vy = ball.vy + 0.28
      ball.x = ball.x + ball.vx
      ball.y = ball.y + ball.vy
      if ball.x < ball.radius {
        ball.x = ball.radius
        ball.vx = ball.vx.abs() * 0.92
      }
      if ball.x > width - ball.radius {
        ball.x = width - ball.radius
        ball.vx = -ball.vx.abs() * 0.92
      }
      if ball.y > height - ball.radius {
        ball.y = height - ball.radius
        ball.vy = -ball.vy.abs() * 0.9
      }
      if p.mouse_is_pressed {
        let dx = ball.x - p.mouse_x
        let dy = ball.y - p.mouse_y
        let distance = (dx * dx + dy * dy).sqrt().max(20.0)
        if distance < 190.0 {
          ball.vx = ball.vx + dx / distance * 0.55
          ball.vy = ball.vy + dy / distance * 0.55
        }
      }
      p.fill((ball.hue, 62.0, 100.0, 0.9))
      p.circle(ball.x, ball.y, ball.radius * 2.0)
    }
    p.color_mode(@p5.RGB)
    p.fill((235.0, 238.0, 245.0))
    p.text_size(20.0)
    p.text("bouncing balls", 24.0, 38.0)
    p.fill((145.0, 156.0, 178.0))
    p.text_size(13.0)
    p.text("gravity · collision · pointer repulsion", 24.0, 60.0)
    p.fill((120.0, 132.0, 154.0))
    p.text(
      "click / space adds a ball · r resets",
      width - 250.0,
      height - 24.0,
    )
  })
  p.on_mouse_pressed(p => state.add_ball(p))
  p.on_key_pressed(p => {
    if p.key == " " {
      state.add_ball(p)
    }
    if p.key == "r" {
      state.reset(p, width, height)
    }
  })
}
