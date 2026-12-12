///|
/// Presentation for Platformer Lab. All movement and level rules live in the
/// sibling `game` package; this package only paints state with p5.

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b, a~)
}

///|
fn rgb(r : Double, g : Double, b : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b)
}

///|
fn wrap(value : Double, span : Double) -> Double {
  let raw = value % span
  if raw < 0.0 {
    raw + span
  } else {
    raw
  }
}

///|
fn clamp01(value : Double) -> Double {
  value.max(0.0).min(1.0)
}

///|
fn draw_sky(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  let time = game.time()
  let camera = game.camera_x()
  sketch.no_stroke()
  for band in 0..<28 {
    let t = band.to_double() / 27.0
    let color = @p5.Color::lerp(rgb(4.0, 7.0, 18.0), rgb(17.0, 29.0, 58.0), t)
    sketch.fill(color)
    sketch.rect(0.0, t * 540.0, 960.0, 22.0)
  }
  // A slow aurora wash keeps the backdrop alive without hiding the level.
  for index in 0..<5 {
    let x = 80.0 + index.to_double() * 220.0 - wrap(camera * 0.04, 1100.0)
    let y = 136.0 + @cmath.sin(time * 0.35 + index.to_double()) * 34.0
    sketch.fill(rgba(74.0, 170.0, 255.0, 8.0 + index.to_double() * 2.0))
    sketch.circle(x, y, 280.0 + index.to_double() * 70.0)
  }
  for index in 0..<72 {
    let x = wrap(index.to_double() * 131.0 + 17.0 - camera * 0.12, 980.0)
    let y = 34.0 + (index * 47 % 300).to_double()
    let twinkle = 0.5 + @cmath.sin(time * 1.2 + index.to_double()) * 0.24
    let size = if index % 7 == 0 { 2.4 } else { 1.2 }
    sketch.fill(rgba(216.0, 235.0, 255.0, 36.0 + twinkle * 100.0))
    sketch.circle(x, y, size)
  }
  // Layered ridge silhouettes.
  let ridge_shift = wrap(camera * 0.16, 240.0)
  for index in 0..<12 {
    let x = index.to_double() * 120.0 - ridge_shift - 80.0
    sketch.fill(rgba(12.0, 24.0, 50.0, 220.0))
    sketch.triangle(x, 470.0, x + 100.0, 342.0, x + 210.0, 470.0)
    sketch.fill(rgba(23.0, 47.0, 88.0, 160.0))
    sketch.triangle(x + 72.0, 470.0, x + 152.0, 384.0, x + 248.0, 470.0)
  }
  sketch.fill(rgba(5.0, 10.0, 22.0, 230.0))
  sketch.rect(0.0, 470.0, 960.0, 70.0)
}

///|
fn draw_tile(
  sketch : @p5.Sketch,
  level : @game.Level,
  x : Int32,
  y : Int32,
) -> Unit {
  let px = x.to_double() * level.tile_size.to_double()
  let py = y.to_double() * level.tile_size.to_double()
  let size = level.tile_size.to_double()
  let top_exposed = !level.solid_at(x, y - 1)
  if y >= 15 {
    sketch.fill(rgba(12.0, 21.0, 40.0, 255.0))
    sketch.rect(px, py, size, size)
    sketch.fill(rgba(28.0, 42.0, 72.0, 255.0))
    sketch.rect(px + 1.0, py, size - 2.0, 4.0)
    sketch.fill(rgba(54.0, 78.0, 120.0, 70.0))
    sketch.rect(px + 6.0, py + 12.0, size - 12.0, 1.0)
    sketch.rect(px + 12.0, py + 20.0, size - 24.0, 1.0)
  } else {
    sketch.fill(rgba(14.0, 42.0, 77.0, 238.0))
    sketch.rect(
      px + 2.0,
      py + 5.0,
      size - 4.0,
      size - 9.0,
      tl=5.0,
      tr=5.0,
      br=5.0,
      bl=5.0,
    )
    sketch.fill(rgba(64.0, 172.0, 255.0, 235.0))
    sketch.rect(
      px + 2.0,
      py + 5.0,
      size - 4.0,
      5.0,
      tl=4.0,
      tr=4.0,
      br=0.0,
      bl=0.0,
    )
    sketch.fill(rgba(126.0, 224.0, 255.0, 55.0))
    sketch.rect(px + 8.0, py + 12.0, size - 16.0, 2.0)
    sketch.fill(rgba(4.0, 14.0, 28.0, 160.0))
    sketch.rect(px + 6.0, py + size - 9.0, size - 12.0, 2.0)
  }
  if top_exposed && y < 15 {
    sketch.fill(rgba(160.0, 241.0, 255.0, 70.0))
    sketch.rect(px + 5.0, py + 3.0, size - 10.0, 1.0)
  }
}

///|
fn draw_tiles(
  sketch : @p5.Sketch,
  level : @game.Level,
  camera : Double,
) -> Unit {
  let tile = level.tile_size.to_double()
  let first = (camera / tile).floor().to_int() - 1
  let last = ((camera + 960.0) / tile).ceil().to_int() + 1
  for y in 0..<level.height {
    for x in first..<last {
      if x >= 0 && x < level.width && level.solid_at(x, y) {
        draw_tile(sketch, level, x, y)
      }
    }
  }
}

///|
fn draw_coins(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  let time = game.time()
  for coin in game.coins() {
    if coin.collected {
      continue
    }
    let bob = @cmath.sin(time * 2.8 + coin.x * 0.013) * 4.0
    let x = coin.x
    let y = coin.y + bob
    sketch.no_stroke()
    sketch.fill(rgba(255.0, 205.0, 82.0, 28.0))
    sketch.circle(x, y, 44.0)
    sketch.fill(rgba(255.0, 220.0, 118.0, 46.0))
    sketch.circle(x, y, 27.0)
    sketch.push()
    sketch.translate(x, y)
    sketch.rotate(time * 2.2 + coin.x * 0.01)
    sketch.fill(rgba(255.0, 211.0, 97.0, 245.0))
    sketch.rect(-8.0, -8.0, 16.0, 16.0, tl=3.0, tr=3.0, br=3.0, bl=3.0)
    sketch.fill(rgba(255.0, 250.0, 214.0, 230.0))
    sketch.rect(-4.0, -4.0, 8.0, 8.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
    sketch.pop()
  }
}

///|
fn draw_goal(sketch : @p5.Sketch, level : @game.Level, time : Double) -> Unit {
  let x = level.goal_x
  let base = level.goal_y
  let pulse = 0.5 + @cmath.sin(time * 2.0) * 0.5
  sketch.no_stroke()
  sketch.fill(rgba(85.0, 240.0, 214.0, 18.0 + pulse * 20.0))
  sketch.circle(x + 24.0, base - 42.0, 150.0)
  sketch.fill(rgba(75.0, 220.0, 205.0, 42.0 + pulse * 22.0))
  sketch.circle(x + 24.0, base - 42.0, 92.0)
  sketch.fill(rgba(10.0, 40.0, 48.0, 245.0))
  sketch.rect(
    x + 4.0,
    base - 78.0,
    40.0,
    78.0,
    tl=19.0,
    tr=19.0,
    br=0.0,
    bl=0.0,
  )
  sketch.no_fill()
  sketch.stroke(rgba(130.0, 252.0, 226.0, 210.0))
  sketch.stroke_weight(2.0)
  sketch.rect(
    x + 4.0,
    base - 78.0,
    40.0,
    78.0,
    tl=19.0,
    tr=19.0,
    br=0.0,
    bl=0.0,
  )
  sketch.no_stroke()
  for index in 0..<6 {
    let offset = wrap(time * 26.0 + index.to_double() * 23.0, 70.0)
    sketch.fill(rgba(163.0, 255.0, 231.0, 110.0 - offset))
    sketch.circle(x + 8.0 + (index % 3).to_double() * 11.0, base - offset, 3.0)
  }
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(151.0, 255.0, 228.0, 190.0))
  sketch.text_font("monospace")
  sketch.text_size(9.0)
  sketch.text("EXIT", x + 24.0, base - 104.0)
}

///|
fn draw_player(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  let x = game.body_x()
  let y = game.body_y()
  let vy = game.body_vy()
  let jump = clamp01(game.jump_pulse())
  let land = clamp01(game.land_pulse())
  let air_stretch = clamp01(vy.abs() / 16.0)
  let sy = 1.0 + jump * 0.11 + air_stretch * 0.04 - land * 0.16
  let sx = 1.0 + land * 0.12 - jump * 0.04
  if game.on_ground() {
    sketch.no_stroke()
    sketch.fill(rgba(2.0, 8.0, 18.0, 120.0))
    sketch.ellipse(x, y + 2.0, 34.0 - land * 5.0, height=8.0)
  }
  sketch.push()
  sketch.translate(x, y)
  sketch.scale(sx, y=sy)
  // Soft body glow.
  sketch.no_stroke()
  sketch.fill(rgba(94.0, 218.0, 255.0, 20.0 + jump * 18.0))
  sketch.circle(0.0, -15.0, 62.0)
  sketch.fill(rgba(104.0, 234.0, 255.0, 52.0 + jump * 25.0))
  sketch.circle(0.0, -15.0, 38.0)
  // Capsule suit.
  sketch.fill(rgba(20.0, 35.0, 64.0, 255.0))
  sketch.rect(-11.0, -29.0, 22.0, 29.0, tl=8.0, tr=8.0, br=6.0, bl=6.0)
  sketch.fill(rgba(87.0, 221.0, 255.0, 245.0))
  sketch.rect(-9.0, -27.0, 18.0, 25.0, tl=7.0, tr=7.0, br=5.0, bl=5.0)
  sketch.fill(rgba(9.0, 23.0, 44.0, 245.0))
  sketch.rect(-7.0, -23.0, 14.0, 8.0, tl=4.0, tr=4.0, br=3.0, bl=3.0)
  let eye_shift = if game.facing() < 0 { -2.0 } else { 2.0 }
  sketch.fill(rgba(236.0, 255.0, 255.0, 245.0))
  sketch.rect(eye_shift - 2.0, -21.0, 4.0, 4.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  sketch.fill(rgba(9.0, 23.0, 44.0, 230.0))
  sketch.rect(-5.0, -6.0, 10.0, 3.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  // Antenna and little boots.
  sketch.fill(rgba(167.0, 255.0, 236.0, 220.0))
  sketch.rect(-1.0, -35.0, 2.0, 8.0)
  sketch.circle(0.0, -37.0, 5.0)
  sketch.fill(rgba(12.0, 26.0, 48.0, 255.0))
  sketch.rect(-9.0, -3.0, 7.0, 4.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  sketch.rect(2.0, -3.0, 7.0, 4.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  sketch.pop()
  // Coyote ring: visible only during the short grace window.
  if !game.on_ground() && game.coyote() > 0 {
    sketch.no_stroke()
    sketch.fill(
      rgba(255.0, 211.0, 97.0, 36.0 + game.coyote().to_double() * 8.0),
    )
    sketch.circle(x, y - 14.0, 48.0 + game.coyote().to_double() * 2.0)
  }
}

///|
fn draw_meter(
  sketch : @p5.Sketch,
  label : String,
  value : Int32,
  maximum : Int32,
  x : Double,
  y : Double,
) -> Unit {
  sketch.fill(rgba(166.0, 195.0, 232.0, 170.0))
  sketch.text_font("monospace")
  sketch.text_size(9.0)
  sketch.text(label, x, y)
  sketch.fill(rgba(29.0, 44.0, 72.0, 210.0))
  sketch.rect(x, y + 13.0, 92.0, 5.0, tl=3.0, tr=3.0, br=3.0, bl=3.0)
  let ratio = if maximum > 0 {
    value.to_double() / maximum.to_double()
  } else {
    0.0
  }
  sketch.fill(rgba(99.0, 230.0, 255.0, 230.0))
  sketch.rect(
    x,
    y + 13.0,
    92.0 * clamp01(ratio),
    5.0,
    tl=3.0,
    tr=3.0,
    br=3.0,
    bl=3.0,
  )
}

///|
fn draw_hud(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(118.0, 186.0, 255.0, 180.0))
  sketch.text_font("monospace")
  sketch.text_size(10.0)
  sketch.text("PLATFORMER LAB / MOTION KERNEL", 32.0, 20.0)
  sketch.fill(rgb(238.0, 248.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(24.0)
  sketch.text("NO TUNNELING", 31.0, 37.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(155.0, 204.0, 245.0, 190.0))
  sketch.text_size(10.0)
  sketch.text("SWEPT AABB · SUBPIXEL · 120 HZ", 32.0, 70.0)
  // Coin counter.
  sketch.fill(rgba(255.0, 211.0, 97.0, 240.0))
  sketch.circle(44.0, 110.0, 16.0)
  sketch.fill(rgba(255.0, 248.0, 208.0, 230.0))
  sketch.circle(44.0, 110.0, 8.0)
  sketch.fill(rgb(242.0, 249.0, 255.0))
  sketch.text_font("monospace")
  sketch.text_size(13.0)
  sketch.text(
    game.coins_collected().to_string() + " / " + game.coin_total().to_string(),
    58.0,
    103.0,
  )
  sketch.fill(rgba(153.0, 191.0, 230.0, 170.0))
  sketch.text_size(9.0)
  sketch.text("COINS", 58.0, 120.0)
  // Runtime counters.
  sketch.fill(rgba(157.0, 195.0, 235.0, 170.0))
  sketch.text_size(9.0)
  sketch.text("JUMPS", 32.0, 150.0)
  sketch.fill(rgb(230.0, 246.0, 255.0))
  sketch.text_size(13.0)
  sketch.text(game.jumps().to_string(), 32.0, 162.0)
  sketch.fill(rgba(157.0, 195.0, 235.0, 170.0))
  sketch.text_size(9.0)
  sketch.text("RESPAWNS", 113.0, 150.0)
  sketch.fill(rgb(230.0, 246.0, 255.0))
  sketch.text_size(13.0)
  sketch.text(game.respawns().to_string(), 113.0, 162.0)
  // Kernel state meters, right aligned.
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  draw_meter(sketch, "COYOTE", game.coyote(), 7, 868.0, 22.0)
  draw_meter(sketch, "BUFFER", game.buffer(), 7, 868.0, 52.0)
  sketch.fill(
    if game.on_ground() {
      rgba(110.0, 242.0, 192.0, 230.0)
    } else {
      rgba(255.0, 205.0, 96.0, 220.0)
    },
  )
  sketch.text_size(10.0)
  sketch.text(
    if game.on_ground() {
      "GROUNDED"
    } else {
      "AIRBORNE"
    },
    928.0,
    88.0,
  )
  // Bottom hint strip.
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(145.0, 184.0, 226.0, 150.0))
  sketch.text_size(9.0)
  sketch.text("A / D  MOVE      SPACE / W  JUMP      R  RESTART", 32.0, 509.0)
}

///|
fn draw_win(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(2.0, 7.0, 18.0, 185.0))
  sketch.rect(0.0, 0.0, 960.0, 540.0)
  sketch.fill(rgba(9.0, 22.0, 45.0, 248.0))
  sketch.rect(268.0, 186.0, 424.0, 176.0, tl=22.0, tr=22.0, br=22.0, bl=22.0)
  sketch.no_fill()
  sketch.stroke(rgba(115.0, 255.0, 221.0, 130.0))
  sketch.stroke_weight(1.0)
  sketch.rect(268.0, 186.0, 424.0, 176.0, tl=22.0, tr=22.0, br=22.0, bl=22.0)
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.fill(rgb(232.0, 255.0, 249.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(28.0)
  sketch.text("VAULT REACHED", 480.0, 218.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(rgba(158.0, 214.0, 224.0, 225.0))
  sketch.text_font("monospace")
  sketch.text_size(11.0)
  sketch.text(
    "COINS " +
    game.coins_collected().to_string() +
    " / " +
    game.coin_total().to_string(),
    480.0,
    263.0,
  )
  sketch.text(
    "JUMPS " +
    game.jumps().to_string() +
    "   RESPAWNS " +
    game.respawns().to_string(),
    480.0,
    284.0,
  )
  sketch.fill(rgba(128.0, 255.0, 225.0, 220.0))
  sketch.text_size(11.0)
  sketch.text("R / TAP CENTER TO RUN AGAIN", 480.0, 325.0)
}

///|
pub fn paint(sketch : @p5.Sketch, game : @game.PlatformerGame) -> Unit {
  let level = game.level()
  draw_sky(sketch, game)
  sketch.push()
  sketch.translate(-game.camera_x(), 0.0)
  draw_tiles(sketch, level, game.camera_x())
  draw_coins(sketch, game)
  draw_goal(sketch, level, game.time())
  draw_player(sketch, game)
  sketch.pop()
  draw_hud(sketch, game)
  if game.phase() == @game.PlatformerPhase::Won {
    draw_win(sketch, game)
  }
}
