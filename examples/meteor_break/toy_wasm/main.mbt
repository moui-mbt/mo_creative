///|
let toy_surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_game : @break.MeteorBreak = @break.MeteorBreak::new(seed=0xB10C)

///|
priv struct ToyClock {
  mut started : Bool
  mut last_ms : Double
  step : @engine.FixedStep
}

///|
fn ToyClock::new() -> ToyClock {
  { started: false, last_ms: 0.0, step: @engine.FixedStep::new(), }
}

///|
fn ToyClock::steps(self : ToyClock, now_ms : Double) -> Int32 {
  if !now_ms.is_finite() {
    return 0
  }
  let delta = if self.started { (now_ms - self.last_ms).max(0.0) } else { 0.0 }
  self.started = true
  self.last_ms = now_ms
  self.step.push(delta)
}

///|
let toy_clock : ToyClock = ToyClock::new()

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::new(r / 255.0, g / 255.0, b / 255.0, a / 255.0)
}

///|
fn rgb(r : Double, g : Double, b : Double) -> @p5.Color {
  rgba(r, g, b, 255.0)
}

///|
fn draw_backdrop(sketch : @p5.Sketch, time : Double) -> Unit {
  sketch.no_stroke()
  for band in 0..<18 {
    let t = band.to_double() / 17.0
    let color = @p5.Color::lerp(rgb(3.0, 5.0, 17.0), rgb(19.0, 29.0, 62.0), t)
    sketch.fill(color)
    sketch.rect(0.0, t * 540.0, 960.0, 31.0)
  }
  sketch.fill(rgba(66.0, 92.0, 210.0, 30.0))
  sketch.circle(726.0, 122.0, 420.0)
  sketch.fill(rgba(23.0, 144.0, 189.0, 16.0))
  sketch.circle(238.0, 282.0, 320.0)
  for index in 0..<48 {
    let x = (index * 149 + 23) % 952
    let y = (index * 79 + 19) % 452
    let twinkle = 0.52 + @cmath.sin(time * 1.35 + index.to_double()) * 0.23
    let size = (index % 5).to_double() * 0.35 + 0.8
    sketch.fill(rgba(222.0, 237.0, 255.0, 55.0 + twinkle * 110.0))
    sketch.circle(x.to_double(), y.to_double(), size)
  }
  sketch.fill(rgba(255.0, 220.0, 164.0, 22.0))
  sketch.circle(116.0, 78.0, 64.0)
  sketch.fill(rgba(255.0, 243.0, 216.0, 210.0))
  sketch.circle(116.0, 78.0, 35.0)
  sketch.fill(rgba(22.0, 28.0, 48.0, 80.0))
  sketch.circle(130.0, 69.0, 25.0)
}

///|
fn brick_color(row : Int32, hits : Int32) -> (Double, Double, Double) {
  if hits > 1 {
    (174.0, 146.0, 255.0)
  } else {
    match row {
      0 => (255.0, 177.0, 108.0)
      1 => (255.0, 208.0, 116.0)
      2 => (102.0, 233.0, 218.0)
      _ => (106.0, 169.0, 255.0)
    }
  }
}

///|
fn draw_field(sketch : @p5.Sketch, game : @break.MeteorBreak) -> Unit {
  let field = @break.MeteorBreak::field()
  sketch.no_stroke()
  sketch.fill(rgba(4.0, 9.0, 23.0, 172.0))
  sketch.rect(
    field.x,
    field.y,
    field.width,
    field.height,
    tl=18.0,
    tr=18.0,
    br=18.0,
    bl=18.0,
  )
  sketch.no_fill()
  sketch.stroke(rgba(123.0, 189.0, 255.0, 62.0))
  sketch.stroke_weight(1.0)
  sketch.rect(
    field.x,
    field.y,
    field.width,
    field.height,
    tl=18.0,
    tr=18.0,
    br=18.0,
    bl=18.0,
  )
  // Faint orbital lanes keep the playfield from looking empty.
  for index in 0..<5 {
    sketch.no_stroke()
    sketch.fill(rgba(127.0, 169.0, 255.0, 19.0))
    sketch.rect(
      field.x + 18.0,
      196.0 + index.to_double() * 61.0,
      field.width - 36.0,
      1.0,
    )
  }
  sketch.no_stroke()
  for brick in game.bricks() {
    let (r, g, b) = brick_color(brick.row, brick.hits)
    sketch.fill(rgba(r, g, b, 23.0))
    sketch.rect(
      brick.x - 3.0,
      brick.y - 3.0,
      brick.width + 6.0,
      brick.height + 6.0,
      tl=9.0,
      tr=9.0,
      br=9.0,
      bl=9.0,
    )
    sketch.fill(rgba(r, g, b, 240.0))
    sketch.rect(
      brick.x,
      brick.y,
      brick.width,
      brick.height,
      tl=5.0,
      tr=5.0,
      br=5.0,
      bl=5.0,
    )
    sketch.fill(rgba(255.0, 255.0, 255.0, 44.0))
    sketch.rect(
      brick.x + 4.0,
      brick.y + 3.0,
      brick.width - 8.0,
      2.0,
      tl=2.0,
      tr=2.0,
      br=2.0,
      bl=2.0,
    )
    if brick.hits > 1 {
      sketch.fill(rgba(12.0, 15.0, 34.0, 155.0))
      sketch.circle(
        brick.x + brick.width / 2.0,
        brick.y + brick.height / 2.0,
        5.0,
      )
    }
  }
}

///|
fn draw_paddle_and_ball(sketch : @p5.Sketch, game : @break.MeteorBreak) -> Unit {
  let paddle = @break.MeteorBreak::paddle()
  let paddle_x = game.paddle_x() - paddle.width / 2.0
  sketch.no_stroke()
  sketch.fill(rgba(121.0, 230.0, 255, 28.0))
  sketch.rect(
    paddle_x - 9.0,
    paddle.y - 11.0,
    paddle.width + 18.0,
    paddle.height + 22.0,
    tl=20.0,
    tr=20.0,
    br=20.0,
    bl=20.0,
  )
  sketch.fill(rgba(121.0, 230.0, 255, 230.0))
  sketch.rect(
    paddle_x,
    paddle.y,
    paddle.width,
    paddle.height,
    tl=8.0,
    tr=8.0,
    br=8.0,
    bl=8.0,
  )
  sketch.fill(rgba(238.0, 252.0, 255.0, 210.0))
  sketch.rect(
    paddle_x + 9.0,
    paddle.y + 4.0,
    paddle.width - 18.0,
    3.0,
    tl=2.0,
    tr=2.0,
    br=2.0,
    bl=2.0,
  )
  let bx = game.ball_x()
  let by = game.ball_y()
  let vx = game.ball_vx()
  let vy = game.ball_vy()
  let speed = @cmath.hypot(vx, vy).max(0.001)
  sketch.fill(rgba(255.0, 181.0, 92.0, 26.0))
  sketch.circle(bx, by, 34.0)
  sketch.fill(rgba(255.0, 211.0, 128.0, 52.0))
  sketch.circle(bx, by, 21.0)
  sketch.fill(rgb(255.0, 235.0, 194.0))
  sketch.circle(bx, by, 13.0)
  sketch.fill(rgba(138.0, 82.0, 77.0, 175.0))
  sketch.circle(bx - 2.0, by - 1.0, 4.0)
  sketch.fill(rgba(196.0, 126.0, 88.0, 120.0))
  sketch.circle(bx + 3.0, by + 3.0, 2.2)
  if speed > 1.0 && !game.ball_attached() {
    let tail_x = bx - vx / speed * 22.0
    let tail_y = by - vy / speed * 22.0
    sketch.no_stroke()
    sketch.fill(rgba(255.0, 169.0, 90, 80.0))
    sketch.circle(tail_x, tail_y, 5.0)
    sketch.fill(rgba(255.0, 169.0, 90, 36.0))
    sketch.circle(tail_x - vx / speed * 10.0, tail_y - vy / speed * 10.0, 3.0)
  }
  for particle in game.particles().particles() {
    let alpha = @p5.constrain(
      particle.life / particle.max_life.max(0.001),
      0.0,
      1.0,
    )
    sketch.fill(rgba(255.0, 186.0, 102.0, alpha * 235.0))
    sketch.circle(particle.x, particle.y, particle.size * (0.5 + alpha))
  }
}

///|
fn draw_hud(sketch : @p5.Sketch, game : @break.MeteorBreak) -> Unit {
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(147.0, 190.0, 255.0, 185.0))
  sketch.text_font("system-ui")
  sketch.text_size(10.0)
  sketch.text("METEOR BREAK", 40.0, 22.0)
  sketch.fill(rgb(245.0, 250.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(32.0)
  sketch.text(game.score().to_string(), 39.0, 37.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(168.0, 195.0, 232.0, 185.0))
  sketch.text_size(10.0)
  sketch.text("WAVE " + game.wave().to_string(), 480.0, 24.0)
  sketch.fill(rgb(255.0, 222.0, 128.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(15.0)
  sketch.text("BEST " + game.best().to_string(), 480.0, 42.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(152.0, 187.0, 235.0, 170.0))
  sketch.text_size(10.0)
  sketch.text("LIVES", 922.0, 22.0)
  for index in 0..<3 {
    let lit = index < game.lives()
    sketch.fill(
      if lit {
        rgb(255.0, 215.0, 124.0)
      } else {
        rgba(87.0, 105.0, 139, 100.0)
      },
    )
    sketch.circle(
      880.0 + index.to_double() * 20.0,
      50.0,
      if lit {
        11.0
      } else {
        7.0
      },
    )
  }
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(168.0, 195.0, 232.0, 125.0))
  sketch.text_size(10.0)
  sketch.text("A / D 或拖动 · Space 发球 · R 重开", 40.0, 498.0)
}

///|
fn draw_ready(sketch : @p5.Sketch, game : @break.MeteorBreak) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(2.0, 6.0, 18.0, 158.0))
  sketch.rect(0.0, 86.0, 960.0, 454.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgb(242.0, 248.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(32.0)
  sketch.text("准备反弹", 480.0, 254.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(160.0, 203.0, 245.0, 230.0))
  sketch.text_size(13.0)
  sketch.text("拖动挡板 · 点击或 Space 发射陨石", 480.0, 304.0)
  let pulse = 0.55 + @cmath.sin(game.time() * 4.0) * 0.35
  sketch.fill(rgba(121.0, 230.0, 255, 220.0 * pulse))
  sketch.circle(480.0, 398.0, 5.0)
}

///|
fn draw_end_overlay(
  sketch : @p5.Sketch,
  title : String,
  subtitle : String,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(2.0, 6.0, 18.0, 192.0))
  sketch.rect(0.0, 0.0, 960.0, 540.0)
  sketch.fill(rgba(8.0, 18.0, 43.0, 248.0))
  sketch.rect(268.0, 208.0, 424.0, 142.0, tl=23.0, tr=23.0, br=23.0, bl=23.0)
  sketch.no_fill()
  sketch.stroke(rgba(121.0, 230.0, 255.0, 115.0))
  sketch.stroke_weight(1.0)
  sketch.rect(268.0, 208.0, 424.0, 142.0, tl=23.0, tr=23.0, br=23.0, bl=23.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgb(243.0, 249.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(30.0)
  sketch.text(title, 480.0, 238.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(176.0, 202.0, 237.0, 220.0))
  sketch.text_size(13.0)
  sketch.text(subtitle, 480.0, 280.0)
  sketch.fill(rgba(121.0, 230.0, 255.0, 230.0))
  sketch.text_size(12.0)
  sketch.text("点击 / Space / R 重开", 480.0, 315.0)
}

///|
fn paint_frame() -> Unit {
  toy_surface.begin_frame()
  draw_backdrop(toy_sketch, toy_game.time())
  toy_sketch.push()
  let shake = toy_game.camera().offset()
  toy_sketch.translate(shake.x, shake.y)
  draw_field(toy_sketch, toy_game)
  draw_paddle_and_ball(toy_sketch, toy_game)
  toy_sketch.pop()
  draw_hud(toy_sketch, toy_game)
  match toy_game.phase() {
    @break.Ready => draw_ready(toy_sketch, toy_game)
    @break.GameOver =>
      draw_end_overlay(
        toy_sketch,
        "陨石坠毁",
        "得分 " +
        toy_game.score().to_string() +
        "   波次 " +
        toy_game.wave().to_string(),
      )
    @break.Cleared =>
      draw_end_overlay(
        toy_sketch,
        "轨道清空",
        "得分 " +
        toy_game.score().to_string() +
        "   点击进入第 " +
        (toy_game.wave() + 1).to_string() +
        " 波",
      )
    @break.Playing => ()
  }
  if toy_game.flash() > 0.0 {
    toy_sketch.no_stroke()
    toy_sketch.fill(rgba(255.0, 108.0, 72.0, toy_game.flash() * 45.0))
    toy_sketch.rect(0.0, 0.0, 960.0, 540.0)
  }
  toy_surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  paint_frame()
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  let steps = toy_clock.steps(now_ms)
  for _ in 0..<steps {
    toy_game.update(toy_clock.step.step_seconds())
  }
  paint_frame()
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  if @break.apply_break_key(toy_game, code, down != 0) {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  let _ = y
  @break.apply_break_pointer(toy_game, x, true)
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  let _ = y
  toy_game.set_pointer(x)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  let _ = y
  @break.apply_break_pointer(toy_game, x, false)
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  toy_game.primary(false)
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  @break.clear_break_input(toy_game)
}
