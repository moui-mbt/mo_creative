///|
/// Semantic input for the browser Toy. Raw key codes and pointer positions are
/// translated into paddle movement, launch/restart, and held-input cleanup.
#derive(Eq, Debug)
pub(all) enum BreakInput {
  Move(PaddleMove)
  Primary
  Restart
}

///|
pub fn break_input_for_key(code : Int32, down : Bool) -> BreakInput? {
  match code {
    37 | 65 => Some(Move(PaddleLeft))
    39 | 68 => Some(Move(PaddleRight))
    32 | 38 | 87 => Some(Primary)
    82 => if down { Some(Restart) } else { None }
    _ => None
  }
}

///|
pub fn apply_break_key(game : MeteorBreak, code : Int32, down : Bool) -> Bool {
  match break_input_for_key(code, down) {
    Some(Move(direction)) => {
      game.handle_key(
        if direction == PaddleLeft {
          "ArrowLeft"
        } else {
          "ArrowRight"
        },
        down,
      )
      true
    }
    Some(Primary) => {
      game.primary(down)
      true
    }
    Some(Restart) =>
      if down {
        game.restart()
        true
      } else {
        false
      }
    None => false
  }
}

///|
pub fn apply_break_pointer(game : MeteorBreak, x : Double, down : Bool) -> Unit {
  game.set_pointer(x)
  game.primary(down)
}

///|
pub fn clear_break_input(game : MeteorBreak) -> Unit {
  game.handle_key("ArrowLeft", false)
  game.handle_key("ArrowRight", false)
  game.primary(false)
}
