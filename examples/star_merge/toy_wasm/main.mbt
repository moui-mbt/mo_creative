///|
let toy_surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_game : @merge.StarMerge = @merge.StarMerge::new(seed=0x2048)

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
let gesture : @merge.SwipeGesture = @merge.SwipeGesture::new()

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::new(r / 255.0, g / 255.0, b / 255.0, a / 255.0)
}

///|
fn rgb(r : Double, g : Double, b : Double) -> @p5.Color {
  rgba(r, g, b, 255.0)
}

///|
fn draw_stars(sketch : @p5.Sketch, time : Double) -> Unit {
  sketch.no_stroke()
  for index in 0..<44 {
    let x = (index * 137 + 31) % 930
    let y = (index * 83 + 17) % 315
    let size = (index % 4).to_double() * 0.55 + 0.8
    let twinkle = 0.55 + @cmath.sin(time * 1.4 + index.to_double()) * 0.25
    sketch.fill(rgba(205.0, 225.0, 255.0, 70.0 + twinkle * 80.0))
    sketch.circle(x.to_double(), y.to_double(), size)
  }
  sketch.fill(rgba(72.0, 118.0, 220.0, 18.0))
  sketch.circle(760.0, 76.0, 310.0)
  sketch.fill(rgba(255.0, 214.0, 148.0, 14.0))
  sketch.circle(154.0, 420.0, 250.0)
}

///|
fn draw_lunar_horizon(sketch : @p5.Sketch) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgb(14.0, 20.0, 38.0))
  sketch.rect(0.0, 456.0, 960.0, 84.0)
  sketch.fill(rgba(90.0, 104.0, 137.0, 90.0))
  sketch.ellipse(170.0, 466.0, 260.0, height=26.0)
  sketch.ellipse(756.0, 492.0, 340.0, height=34.0)
  sketch.fill(rgba(5.0, 8.0, 17.0, 150.0))
  sketch.ellipse(476.0, 535.0, 520.0, height=64.0)
}

///|
fn tile_color(level : Int32) -> (Double, Double, Double) {
  match level {
    1 => (80.0, 210.0, 255.0)
    2 => (112.0, 236.0, 208.0)
    3 => (255.0, 218.0, 115.0)
    4 => (255.0, 164.0, 105.0)
    5 => (255.0, 113.0, 142.0)
    6 => (190.0, 126.0, 255.0)
    7 => (112.0, 151.0, 255.0)
    8 => (255.0, 241.0, 170.0)
    _ => (255.0, 255.0, 255.0)
  }
}

///|
fn draw_tile(
  sketch : @p5.Sketch,
  level : Int32,
  x : Double,
  y : Double,
  size : Double,
  pulse : Double,
) -> Unit {
  if level <= 0 {
    sketch.no_stroke()
    sketch.fill(rgba(72.0, 91.0, 135.0, 72.0))
    sketch.rect(x, y, size, size, tl=12.0, tr=12.0, br=12.0, bl=12.0)
    sketch.no_fill()
    sketch.stroke(rgba(142.0, 180.0, 255.0, 32.0))
    sketch.stroke_weight(1.0)
    sketch.rect(x, y, size, size, tl=12.0, tr=12.0, br=12.0, bl=12.0)
    return
  }
  let (r, g, b) = tile_color(level)
  let glow = if level >= 6 { (level - 5).to_double().min(5.0) } else { 0.0 }
  sketch.no_stroke()
  if glow > 0.0 {
    sketch.fill(rgba(r, g, b, 20.0 + pulse * 35.0 + glow * 5.0))
    sketch.rect(
      x - 5.0,
      y - 5.0,
      size + 10.0,
      size + 10.0,
      tl=16.0,
      tr=16.0,
      br=16.0,
      bl=16.0,
    )
  }
  sketch.fill(rgba(r, g, b, 255.0))
  sketch.rect(x, y, size, size, tl=12.0, tr=12.0, br=12.0, bl=12.0)
  sketch.fill(rgba(255.0, 255.0, 255.0, 32.0))
  sketch.rect(x + 4.0, y + 4.0, size - 8.0, 2.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  sketch.fill(
    if level >= 7 {
      rgb(24.0, 28.0, 46.0)
    } else {
      rgb(5.0, 12.0, 28.0)
    },
  )
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(if @merge.tile_value(level) >= 1000 { 22.0 } else { 27.0 })
  sketch.text(
    @merge.tile_value(level).to_string(),
    x + size / 2.0,
    y + size / 2.0 + 1.0,
  )
}

///|
fn draw_board(
  sketch : @p5.Sketch,
  game : @merge.StarMerge,
  shake : @engine.Vec2,
) -> Unit {
  let board = game.board()
  let cell = 66.0
  let gap = 9.0
  let board_size = cell * 4.0 + gap * 3.0
  let origin_x = (960.0 - board_size) / 2.0
  let origin_y = 136.0
  sketch.push()
  sketch.translate(shake.x, shake.y)
  sketch.no_stroke()
  sketch.fill(rgba(9.0, 16.0, 36.0, 238.0))
  sketch.rect(
    origin_x - 19.0,
    origin_y - 19.0,
    board_size + 38.0,
    board_size + 38.0,
    tl=25.0,
    tr=25.0,
    br=25.0,
    bl=25.0,
  )
  sketch.no_fill()
  sketch.stroke(rgba(126.0, 183.0, 255.0, 55.0))
  sketch.stroke_weight(1.0)
  sketch.rect(
    origin_x - 19.0,
    origin_y - 19.0,
    board_size + 38.0,
    board_size + 38.0,
    tl=25.0,
    tr=25.0,
    br=25.0,
    bl=25.0,
  )
  let pulse = (1.0 + @cmath.sin(game.hint_time() * 2.3)) * 0.5
  for row in 0..<4 {
    for column in 0..<4 {
      draw_tile(
        sketch,
        board[row * 4 + column],
        origin_x + column.to_double() * (cell + gap),
        origin_y + row.to_double() * (cell + gap),
        cell,
        pulse,
      )
    }
  }
  sketch.pop()
  for particle in game.particles().particles() {
    let alpha = @p5.constrain(
      particle.life / particle.max_life.max(0.001),
      0.0,
      1.0,
    )
    sketch.fill(rgba(112.0, 245.0, 255.0, alpha * 220.0))
    sketch.circle(particle.x, particle.y, particle.size * (0.5 + alpha))
  }
}

///|
fn draw_hud(sketch : @p5.Sketch, game : @merge.StarMerge) -> Unit {
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(144.0, 190.0, 255.0, 190.0))
  sketch.text_font("system-ui")
  sketch.text_size(11.0)
  sketch.text("STAR MERGE", 42.0, 31.0)
  sketch.fill(rgb(244.0, 250.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(38.0)
  sketch.text(game.score().to_string(), 40.0, 47.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(144.0, 190.0, 255.0, 160.0))
  sketch.text_size(10.0)
  sketch.text("BEST", 916.0, 33.0)
  sketch.fill(rgb(255.0, 222.0, 128.0))
  sketch.text_size(25.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text(game.best().to_string(), 918.0, 48.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(182.0, 205.0, 236.0, 120.0))
  sketch.text_size(11.0)
  sketch.text("方向键 / WASD · 滑动 · R 重开", 42.0, 506.0)
  if game.last_gain() > 0 && game.flash() > 0.0 {
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
    sketch.fill(rgba(255.0, 230.0, 138.0, game.flash() * 420.0))
    sketch.text_size(17.0)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text("+" + game.last_gain().to_string(), 480.0, 105.0)
    sketch.text_style(@p5.TextStyle::Normal)
  }
}

///|
fn draw_game_over(sketch : @p5.Sketch, game : @merge.StarMerge) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(2.0, 6.0, 18.0, 188.0))
  sketch.rect(0.0, 0.0, 960.0, 540.0)
  sketch.fill(rgba(8.0, 18.0, 43.0, 248.0))
  sketch.rect(272.0, 206.0, 416.0, 146.0, tl=22.0, tr=22.0, br=22.0, bl=22.0)
  sketch.no_fill()
  sketch.stroke(rgba(121.0, 230.0, 255.0, 120.0))
  sketch.stroke_weight(1.0)
  sketch.rect(272.0, 206.0, 416.0, 146.0, tl=22.0, tr=22.0, br=22.0, bl=22.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgb(239.0, 247.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(30.0)
  sketch.text("星核已满", 480.0, 236.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(174.0, 201.0, 236.0, 220.0))
  sketch.text_size(13.0)
  sketch.text(
    "得分 " +
    game.score().to_string() +
    "   合并 " +
    game.merges().to_string(),
    480.0,
    279.0,
  )
  sketch.fill(rgba(121.0, 230.0, 255.0, 240.0))
  sketch.text_size(12.0)
  sketch.text("点击 / Enter / R 再来一局", 480.0, 314.0)
}

///|
fn paint_frame() -> Unit {
  toy_surface.begin_frame()
  draw_stars(toy_sketch, toy_game.time())
  draw_lunar_horizon(toy_sketch)
  draw_board(toy_sketch, toy_game, toy_game.camera().offset())
  draw_hud(toy_sketch, toy_game)
  if toy_game.phase() == @merge.GameOver {
    draw_game_over(toy_sketch, toy_game)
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
  match @merge.merge_input_for_key(code, down != 0) {
    Some(@merge.Direction(direction)) => {
      ignore(toy_game.shift(direction))
      1
    }
    Some(@merge.Primary) => {
      if down != 0 && toy_game.phase() == @merge.GameOver {
        toy_game.restart()
      }
      1
    }
    Some(@merge.Restart) =>
      if down != 0 {
        toy_game.restart()
        1
      } else {
        0
      }
    None => 0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  gesture.down(x, y)
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  gesture.drag(x, y)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  match gesture.up(x, y) {
    @merge.Tap => if toy_game.phase() == @merge.GameOver { toy_game.restart() }
    @merge.Swipe(dx, dy) => ignore(toy_game.handle_swipe(dx, dy))
    @merge.Cancelled => ()
  }
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  gesture.cancel()
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  gesture.cancel()
}
