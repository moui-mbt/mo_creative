///|
/// Semantic Moon Runner action. The root package only exposes portable input
/// events; runner-specific rules map keys and pointers to these actions.
#derive(Eq, Debug)
pub(all) enum RunnerAction {
  Press
  Release
  Dash
  Restart
  Pause
}

///|
pub fn key_action(key : String, down : Bool) -> RunnerAction? {
  match @engine.normalize_key(key) {
    "Space" | "ArrowUp" | "KeyW" | "Touch" =>
      if down {
        Some(Press)
      } else {
        Some(Release)
      }
    "KeyD" | "ShiftLeft" | "ShiftRight" | "ArrowDown" =>
      if down {
        Some(Dash)
      } else {
        None
      }
    "KeyR" => if down { Some(Restart) } else { None }
    "KeyP" | "Escape" => if down { Some(Pause) } else { None }
    _ => None
  }
}

///|
pub fn action_for_event(event : @engine.InputEvent) -> RunnerAction? {
  match event {
    @engine.KeyDown(key) => key_action(key, true)
    @engine.KeyUp(key) => key_action(key, false)
    @engine.PointerDown => Some(Press)
    @engine.PointerUp => Some(Release)
  }
}

///|
pub fn key_name_for_code(code : Int32) -> String? {
  match code {
    13 => Some("Enter")
    16 => Some("ShiftLeft")
    27 => Some("Escape")
    32 => Some("Space")
    37 => Some("ArrowLeft")
    38 => Some("ArrowUp")
    39 => Some("ArrowRight")
    40 => Some("ArrowDown")
    65 => Some("KeyA")
    68 => Some("KeyD")
    80 => Some("KeyP")
    82 => Some("KeyR")
    83 => Some("KeyS")
    87 => Some("KeyW")
    _ => None
  }
}

///|
pub fn key_code_action(code : Int32, down : Bool) -> RunnerAction? {
  match key_name_for_code(code) {
    Some(key) => key_action(key, down)
    None => None
  }
}
