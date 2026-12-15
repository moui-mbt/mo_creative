///|
/// Browser key codes mapped to p5 playground commands. Keeping digit, reset,
/// and character routing here means the shared JavaScript runtime never needs
/// to know which Toy is active.
#derive(Eq, Debug)
pub(all) enum P5KeyAction {
  Demo(Int32)
  Reset
  Key(String)
}

///|
pub fn p5_key_action(code : Int32) -> P5KeyAction? {
  match code {
    49 => Some(Demo(0))
    50 => Some(Demo(1))
    51 => Some(Demo(2))
    52 => Some(Demo(3))
    82 => Some(Reset)
    78 => Some(Key("n"))
    32 => Some(Key(" "))
    _ => None
  }
}
