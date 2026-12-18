///|
/// Top-level frame composition. This package only reads game state; every
/// gameplay decision remains in the pure `game` package.

///|
fn draw_combat_target_lines(
  sketch : @p5.Sketch,
  state : @game.CombatState,
  reduced : Bool,
) -> Unit {
  if reduced {
    return
  }
  sketch.stroke(rgba(214.0, 186.0, 120.0, 30.0))
  sketch.stroke_weight(0.8)
  for unit in state.units {
    if !unit.alive || unit.last_target < 0 {
      continue
    }
    let mut target_pos = -1
    for other in state.units {
      if other.uid == unit.last_target {
        target_pos = other.pos
        break
      }
    }
    if target_pos >= 0 && target_pos != unit.pos {
      let (sx, sy) = @game.board_center(unit.pos)
      let (tx, ty) = @game.board_center(target_pos)
      sketch.line(sx, sy + 8.0, tx, ty + 8.0)
    }
  }
}

///|
fn draw_time_stop_marks(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  state : @game.CombatState,
  time : Double,
) -> Unit {
  if !run.time_stop_active() {
    return
  }
  sketch.no_fill()
  for unit in state.units {
    if unit.alive && unit.team == 0 {
      let (x, y) = @game.board_center(unit.pos)
      let pulse = 1.0 + @cmath.sin(time * 3.0 + unit.uid.to_double()) * 0.08
      sketch.stroke(
        if unit.pos == run.time_stop_source {
          cinnabar
        } else {
          qi.with_alpha(0.72)
        },
      )
      sketch.stroke_weight(
        if unit.pos == run.time_stop_source {
          2.2
        } else {
          1.0
        },
      )
      sketch.circle(x, y + 4.0, 60.0 * pulse)
    }
  }
}

///|
fn draw_planning_scene(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  include_shop : Bool,
) -> Unit {
  let reduced = run.reduced_motion()
  let time = run.time
  draw_background(sketch, time, false, reduced)
  draw_board(sketch, run, time, reduced)
  draw_board_selection_hints(sketch, run, time, reduced)
  draw_planning_units(sketch, run, time, reduced)
  draw_bench(sketch, run, time, reduced)
  if include_shop {
    draw_shop(sketch, run)
    draw_hud(sketch, run)
  } else {
    draw_status_hud(sketch, run)
  }
}

///|
fn draw_combat_scene(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  state : @game.CombatState,
) -> Unit {
  let reduced = run.reduced_motion()
  let time = run.time
  draw_background(sketch, time, false, reduced)
  let (shake_x, shake_y) = shake_offset(state, reduced)
  sketch.push()
  sketch.translate(shake_x, shake_y)
  draw_board(sketch, run, time, reduced)
  draw_combat_target_lines(sketch, state, reduced)
  draw_combat_units(sketch, run, state, time, reduced)
  draw_combat_fx(sketch, state, reduced)
  draw_time_stop_marks(sketch, run, state, time)
  sketch.pop()
  draw_combat_overlay(sketch, run, state)
  draw_combat_hud(sketch, run, state)
}

///|
pub fn draw_frame(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  match run.screen() {
    @game.Title => draw_title(sketch, run, run.time, run.reduced_motion())
    @game.Planning => draw_planning_scene(sketch, run, true)
    @game.Combat =>
      match run.combat() {
        None => draw_planning_scene(sketch, run, false)
        Some(state) => draw_combat_scene(sketch, run, state)
      }
    @game.Result => {
      draw_planning_scene(sketch, run, false)
      draw_result_banner(sketch, run)
    }
    @game.Augment => {
      draw_planning_scene(sketch, run, false)
      draw_augment_overlay(sketch, run)
    }
    @game.ItemDraft => {
      draw_planning_scene(sketch, run, false)
      draw_item_draft_overlay(sketch, run)
    }
    @game.Help => {
      draw_background(
        sketch,
        run.time,
        run.help_return == @game.Title,
        run.reduced_motion(),
      )
      draw_help(sketch, run)
    }
    @game.GameOver =>
      draw_end_panel(sketch, run, false, run.time, run.reduced_motion())
    @game.Victory =>
      draw_end_panel(sketch, run, true, run.time, run.reduced_motion())
  }
}
