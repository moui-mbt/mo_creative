///|
/// Host-neutral input event. A keyboard/pointer adapter maps native events to
/// this portable shape; individual sketches and games decide which keys matter.
#derive(Eq, Debug)
pub(all) enum InputEvent {
  KeyDown(String)
  KeyUp(String)
  PointerDown
  PointerUp
}

///|
/// Normalizes common browser/OS key aliases to DOM `KeyboardEvent.code`-style
/// names. Unknown keys pass through unchanged.
pub fn normalize_key(key : String) -> String {
  match key {
    " " | "Spacebar" => "Space"
    "Esc" => "Escape"
    "Return" => "Enter"
    "Up" => "ArrowUp"
    "Down" => "ArrowDown"
    "Left" => "ArrowLeft"
    "Right" => "ArrowRight"
    _ => key
  }
}

///|
pub fn key_event(key : String, down : Bool) -> InputEvent {
  let key = normalize_key(key)
  if down {
    KeyDown(key)
  } else {
    KeyUp(key)
  }
}

///|
pub fn pointer_event(down : Bool) -> InputEvent {
  if down {
    PointerDown
  } else {
    PointerUp
  }
}
