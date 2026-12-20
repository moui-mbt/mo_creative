///|
/// A tiny camera with a decaying directional shake. Sketches render in logical
/// coordinates and apply `offset` once at the composition root.
pub struct Camera {
  priv mut time : Double
  priv mut shake_time : Double
  priv mut shake_duration : Double
  priv mut shake_strength : Double
  priv mut phase : Double
}

///|
pub fn Camera::new() -> Camera {
  {
    time: 0.0,
    shake_time: 0.0,
    shake_duration: 0.0,
    shake_strength: 0.0,
    phase: 0.0,
  }
}

///|
pub fn Camera::shake(
  self : Camera,
  strength : Double,
  duration_s : Double,
) -> Unit {
  if !strength.is_finite() || !duration_s.is_finite() {
    return
  }
  self.shake_strength = strength.max(0.0)
  self.shake_duration = duration_s.max(0.0)
  self.shake_time = self.shake_duration
  self.phase = self.phase + 1.618
}

///|
pub fn Camera::update(self : Camera, delta_s : Double) -> Unit {
  if !delta_s.is_finite() {
    return
  }
  let next_time = self.time + delta_s
  let next_shake_time = self.shake_time - delta_s
  if !next_time.is_finite() || !next_shake_time.is_finite() {
    return
  }
  self.time = next_time
  self.shake_time = next_shake_time
  if self.shake_time <= 0.0 {
    self.shake_time = 0.0
  }
}

///|
pub fn Camera::offset(self : Camera) -> Vec2 {
  if !self.time.is_finite() ||
    !self.shake_time.is_finite() ||
    !self.shake_duration.is_finite() ||
    !self.shake_strength.is_finite() ||
    !self.phase.is_finite() {
    return Vec2::zero()
  }
  if self.shake_time <= 0.0 || self.shake_duration <= 0.0 {
    return Vec2::zero()
  }
  let decay = self.shake_time / self.shake_duration
  let strength = self.shake_strength * decay * decay
  let x = @cmath.sin(self.time * 71.0 + self.phase) * strength
  let y = @cmath.cos(self.time * 93.0 + self.phase * 1.7) * strength * 0.7
  if x.is_finite() && y.is_finite() {
    Vec2::new(x, y)
  } else {
    Vec2::zero()
  }
}

///|
pub fn Camera::time(self : Camera) -> Double {
  self.time
}

///|
pub fn parallax_offset(
  scroll : Double,
  factor : Double,
  layer_width : Double,
) -> Double {
  if !scroll.is_finite() ||
    !factor.is_finite() ||
    !layer_width.is_finite() ||
    layer_width <= 0.0 {
    return 0.0
  }
  let product = scroll * factor
  if !product.is_finite() {
    return 0.0
  }
  let raw = product % layer_width
  if raw < 0.0 {
    let wrapped = raw + layer_width
    if wrapped.is_finite() {
      wrapped
    } else {
      0.0
    }
  } else {
    raw
  }
}
