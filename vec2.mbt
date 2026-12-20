///|
/// A two-dimensional vector used by creative sketches and simulations.
///
/// `Vec2::new` normalizes non-finite components to `0.0`. Methods normalize
/// raw public fields the same way, ignore non-finite scales, retain the
/// previous finite component when arithmetic overflows, and saturate huge
/// lengths and distances at `1.7976931348623157e308`.
#derive(Eq, Debug)
pub(all) struct Vec2 {
  x : Double
  y : Double
}

///|
pub fn Vec2::new(x : Double, y : Double) -> Vec2 {
  { x: finite_coordinate(x), y: finite_coordinate(y), }
}

///|
pub fn Vec2::zero() -> Vec2 {
  { x: 0.0, y: 0.0, }
}

///|
pub fn Vec2::add(self : Vec2, other : Vec2) -> Vec2 {
  let self_x = finite_coordinate(self.x)
  let self_y = finite_coordinate(self.y)
  let other_x = finite_coordinate(other.x)
  let other_y = finite_coordinate(other.y)
  {
    x: finite_or(self_x + other_x, self_x),
    y: finite_or(self_y + other_y, self_y),
  }
}

///|
pub fn Vec2::scale(self : Vec2, factor : Double) -> Vec2 {
  let self_x = finite_coordinate(self.x)
  let self_y = finite_coordinate(self.y)
  if !factor.is_finite() {
    return { x: self_x, y: self_y, }
  }
  {
    x: finite_or(self_x * factor, self_x),
    y: finite_or(self_y * factor, self_y),
  }
}

///|
pub fn Vec2::length(self : Vec2) -> Double {
  saturate_finite(
    @cmath.hypot(finite_coordinate(self.x), finite_coordinate(self.y)),
  )
}

///|
pub fn Vec2::distance(self : Vec2, other : Vec2) -> Double {
  let self_x = finite_coordinate(self.x)
  let self_y = finite_coordinate(self.y)
  let other_x = finite_coordinate(other.x)
  let other_y = finite_coordinate(other.y)
  saturate_finite(@cmath.hypot(other_x - self_x, other_y - self_y))
}
