///|
/// Deterministic seeded random source.
///
/// The sequence matches the Numerical Recipes LCG used by p5.js, so demo runs
/// are reproducible across native tests and wasm hosts.
pub struct Rng {
  priv mut state : UInt32
}

///|
const RNG_A : UInt32 = 1664525

///|
const RNG_C : UInt32 = 1013904223

///|
const RNG_M : Double = 4294967296.0

///|
pub fn Rng::new(seed : UInt32) -> Rng {
  { state: seed, }
}

///|
pub fn Rng::next_u32(self : Rng) -> UInt32 {
  self.state = RNG_A * self.state + RNG_C
  self.state
}

///|
pub fn Rng::unit(self : Rng) -> Double {
  self.next_u32().to_double() / RNG_M
}

///|
pub fn Rng::range(self : Rng, low : Double, high : Double) -> Double {
  if !low.is_finite() || !high.is_finite() {
    return 0.0
  }
  if high <= low {
    return low
  }
  let width = high - low
  if !width.is_finite() {
    return low
  }
  let value = low + self.unit() * width
  if value.is_finite() {
    value
  } else {
    low
  }
}

///|
pub fn Rng::int_range(self : Rng, low : Int32, high : Int32) -> Int32 {
  if high <= low {
    low
  } else {
    let span = high.to_double() - low.to_double()
    let offset = (self.unit() * span).floor().max(0.0).min(span - 1.0)
    (low.to_double() + offset).to_int()
  }
}

///|
pub fn Rng::chance(self : Rng, probability : Double) -> Bool {
  self.unit() < probability
}
