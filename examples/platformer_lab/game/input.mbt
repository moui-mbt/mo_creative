///|
/// Semantic input for the browser Toy. Key codes and pointer positions are
/// mapped here so the Toy JavaScript never owns controls or thresholds.
#derive(Eq, Debug)
pub(all) enum PlatformerInput {
  Action(Int32)
  Restart
}

///|
pub fn platformer_input_for_key(code : Int32) -> PlatformerInput? {
  match code {
    37 | 65 => Some(Action(0))
    39 | 68 => Some(Action(1))
    32 | 38 | 87 => Some(Action(2))
    82 => Some(Restart)
    _ => None
  }
}

///|
pub fn apply_platformer_key(
  game : PlatformerGame,
  code : Int32,
  down : Bool,
) -> Bool {
  match platformer_input_for_key(code) {
    Some(Action(action)) => {
      game.handle_action(action, down)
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
pub struct PlatformerPointer {
  priv mut active : Bool
}

///|
pub fn PlatformerPointer::new() -> PlatformerPointer {
  { active: false, }
}

///|
/// On a fresh pointer down after victory, a tap in the middle third restarts the
/// run without also jumping. Pointer movement and release for that tap are
/// ignored so the restarted run waits for the next deliberate press.
pub fn PlatformerPointer::down(
  self : PlatformerPointer,
  game : PlatformerGame,
  x : Double,
) -> Unit {
  if game.phase() == Won && x >= 320.0 && x <= 640.0 {
    self.active = false
    game.restart()
    return
  }
  self.active = true
  game.handle_pointer(x, true)
}

///|
pub fn PlatformerPointer::pointer_move(
  self : PlatformerPointer,
  game : PlatformerGame,
  x : Double,
) -> Unit {
  if self.active {
    game.handle_pointer(x, true)
  }
}

///|
pub fn PlatformerPointer::up(
  self : PlatformerPointer,
  game : PlatformerGame,
  x : Double,
) -> Unit {
  if self.active {
    self.active = false
    game.handle_pointer(x, false)
  }
}

///|
pub fn PlatformerPointer::cancel(
  self : PlatformerPointer,
  game : PlatformerGame,
) -> Unit {
  self.active = false
  game.handle_pointer(0.0, false)
}

///|
pub fn PlatformerPointer::is_active(self : PlatformerPointer) -> Bool {
  self.active
}

///|
pub fn clear_platformer_input(game : PlatformerGame) -> Unit {
  game.handle_action(0, false)
  game.handle_action(1, false)
  game.handle_action(2, false)
  game.handle_pointer(0.0, false)
}
