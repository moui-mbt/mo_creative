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
