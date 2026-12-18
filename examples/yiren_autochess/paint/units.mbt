///|
/// Upright seal-tablet pieces. Character identity is a large glyph, a faction
/// ring, a role mark, stars, HP bar, and an energy arc.

///|
fn draw_star_pips(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  star : Int32,
  size : Double,
) -> Unit {
  let count = star.max(1).min(3)
  sketch.no_stroke()
  for index in 0..<count {
    sketch.fill(if star >= 3 { cinnabar } else { gold })
    let offset = (index.to_double() - (count.to_double() - 1.0) / 2.0) *
      size *
      1.35
    sketch.push()
    sketch.translate(x + offset, y)
    sketch.rotate(0.785398)
    sketch.rect(-size / 2.0, -size / 2.0, size, size)
    sketch.pop()
  }
}

///|
fn draw_hp_bar(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  width : Double,
  ratio : Double,
  shield_ratio : Double,
  color : @p5.Color,
  low_blink : Bool,
) -> Unit {
  let clamped = ratio.max(0.0).min(1.0)
  sketch.no_stroke()
  sketch.fill(rgba(0.0, 0.0, 0.0, 170.0))
  sketch.rect(x - width / 2.0, y, width, 5.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
  let bar_color = if low_blink && clamped < 0.28 {
    blood.lerp(paper, 0.4)
  } else {
    color
  }
  sketch.fill(bar_color)
  sketch.rect(
    x - width / 2.0,
    y,
    width * clamped,
    5.0,
    tl=2.0,
    tr=2.0,
    br=2.0,
    bl=2.0,
  )
  if shield_ratio > 0.0 {
    sketch.fill(paper.with_alpha(0.72))
    sketch.rect(
      x - width / 2.0,
      y - 2.0,
      width * shield_ratio.max(0.0).min(1.0),
      2.0,
      tl=1.0,
      tr=1.0,
      br=1.0,
      bl=1.0,
    )
  }
}

///|
fn draw_energy_arc(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  radius : Double,
  energy : Double,
  color : @p5.Color,
) -> Unit {
  let ratio = (energy / 100.0).max(0.0).min(1.0)
  if ratio <= 0.0 {
    return
  }
  sketch.no_fill()
  sketch.stroke(rgba(0.0, 0.0, 0.0, 100.0))
  sketch.stroke_weight(3.4)
  sketch.arc(x, y, radius, radius, -1.5708, 4.7123)
  sketch.stroke(color.with_alpha(0.9))
  sketch.stroke_weight(2.2)
  sketch.arc(x, y, radius, radius, -1.5708, -1.5708 + 6.28318 * ratio)
}

///|
fn draw_home_marker(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  size : Double,
  time : Double,
  reduced : Bool,
) -> Unit {
  let pulse = if reduced { 1.0 } else { 1.0 + @cmath.sin(time * 2.0) * 0.04 }
  sketch.no_fill()
  sketch.stroke(gold.with_alpha(0.78))
  sketch.stroke_weight(1.4)
  sketch.circle(x, y + 13.0, size * 0.56 * pulse)
  sketch.stroke(gold.with_alpha(0.26))
  sketch.stroke_weight(1.0)
  sketch.circle(x, y + 13.0, size * 0.72 * pulse)
}

///|
fn draw_token(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  glyph : String,
  faction : @game.Faction,
  role : @game.Role,
  star : Int32,
  hp_ratio : Double,
  shield_ratio : Double,
  energy : Double,
  size : Double,
  dim : Bool,
  highlighted : Bool,
) -> Unit {
  let faction_color_value = faction_color(faction)
  sketch.push()
  sketch.translate(x, y)
  sketch.scale(size / 52.0)
  sketch.no_stroke()
  sketch.fill(rgba(0.0, 0.0, 0.0, 110.0))
  sketch.ellipse(0.0, 15.0, 62.0, height=20.0)
  sketch.fill(
    if dim {
      rgba(28.0, 30.0, 34.0, 200.0)
    } else {
      rgba(18.0, 22.0, 28.0, 240.0)
    },
  )
  sketch.stroke(faction_color_value.with_alpha(if dim { 0.30 } else { 0.9 }))
  sketch.stroke_weight(2.2)
  sketch.circle(0.0, 2.0, 26.0)
  sketch.fill(faction_color_value.with_alpha(if dim { 0.10 } else { 0.18 }))
  sketch.circle(0.0, 2.0, 22.0)
  sketch.no_stroke()
  sketch.fill(rgba(6.0, 9.0, 13.0, 140.0))
  sketch.rect(-17.0, -34.0, 34.0, 28.0, tl=8.0, tr=8.0, br=3.0, bl=3.0)
  sketch.fill(
    if highlighted {
      paper
    } else {
      paper.with_alpha(if dim { 0.48 } else { 0.96 })
    },
  )
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(32.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text(glyph, 0.0, -20.0)
  sketch.fill(faction_color_value.with_alpha(if dim { 0.45 } else { 1.0 }))
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(11.0)
  sketch.text(role_symbol(role), 16.0, 12.0)
  draw_star_pips(sketch, 0.0, 34.0, star, 4.8)
  draw_hp_bar(
    sketch,
    0.0,
    -45.0,
    46.0,
    hp_ratio,
    shield_ratio,
    faction_color_value,
    !dim,
  )
  draw_energy_arc(sketch, 0.0, 2.0, 30.0, energy, qi)
  if highlighted {
    sketch.no_fill()
    sketch.stroke(cinnabar.with_alpha(0.92))
    sketch.stroke_weight(2.0)
    sketch.circle(0.0, 2.0, 36.0 + size * 0.03)
  }
  sketch.pop()
}

///|
fn draw_status_marks(
  sketch : @p5.Sketch,
  unit : @game.CombatUnit,
  tick : Int32,
  x : Double,
  y : Double,
) -> Unit {
  let mut offset = 0.0
  let marks : Array[String] = []
  if tick < unit.stun_until {
    marks.push("定")
  }
  if tick < unit.slow_until {
    marks.push("迟")
  }
  if tick < unit.burn_until {
    marks.push("灼")
  }
  sketch.no_stroke()
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::VCenter)
  for mark in marks {
    sketch.fill(if mark == "灼" { blood } else { gold })
    sketch.text(mark, x + 30.0, y - 30.0 + offset)
    offset = offset + 11.0
  }
}

///|
fn combat_depth_scale(pos : Int32) -> Double {
  0.86 + @game.pos_row(pos).to_double() * 0.075
}

///|
fn draw_combat_ground(
  sketch : @p5.Sketch,
  unit : @game.CombatUnit,
  state : @game.CombatState,
  x : Double,
  y : Double,
  time : Double,
  reduced : Bool,
) -> Unit {
  let scale = combat_depth_scale(unit.pos)
  sketch.no_stroke()
  sketch.fill(rgba(0.0, 0.0, 0.0, 118.0))
  sketch.ellipse(x, y + 16.0, 68.0 * scale, height=19.0 * scale)
  sketch.no_fill()
  sketch.stroke(
    if unit.team == 0 {
      gold.with_alpha(0.26)
    } else {
      cinnabar.with_alpha(0.18)
    },
  )
  sketch.stroke_weight(1.0)
  sketch.circle(x, y + 15.0, 25.0 * scale)
  if state.round == 12 && unit.team == 1 {
    let pulse = if reduced { 1.0 } else { 1.0 + @cmath.sin(time * 2.1) * 0.05 }
    sketch.stroke(cinnabar.with_alpha(0.42))
    sketch.stroke_weight(1.6)
    sketch.circle(x, y + 12.0, 39.0 * scale * pulse)
    sketch.stroke(gold.with_alpha(0.28))
    sketch.stroke_weight(1.0)
    sketch.circle(x, y + 12.0, 51.0 * scale * pulse)
  }
}

///|
pub fn draw_planning_units(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  time : Double,
  reduced : Bool,
) -> Unit {
  let opponent = @game.opponent_def(run.round())
  for unit in run.enemy_preview() {
    if unit.pos >= 0 {
      let def = @game.unit_def(unit.unit_id)
      let (x, y) = @game.board_center(unit.pos)
      if @game.unit_on_home_cell(unit.unit_id, unit.pos) {
        draw_home_marker(sketch, x, y - 10.0, 42.0, time, reduced)
      }
      draw_token(
        sketch,
        x,
        y - 10.0,
        def.glyph,
        def.faction,
        def.role,
        unit.star,
        0.92,
        0.0,
        20.0,
        42.0,
        true,
        false,
      )
    }
  }
  let selected_uid = match run.selected_unit() {
    None => -1
    Some(unit) => unit.uid
  }
  let breath = if reduced { 0.0 } else { @cmath.sin(time * 1.8) * 1.5 }
  for unit in run.board() {
    if unit.pos >= 0 {
      let def = @game.unit_def(unit.unit_id)
      let (x, y) = @game.board_center(unit.pos)
      draw_token(
        sketch,
        x,
        y - 10.0 + breath,
        def.glyph,
        def.faction,
        def.role,
        unit.star,
        1.0,
        0.0,
        (def.start_energy + 18.0).min(100.0),
        52.0,
        false,
        unit.uid == selected_uid || run.hover() == @game.BoardHit(unit.pos),
      )
    }
  }
  sketch.no_stroke()
  sketch.fill(rgba(166.0, 160.0, 146.0, 150.0))
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Bottom)
  sketch.text(opponent.trait_text, 395.0, 92.0)
  let drag = run.drag()
  if drag.active && drag.moved {
    let target = @game.board_hit(drag.x, drag.y)
    if target >= 0 {
      let (tx, ty) = @game.board_center(target)
      sketch.no_fill()
      sketch.stroke(cinnabar.with_alpha(0.8))
      sketch.stroke_weight(3.0)
      sketch.circle(tx, ty, 44.0)
      sketch.stroke(gold.with_alpha(0.5))
      sketch.stroke_weight(1.0)
      sketch.circle(tx, ty, 50.0)
    }
    match run.owned_unit(drag.uid) {
      Some(unit) => {
        let def = @game.unit_def(unit.unit_id)
        draw_token(
          sketch,
          drag.x,
          drag.y,
          def.glyph,
          def.faction,
          def.role,
          unit.star,
          1.0,
          0.0,
          50.0,
          56.0,
          false,
          true,
        )
      }
      None => ()
    }
  }
}

///|
pub fn draw_bench(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  time : Double,
  reduced : Bool,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(10.0, 16.0, 22.0, 214.0))
  sketch.stroke(gold.with_alpha(0.18))
  sketch.stroke_weight(1.0)
  sketch.rect(16.0, 528.0, 758.0, 62.0, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  for index in 0..<@game.BENCH_SIZE {
    let rect = @game.bench_rect(index)
    let hover = run.hover() == @game.BenchHit(index)
    sketch.no_stroke()
    sketch.fill(
      if hover {
        rgba(96.0, 218.0, 202.0, 56.0)
      } else {
        rgba(24.0, 32.0, 40.0, 180.0)
      },
    )
    sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=5.0, tr=5.0, br=5.0, bl=5.0)
    sketch.no_fill()
    sketch.stroke(gold.with_alpha(if hover { 0.48 } else { 0.16 }))
    sketch.stroke_weight(1.0)
    sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=5.0, tr=5.0, br=5.0, bl=5.0)
  }
  for index in 0..<run.bench().length() {
    let unit = run.bench()[index]
    let def = @game.unit_def(unit.unit_id)
    let rect = @game.bench_rect(index)
    let highlighted = match run.selection() {
      @game.BenchSelected(selected) => selected == index
      _ => false
    }
    sketch.no_stroke()
    sketch.fill(faction_color(def.faction).with_alpha(0.20))
    sketch.rect(
      rect.x + 4.0,
      rect.y + 4.0,
      rect.w - 8.0,
      rect.h - 8.0,
      tl=4.0,
      tr=4.0,
      br=4.0,
      bl=4.0,
    )
    sketch.fill(paper)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(20.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(def.glyph, rect.x + rect.w / 2.0, rect.y + rect.h / 2.0 - 3.0)
    draw_star_pips(
      sketch,
      rect.x + rect.w / 2.0,
      rect.y + rect.h - 9.0,
      unit.star,
      3.2,
    )
    if unit.items.length() > 0 {
      sketch.fill(gold)
      sketch.text_size(12.0)
      sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
      sketch.text(
        "\{unit.items.length()}器",
        rect.x + rect.w - 5.0,
        rect.y + 4.0,
      )
    }
    if highlighted {
      sketch.no_fill()
      sketch.stroke(cinnabar.with_alpha(0.9))
      sketch.stroke_weight(2.0)
      sketch.rect(
        rect.x,
        rect.y,
        rect.w,
        rect.h,
        tl=5.0,
        tr=5.0,
        br=5.0,
        bl=5.0,
      )
    }
  }
  let _ = reduced
  let _ = time
}

///|
pub fn draw_combat_units(
  sketch : @p5.Sketch,
  _run : @game.YirenRun,
  state : @game.CombatState,
  time : Double,
  reduced : Bool,
) -> Unit {
  for unit in state.units {
    let (x, y) = @game.board_center(unit.pos)
    if unit.alive {
      draw_combat_ground(sketch, unit, state, x, y - 10.0, time, reduced)
    }
  }
  for row in 0..<@game.BOARD_ROWS {
    for unit in state.units {
      if !unit.alive || @game.pos_row(unit.pos) != row {
        continue
      }
      let (x, y) = @game.board_center(unit.pos)
      let def = @game.unit_def(unit.unit_id)
      if unit.home_element {
        draw_home_marker(
          sketch,
          x,
          y - 10.0,
          48.0 * combat_depth_scale(unit.pos),
          time,
          reduced,
        )
      }
      let low = unit.hp / unit.max_hp <= 0.28
      let breathing = if reduced {
        0.0
      } else {
        @cmath.sin(time * 2.2 + unit.uid.to_double())
      }
      let scale = combat_depth_scale(unit.pos)
      draw_token(
        sketch,
        x,
        y - 10.0 + breathing,
        unit.glyph,
        def.faction,
        def.role,
        unit.star,
        unit.hp / unit.max_hp,
        unit.shield / unit.max_hp,
        unit.energy,
        if unit.team == 0 {
          52.0 * scale
        } else {
          48.0 * scale
        },
        false,
        low && !reduced && state.tick / 5 % 2 == 0,
      )
      draw_status_marks(
        sketch,
        unit,
        state.tick,
        x + (scale - 1.0) * 24.0,
        y - 10.0 + (scale - 1.0) * 18.0,
      )
    }
  }
}
