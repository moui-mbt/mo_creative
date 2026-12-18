///|
/// Combat effects are derived from the renderer-neutral event log. Nothing
/// here feeds back into game rules, and every effect has a hard cap.

///|
fn hash01(a : Int32, b : Int32) -> Double {
  let mut value = (a * 73856093) ^ (b * 19349663) ^ 0x2F1B3C5
  value = value ^ (value >> 13)
  value = value * 1274126177
  value = value ^ (value >> 16)
  (value.abs() % 1000).to_double() / 1000.0
}

///|
fn unit_pos_by_uid(state : @game.CombatState, uid : Int32) -> Int32 {
  for unit in state.units {
    if unit.uid == uid {
      return unit.pos
    }
  }
  -1
}

///|
pub fn shake_offset(
  state : @game.CombatState,
  reduced : Bool,
) -> (Double, Double) {
  if reduced || state.done {
    return (0.0, 0.0)
  }
  let mut strength = 0.0
  let mut count = 0
  for event in state.events {
    if count >= 8 {
      break
    }
    if state.tick - event.tick <= 6 && event.amount >= 0.0 {
      match event.kind {
        @game.Damage => {
          strength = strength + 0.9
          count = count + 1
        }
        @game.Skill => {
          strength = strength + 1.8
          count = count + 1
        }
        @game.Death => {
          strength = strength + 3.0
          count = count + 1
        }
        _ => ()
      }
    }
  }
  if strength <= 0.0 {
    return (0.0, 0.0)
  }
  let phase = state.tick.to_double() * 1.7
  let x = @cmath.sin(phase) * strength.min(3.4)
  let y = (phase * 1.31).abs() * strength.min(2.6)
  (x, y)
}

///|
fn draw_ink_petal(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  radius : Double,
  color : @p5.Color,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(color)
  sketch.ellipse(x, y, radius.max(1.0), height=radius.max(1.0) * 0.42)
}

///|
fn draw_damage_number(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  amount : Double,
  age : Double,
  color : @p5.Color,
) -> Unit {
  let alpha = (1.0 - age / 24.0).max(0.0) * 230.0
  sketch.no_stroke()
  sketch.fill(color.with_alpha(alpha / 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(15.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Bottom)
  let text = if amount >= 0.0 { "-\{amount.round().to_int()}" } else { "暴" }
  sketch.text(text, x, y - 22.0 - age * 0.8)
}

///|
fn draw_qi_dart(
  sketch : @p5.Sketch,
  sx : Double,
  sy : Double,
  tx : Double,
  ty : Double,
  progress : Double,
  color : @p5.Color,
) -> Unit {
  let clamped = progress.max(0.0).min(1.0)
  let arc = @cmath.sin(clamped * 3.14159) * 18.0
  let x = sx + (tx - sx) * clamped
  let y = sy + (ty - sy) * clamped - arc
  let angle = @cmath.atan2(ty - sy, tx - sx)
  sketch.push()
  sketch.translate(x, y)
  sketch.rotate(angle)
  sketch.no_stroke()
  sketch.fill(color.with_alpha(0.92))
  sketch.ellipse(0.0, 0.0, 13.0, height=3.6)
  sketch.fill(color.with_alpha(0.34))
  sketch.ellipse(-10.0, 0.0, 16.0, height=2.2)
  sketch.pop()
}

///|
fn draw_impact_spokes(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  age : Double,
  color : @p5.Color,
) -> Unit {
  let fade = (1.0 - age / 8.0).max(0.0)
  if fade <= 0.0 {
    return
  }
  sketch.stroke(color.with_alpha(0.72 * fade))
  sketch.stroke_weight(1.4)
  for index in 0..<6 {
    let angle = index.to_double() * 1.0472 + age * 0.18
    let inner = 8.0 + age * 1.6
    let outer = inner + 10.0 + age * 2.2
    sketch.line(
      x + @cmath.cos(angle) * inner,
      y + @cmath.sin(angle) * inner * 0.56,
      x + @cmath.cos(angle) * outer,
      y + @cmath.sin(angle) * outer * 0.56,
    )
  }
}

///|
fn draw_death_ink(
  sketch : @p5.Sketch,
  unit : @game.CombatUnit,
  tick : Int32,
  reduced : Bool,
) -> Unit {
  let age = tick - unit.death_tick
  if age < 0 || age > 26 {
    return
  }
  let (x, y) = @game.board_center(unit.pos)
  let progress = age.to_double() / 26.0
  let petal_count = if reduced { 3 } else { 7 }
  for i in 0..<petal_count {
    let angle = i.to_double() / petal_count.to_double() * 6.28318 +
      hash01(unit.uid, i) * 0.9
    let distance = 8.0 + progress * (18.0 + hash01(i, unit.uid) * 16.0)
    let px = x + @cmath.cos(angle) * distance
    let py = y + 12.0 + @cmath.sin(angle) * distance * 0.36 - progress * 9.0
    draw_ink_petal(
      sketch,
      px,
      py,
      6.0 + hash01(i * 7, unit.uid) * 8.0,
      rgba(8.0, 10.0, 14.0, (1.0 - progress) * 150.0),
    )
  }
}

///|
pub fn draw_combat_fx(
  sketch : @p5.Sketch,
  state : @game.CombatState,
  reduced : Bool,
) -> Unit {
  let tick = state.tick
  // Hard caps: at most 160 motes, 40 floating numbers, 160 guide strokes.
  let mut motes = 0
  let mut floats = 0
  for event in state.events {
    let age = tick - event.tick
    if age < 0 || age > 26 {
      continue
    }
    let target_pos = unit_pos_by_uid(state, event.target_uid)
    let source_pos = unit_pos_by_uid(state, event.source_uid)
    let (tx, ty) = if target_pos >= 0 {
      @game.board_center(target_pos)
    } else {
      (640.0, 360.0)
    }
    let (sx, sy) = if source_pos >= 0 {
      @game.board_center(source_pos)
    } else {
      (tx, ty)
    }
    match event.kind {
      @game.Attack =>
        if age <= 7 && motes < 148 {
          let fade = (1.0 - age.to_double() / 8.0).max(0.0)
          sketch.stroke(rgba(246.0, 238.0, 210.0, 170.0 * fade))
          sketch.stroke_weight(1.6)
          sketch.line(sx, sy + 4.0, tx, ty + 4.0)
          if !reduced {
            draw_qi_dart(
              sketch,
              sx,
              sy + 4.0,
              tx,
              ty + 4.0,
              age.to_double() / 7.0,
              gold,
            )
          }
          motes = motes + 2
        }
      @game.Skill =>
        if age <= 12 && motes < 150 {
          let fade = (1.0 - age.to_double() / 13.0).max(0.0)
          sketch.no_fill()
          sketch.stroke(qi.with_alpha(210.0 * fade / 255.0))
          sketch.stroke_weight(2.0)
          sketch.circle(tx, ty + 8.0, 18.0 + age.to_double() * 3.2)
          sketch.circle(tx, ty + 8.0, 30.0 + age.to_double() * 4.4)
          if !reduced {
            draw_qi_dart(
              sketch,
              sx,
              sy + 2.0,
              tx,
              ty + 8.0,
              age.to_double() / 8.0,
              qi,
            )
            draw_impact_spokes(sketch, tx, ty + 8.0, age.to_double(), qi)
          }
          motes = motes + 3
        }
      @game.Damage => {
        if event.amount > 0.0 && floats < 22 {
          draw_damage_number(
            sketch,
            tx + hash01(event.source_uid, event.tick) * 18.0 - 9.0,
            ty,
            event.amount,
            age.to_double(),
            if unit_pos_by_uid(state, event.target_uid) >= 14 {
              blood
            } else {
              gold
            },
          )
          floats = floats + 1
        }
        if !reduced && age <= 5 && motes < 150 {
          draw_impact_spokes(sketch, tx, ty + 4.0, age.to_double(), paper)
          motes = motes + 1
        }
        if !reduced && motes < 144 {
          for i in 0..<3 {
            let angle = hash01(event.tick + i, event.target_uid) * 6.28318
            let distance = 3.0 +
              age.to_double() * (1.2 + hash01(i, event.tick) * 1.4)
            draw_ink_petal(
              sketch,
              tx + @cmath.cos(angle) * distance,
              ty + 6.0 + @cmath.sin(angle) * distance * 0.45,
              2.0 + hash01(i * 3, event.tick) * 4.0,
              rgba(228.0, 92.0, 76.0, 130.0 * (1.0 - age.to_double() / 26.0)),
            )
            motes = motes + 1
          }
        }
      }
      @game.Heal =>
        if floats < 34 && event.amount > 0.0 {
          sketch.no_stroke()
          sketch.fill(
            jade.with_alpha(210.0 * (1.0 - age.to_double() / 26.0) / 255.0),
          )
          sketch.text_style(@p5.TextStyle::Bold)
          sketch.text_size(14.0)
          sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Bottom)
          sketch.text(
            "回 \{event.amount.round().to_int()}",
            tx,
            ty - 26.0 - age.to_double(),
          )
          floats = floats + 1
        }
      @game.Shield =>
        if age <= 12 && motes < 158 {
          sketch.no_fill()
          sketch.stroke(
            qi.with_alpha(150.0 * (1.0 - age.to_double() / 13.0) / 255.0),
          )
          sketch.stroke_weight(1.2)
          sketch.circle(tx, ty, 22.0 + age.to_double() * 1.6)
          motes = motes + 1
        }
      @game.Stun =>
        if age <= 10 && motes < 158 {
          sketch.no_stroke()
          sketch.fill(
            gold.with_alpha(180.0 * (1.0 - age.to_double() / 11.0) / 255.0),
          )
          sketch.text_size(12.0)
          sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
          sketch.text("定", tx, ty - 28.0)
          motes = motes + 1
        }
      _ => ()
    }
  }
  // Death rings are drawn from units rather than events so they survive the
  // event-log trim.
  for unit in state.units {
    if !unit.alive {
      draw_death_ink(sketch, unit, tick, reduced)
    }
  }
}
