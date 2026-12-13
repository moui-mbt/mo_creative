///|
/// Host-facing fixed-step frame clock for sketches and simulations.
///
/// The host calls `advance` with its current millisecond timestamp. The first
/// call establishes the clock origin; later calls consume at most the
/// configured number of fixed simulation steps and retain leftover time.
pub struct FrameClock {
  priv step : @engine.FixedStep
  priv mut started : Bool
  priv mut last_ms : Double
  priv mut frames : Int32
}

///|
pub fn FrameClock::new(
  steps_per_second~ : Double = 60.0,
  max_frame_ms~ : Double = 100.0,
  max_steps~ : Int32 = 4,
) -> FrameClock {
  {
    step: @engine.FixedStep::new(steps_per_second~, max_frame_ms~, max_steps~),
    started: false,
    last_ms: 0.0,
    frames: 0,
  }
}

///|
pub fn FrameClock::advance(self : FrameClock, now_ms : Double) -> Int32 {
  if !now_ms.is_finite() {
    return 0
  }
  let delta = if self.started { now_ms - self.last_ms } else { 0.0 }
  self.started = true
  self.last_ms = now_ms
  self.frames = self.frames + 1
  self.step.push(delta)
}

///|
pub fn FrameClock::step_seconds(self : FrameClock) -> Double {
  self.step.step_seconds()
}

///|
pub fn FrameClock::frames(self : FrameClock) -> Int32 {
  self.frames
}

///|
pub fn FrameClock::started(self : FrameClock) -> Bool {
  self.started
}
