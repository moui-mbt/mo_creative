///|
/// Seven-column, four-row hex battlefield. Player rows are warm and lower;
/// enemy rows are cool and upper. All geometry comes from the shared game
/// layout so paint and hit testing cannot drift.

///|
fn hex_vertices(
  sketch : @p5.Sketch,
  cx : Double,
  cy : Double,
  radius : Double,
) -> Unit {
  for index in 0..<6 {
    let angle = 0.5235988 + index.to_double() * 1.0471976
    sketch.vertex(
      cx + @cmath.cos(angle) * radius,
      cy + @cmath.sin(angle) * radius * 0.56,
    )
  }
}

///|
fn draw_hex_cell(
  sketch : @p5.Sketch,
  pos : Int32,
  fill_color : @p5.Color,
  stroke_color : @p5.Color,
  stroke_width : Double,
) -> Unit {
  let (cx, cy) = @game.board_center(pos)
  sketch.no_stroke()
  sketch.fill(rgba(0.0, 0.0, 0.0, 76.0))
  sketch.ellipse(cx, cy + 13.0, 80.0, height=30.0)
  sketch.fill(fill_color)
  sketch.stroke(stroke_color)
  sketch.stroke_weight(stroke_width)
  sketch.begin_shape()
  hex_vertices(sketch, cx, cy, @game.BOARD_HEX_RADIUS)
  sketch.end_shape(close=true)
}

///|
fn draw_element_glyph(sketch : @p5.Sketch, pos : Int32) -> Unit {
  let (cx, cy) = @game.board_center(pos)
  let glyphs = ["金", "木", "水", "火", "土"]
  let color = element_color(pos)
  sketch.no_stroke()
  sketch.fill(color.with_alpha(0.10))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(22.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text(glyphs[pos % 5], cx, cy + 2.0)
}

///|
fn draw_board_aura(sketch : @p5.Sketch, time : Double, reduced : Bool) -> Unit {
  let breath = if reduced {
    0.5
  } else {
    0.42 + @cmath.sin(time * 0.6).abs() * 0.34
  }
  sketch.no_stroke()
  sketch.fill(gold.with_alpha(0.05 * breath))
  sketch.ellipse(395.0, 382.0, 580.0, height=150.0)
  sketch.fill(qi.with_alpha(0.045 * breath))
  sketch.ellipse(395.0, 218.0, 580.0, height=150.0)
}

///|
pub fn draw_board(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  time : Double,
  reduced : Bool,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(6.0, 11.0, 16.0, 202.0))
  sketch.stroke(gold.with_alpha(0.18))
  sketch.stroke_weight(1.0)
  sketch.rect(
    @game.BOARD_X,
    @game.BOARD_Y,
    @game.BOARD_W,
    @game.BOARD_H,
    tl=22.0,
    tr=22.0,
    br=14.0,
    bl=14.0,
  )
  draw_board_aura(sketch, time, reduced)
  let hover = run.hover()
  let selected_pos = match run.selected_unit() {
    None => -1
    Some(unit) => unit.pos
  }
  for pos in 0..<@game.BOARD_CELLS {
    let row = pos / @game.BOARD_COLS
    let player = row >= 2
    let element = element_color(pos)
    let mut fill_color = if player {
      rgba(24.0, 32.0, 28.0, 232.0)
    } else {
      rgba(14.0, 24.0, 32.0, 232.0)
    }
    fill_color = fill_color.lerp(element.with_alpha(0.22), 0.20)
    let mut edge = gold.with_alpha(0.20)
    if hover == @game.BoardHit(pos) {
      fill_color = fill_color.lerp(qi.with_alpha(0.5), 0.35)
      edge = qi.with_alpha(0.72)
    }
    if pos == selected_pos {
      edge = cinnabar.with_alpha(0.88)
    }
    draw_hex_cell(
      sketch,
      pos,
      fill_color,
      edge,
      if pos == selected_pos {
        1.8
      } else {
        0.8
      },
    )
    draw_element_glyph(sketch, pos)
  }
  sketch.no_stroke()
  sketch.fill(rgba(196.0, 66.0, 52.0, 30.0))
  sketch.rect(20.0, 64.0, 750.0, 4.0, tl=2.0, tr=2.0)
  sketch.fill(rgba(96.0, 218.0, 202.0, 26.0))
  sketch.rect(20.0, 332.0, 750.0, 2.0)
  sketch.no_stroke()
  sketch.fill(paper_dim.with_alpha(0.55))
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("敌阵", 28.0, 72.0)
  sketch.text("我阵", 28.0, 344.0)
}

///|
pub fn draw_board_selection_hints(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  time : Double,
  _reduced : Bool,
) -> Unit {
  let mut preview_pos = -1
  match run.selection() {
    @game.BenchSelected(_) | @game.ItemSelected(_) =>
      match run.hover() {
        @game.BoardHit(pos) => preview_pos = pos
        _ => ()
      }
    _ => ()
  }
  if preview_pos >= 0 {
    let (cx, cy) = @game.board_center(preview_pos)
    sketch.no_fill()
    sketch.stroke(cinnabar.with_alpha(0.86))
    sketch.stroke_weight(2.0)
    sketch.circle(cx, cy, 34.0)
  }
  if run.time_stop_active() {
    sketch.no_fill()
    sketch.stroke(qi.with_alpha(0.55))
    sketch.stroke_weight(1.2)
    for pos in 14..<28 {
      let (x, y) = @game.board_center(pos)
      let radius = 10.0 + (time * 2.0 + @cmath.sin(pos.to_double())).abs() * 4.0
      sketch.circle(x, y, radius)
    }
  }
}
