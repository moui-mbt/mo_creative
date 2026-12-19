///|
let toy_surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_game : @snake.MoonSnake = @snake.MoonSnake::new(seed=0x5A4B)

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
let gesture : @snake.SwipeGesture = @snake.SwipeGesture::new()

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::new(r / 255.0, g / 255.0, b / 255.0, a / 255.0)
}

///|
fn rgb(r : Double, g : Double, b : Double) -> @p5.Color {
  rgba(r, g, b, 255.0)
}

///|
const BOARD_X : Double = 144.0

///|
const BOARD_Y : Double = 112.0

///|
const CELL_W : Double = 28.0

///|
const CELL_H : Double = 25.0

///|
fn draw_backdrop(sketch : @p5.Sketch, time : Double) -> Unit {
  sketch.no_stroke()
  for index in 0..<42 {
    let x = (index * 151 + 29) % 938
    let y = (index * 89 + 23) % 512
    let twinkle = 0.55 + @cmath.sin(time * 1.5 + index.to_double()) * 0.24
    sketch.fill(rgba(205.0, 230.0, 255.0, 50.0 + twinkle * 105.0))
    sketch.circle(
      x.to_double(),
      y.to_double(),
      (index % 4).to_double() * 0.35 + 0.8,
    )
  }
  sketch.fill(rgba(54.0, 95.0, 203.0, 25.0))
  sketch.circle(756.0, 114.0, 360.0)
  sketch.fill(rgba(25.0, 144.0, 176.0, 17.0))
  sketch.circle(222.0, 388.0, 290.0)
  sketch.fill(rgba(255.0, 209.0, 145.0, 14.0))
  sketch.circle(98.0, 92.0, 128.0)
  sketch.fill(rgba(255.0, 240.0, 207.0, 188.0))
  sketch.circle(96.0, 90.0, 44.0)
  sketch.fill(rgba(26.0, 31.0, 53.0, 92.0))
  sketch.circle(111.0, 79.0, 30.0)
}

///|
fn draw_board(sketch : @p5.Sketch, game : @snake.MoonSnake) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(5.0, 11.0, 27.0, 228.0))
  sketch.rect(
    BOARD_X - 15.0,
    BOARD_Y - 15.0,
    702.0,
    430.0,
    tl=24.0,
    tr=24.0,
    br=24.0,
    bl=24.0,
  )
  sketch.no_fill()
  sketch.stroke(rgba(128.0, 188.0, 255.0, 55.0))
  sketch.stroke_weight(1.0)
  sketch.rect(
    BOARD_X - 15.0,
    BOARD_Y - 15.0,
    702.0,
    430.0,
    tl=24.0,
    tr=24.0,
    br=24.0,
    bl=24.0,
  )
  sketch.no_stroke()
  for row in 0..<@snake.GRID_ROWS {
    for column in 0..<@snake.GRID_COLUMNS {
      let x = BOARD_X + column.to_double() * CELL_W
      let y = BOARD_Y + row.to_double() * CELL_H
      sketch.fill(rgba(135.0, 171.0, 224.0, 38.0))
      sketch.circle(x + CELL_W / 2.0, y + CELL_H / 2.0, 1.5)
    }
  }
  let food = game.food()
  let food_x = BOARD_X + food.x.to_double() * CELL_W + CELL_W / 2.0
  let food_y = BOARD_Y + food.y.to_double() * CELL_H + CELL_H / 2.0
  let pulse = 0.58 + @cmath.sin(game.time() * 4.2) * 0.28
  let food_color = if food.golden {
    (255.0, 216.0, 112.0)
  } else {
    (112.0, 242.0, 224.0)
  }
  let (fr, fg, fb) = food_color
  sketch.fill(rgba(fr, fg, fb, 34.0 * pulse))
  sketch.circle(food_x, food_y, if food.golden { 30.0 } else { 22.0 })
  sketch.fill(rgba(fr, fg, fb, 242.0))
  sketch.circle(food_x, food_y, if food.golden { 11.0 } else { 8.0 })
  sketch.fill(rgba(255.0, 255.0, 255.0, 155.0))
  sketch.circle(food_x - 2.0, food_y - 2.0, 2.6)
  let body = game.body()
  let mut index = (body.length() - 1).max(0)
  while index >= 0 {
    let cell = body[index]
    let x = BOARD_X + cell.x.to_double() * CELL_W + 2.0
    let y = BOARD_Y + cell.y.to_double() * CELL_H + 2.0
    let t = if body.length() > 1 {
      index.to_double() / (body.length() - 1).to_double()
    } else {
      0.0
    }
    let r = @p5.lerp(112.0, 58.0, t)
    let g = @p5.lerp(244.0, 174.0, t)
    let b = @p5.lerp(255.0, 232.0, t)
    sketch.fill(rgba(r, g, b, 235.0 - t * 65.0))
    sketch.rect(
      x,
      y,
      CELL_W - 4.0,
      CELL_H - 4.0,
      tl=8.0,
      tr=8.0,
      br=8.0,
      bl=8.0,
    )
    if index == 0 {
      sketch.fill(rgba(240.0, 255.0, 255.0, 245.0))
      sketch.circle(x + CELL_W * 0.28, y + CELL_H * 0.34, 3.4)
      sketch.circle(x + CELL_W * 0.72, y + CELL_H * 0.34, 3.4)
      sketch.fill(rgba(11.0, 30.0, 46.0, 230.0))
      sketch.circle(x + CELL_W * 0.31, y + CELL_H * 0.34, 1.5)
      sketch.circle(x + CELL_W * 0.69, y + CELL_H * 0.34, 1.5)
    }
    index = index - 1
  }
  for particle in game.particles().particles() {
    let alpha = @p5.constrain(
      particle.life / particle.max_life.max(0.001),
      0.0,
      1.0,
    )
    let px = BOARD_X + particle.x * CELL_W + CELL_W / 2.0
    let py = BOARD_Y + particle.y * CELL_H + CELL_H / 2.0
    sketch.fill(rgba(255.0, 223.0, 130.0, alpha * 230.0))
    sketch.circle(px, py, particle.size * (0.5 + alpha))
  }
}

///|
fn draw_hud(sketch : @p5.Sketch, game : @snake.MoonSnake) -> Unit {
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(147.0, 190.0, 255.0, 180.0))
  sketch.text_font("system-ui")
  sketch.text_size(10.0)
  sketch.text("MOON SNAKE", 42.0, 28.0)
  sketch.fill(rgb(242.0, 250.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(36.0)
  sketch.text(game.score().to_string(), 40.0, 44.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(145.0, 190.0, 255.0, 165.0))
  sketch.text_size(10.0)
  sketch.text("BEST", 916.0, 30.0)
  sketch.fill(rgb(255.0, 221.0, 126.0))
  sketch.text_size(24.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text(game.best().to_string(), 918.0, 45.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(174.0, 203.0, 240.0, 140.0))
  sketch.text_size(10.0)
  sketch.text("补给 " + game.foods().to_string(), 916.0, 79.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(174.0, 203.0, 240.0, 125.0))
  sketch.text_size(10.0)
  sketch.text("方向键 / WASD · 滑动转向 · R 重开", 42.0, 508.0)
  if game.last_gain() > 0 && game.flash() > 0.0 {
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
    sketch.fill(rgba(255.0, 226.0, 134.0, game.flash() * 360.0))
    sketch.text_size(16.0)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text("+" + game.last_gain().to_string(), 480.0, 84.0)
    sketch.text_style(@p5.TextStyle::Normal)
  }
}

///|
fn draw_game_over(sketch : @p5.Sketch, game : @snake.MoonSnake) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(2.0, 6.0, 18.0, 186.0))
  sketch.rect(0.0, 0.0, 960.0, 540.0)
  sketch.fill(rgba(8.0, 18.0, 43.0, 248.0))
  sketch.rect(280.0, 209.0, 400.0, 142.0, tl=23.0, tr=23.0, br=23.0, bl=23.0)
  sketch.no_fill()
  sketch.stroke(rgba(121.0, 230.0, 255.0, 115.0))
  sketch.stroke_weight(1.0)
  sketch.rect(280.0, 209.0, 400.0, 142.0, tl=23.0, tr=23.0, br=23.0, bl=23.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgb(242.0, 249.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(29.0)
  sketch.text("月壤吞没了信号", 480.0, 238.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(175.0, 202.0, 238.0, 220.0))
  sketch.text_size(13.0)
  sketch.text(
    "得分 " +
    game.score().to_string() +
    "   补给 " +
    game.foods().to_string(),
    480.0,
    279.0,
  )
  sketch.fill(rgba(121.0, 230.0, 255.0, 230.0))
  sketch.text_size(12.0)
  sketch.text("点击 / Enter / R 再来一次", 480.0, 315.0)
}

///|
fn paint_frame() -> Unit {
  toy_surface.begin_frame()
  draw_backdrop(toy_sketch, toy_game.time())
  toy_sketch.push()
  let shake = toy_game.camera().offset()
  toy_sketch.translate(shake.x, shake.y)
  draw_board(toy_sketch, toy_game)
  toy_sketch.pop()
  draw_hud(toy_sketch, toy_game)
  if toy_game.phase() == @snake.GameOver {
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
  match @snake.snake_input_for_key(code, down != 0) {
    Some(@snake.Direction(direction)) => {
      ignore(toy_game.turn(direction))
      1
    }
    Some(@snake.Primary) => {
      toy_game.primary(down != 0)
      1
    }
    Some(@snake.Restart) =>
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
    @snake.Tap => toy_game.primary(true)
    @snake.Swipe(dx, dy) => ignore(toy_game.handle_swipe(dx, dy))
    @snake.Cancelled => ()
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
