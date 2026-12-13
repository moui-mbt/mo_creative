///|
/// Fixed-timestep accumulator for a deterministic simulation.
///
/// A host may call `push` with an arbitrary frame delta. The accumulator
/// clamps the delta, advances in whole simulation steps, and reports how many
/// steps should run. Leftover time is retained for the next frame.
pub struct FixedStep {
  priv step_ms : Double
  priv max_frame_ms : Double
  priv max_steps : Int32
  priv mut accumulator_ms : Double
}

///|
pub fn FixedStep::new(
  steps_per_second~ : Double = 60.0,
  max_frame_ms~ : Double = 100.0,
  max_steps~ : Int32 = 4,
) -> FixedStep {
  // A non-finite rate or frame cap is a host configuration error. Falling back
  // to the documented defaults keeps `step_ms` finite and strictly positive.
  let hz = if steps_per_second.is_nan() || steps_per_second.is_inf() {
    60.0
  } else {
    steps_per_second.max(1.0)
  }
  let frame_cap = if max_frame_ms.is_nan() || max_frame_ms.is_inf() {
    100.0
  } else {
    max_frame_ms.max(0.0)
  }
  {
    step_ms: 1000.0 / hz,
    max_frame_ms: frame_cap,
    max_steps: max_steps.max(1),
    accumulator_ms: 0.0,
  }
}

///|
pub fn FixedStep::step_seconds(self : FixedStep) -> Double {
  self.step_ms / 1000.0
}

///|
pub fn FixedStep::push(self : FixedStep, delta_ms : Double) -> Int32 {
  let delta = if delta_ms.is_nan() || delta_ms < 0.0 {
    0.0
  } else if delta_ms.is_inf() {
    self.max_frame_ms
  } else {
    delta_ms.min(self.max_frame_ms)
  }
  self.accumulator_ms = self.accumulator_ms + delta
  if !self.accumulator_ms.is_finite() {
    self.accumulator_ms = 0.0
    return 0
  }
  let available = (self.accumulator_ms / self.step_ms).floor()
  let steps = if available >= self.max_steps.to_double() {
    self.max_steps
  } else {
    available.to_int()
  }
  self.accumulator_ms = self.accumulator_ms - steps.to_double() * self.step_ms
  if !self.accumulator_ms.is_finite() || self.accumulator_ms < 0.0 {
    self.accumulator_ms = 0.0
  }
  steps
}

///|
pub fn FixedStep::accumulator_ms(self : FixedStep) -> Double {
  self.accumulator_ms
}
