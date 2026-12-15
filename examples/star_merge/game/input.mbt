///|
/// Semantic input for the browser Toy. Raw browser events carry key codes and
/// pointer positions; this package owns the mapping, drag threshold, and
/// tap-versus-swipe decision.
#derive(Eq, Debug)
pub(all) enum MergeInput {
  Direction(MergeDirection)
  Primary
  Restart
}

///|
#derive(Eq, Debug)
pub(all) enum PointerEnd {
  Tap
  Swipe(Double, Double)
  Cancelled
}

///|
pub fn merge_input_for_key(code : Int32, down : Bool) -> MergeInput? {
  if !down {
    return None
  }
  match code {
    37 | 65 => Some(Direction(Left))
    39 | 68 => Some(Direction(Right))
    38 | 87 => Some(Direction(Up))
    40 | 83 => Some(Direction(Down))
    13 | 32 => Some(Primary)
    82 => Some(Restart)
    _ => None
  }
}

///|
pub struct SwipeGesture {
  priv mut active : Bool
  priv mut start_x : Double
  priv mut start_y : Double
  priv mut x : Double
  priv mut y : Double
}

///|
pub fn SwipeGesture::new() -> SwipeGesture {
  { active: false, start_x: 0.0, start_y: 0.0, x: 0.0, y: 0.0, }
}

///|
pub fn SwipeGesture::down(self : SwipeGesture, x : Double, y : Double) -> Unit {
  self.active = true
  self.start_x = x
  self.start_y = y
  self.x = x
  self.y = y
}

///|
pub fn SwipeGesture::drag(self : SwipeGesture, x : Double, y : Double) -> Unit {
  if self.active {
    self.x = x
    self.y = y
  }
}

///|
pub fn SwipeGesture::up(
  self : SwipeGesture,
  x : Double,
  y : Double,
) -> PointerEnd {
  if !self.active {
    return Cancelled
  }
  self.active = false
  self.x = x
  self.y = y
  let dx = self.x - self.start_x
  let dy = self.y - self.start_y
  if dx.abs() < 24.0 && dy.abs() < 24.0 {
    Tap
  } else {
    Swipe(dx, dy)
  }
}

///|
pub fn SwipeGesture::cancel(self : SwipeGesture) -> Unit {
  self.active = false
}

///|
pub fn SwipeGesture::is_active(self : SwipeGesture) -> Bool {
  self.active
}
