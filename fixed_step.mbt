///|
const FRAME_CAP_FLOOR_MS : Double = 1000.0

///|
/// Fixed-timestep accumulator for a deterministic simulation.
///
/// A host may call `push` with an arbitrary frame delta. The accumulator
/// clamps the delta, advances in whole simulation steps, and reports how many
/// steps should run. Leftover time is retained for the next frame, and the
/// retained backlog is bounded by `max(max_frame_ms, step_ms)` so repeated
/// full-cap frames or pathological finite caps cannot accumulate unbounded
/// catch-up time.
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
  let step_ms = 1000.0 / hz
  let max_steps_value = max_steps.max(1)
  // A pathological finite cap must not retain years of catch-up debt, but the
  // ceiling must still be large enough to run one maximum-step push.
  let frame_cap_limit = (max_steps_value.to_double() * step_ms).max(
    FRAME_CAP_FLOOR_MS,
  )
  let frame_cap = if max_frame_ms.is_nan() || max_frame_ms.is_inf() {
    100.0
  } else {
    max_frame_ms.max(0.0).min(frame_cap_limit)
  }
  {
    step_ms,
    max_frame_ms: frame_cap,
    max_steps: max_steps_value,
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
  let accumulated = self.accumulator_ms + delta
  if !accumulated.is_finite() {
    self.accumulator_ms = 0.0
    return 0
  }
  // Bound the retained backlog to one configured frame cap. A single stall
  // keeps its leftover for catch-up, while repeated full-cap frames cannot
  // grow the accumulator without limit. A cap below one step still retains
  // enough time to advance instead of stalling forever.
  let backlog_cap = self.max_frame_ms.max(self.step_ms)
  self.accumulator_ms = accumulated.min(backlog_cap)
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
