///|
/// Host-side Moon Runner driver shared by native examples and the Toy Web host.
///
/// `Runner` owns the simulation clock and fixed-step accumulator. Presentation
/// remains a pure paint call in `examples/moon_runner/sketch`, so a host can
/// paint the same game state through p5, a recorder, or a custom Canvas2D
/// surface.
pub struct Runner {
  priv game : Game
  priv clock : @sketch_host.FrameClock
}

///|
pub fn Runner::new(seed~ : UInt32 = 0xB11B) -> Runner {
  {
    game: Game::new(config=GameConfig::new(seed~)),
    clock: @sketch_host.FrameClock::new(),
  }
}

///|
/// Advances the simulation to `now_ms`. The first call establishes the clock
/// origin; later calls consume at most four fixed steps per paint frame.
pub fn Runner::advance(self : Runner, now_ms : Double) -> Unit {
  let steps = self.clock.advance(now_ms)
  for _ in 0..<steps {
    self.game.update(self.clock.step_seconds())
  }
}

///|
/// Maps a portable host event to a semantic runner action.
pub fn Runner::handle_event(self : Runner, event : @engine.InputEvent) -> Unit {
  match action_for_event(event) {
    Some(action) => self.handle_action(action)
    None => ()
  }
}

///|
/// The first interaction in attract mode starts the run and immediately jumps,
/// so a single thumb tap feels responsive.
pub fn Runner::handle_action(self : Runner, action : RunnerAction) -> Unit {
  if action == Press && self.game.phase() == Attract {
    self.game.start_playing()
  }
  self.game.handle(action)
}

///|
pub fn Runner::handle_key(self : Runner, key : String, down : Bool) -> Unit {
  match key_action(key, down) {
    Some(action) => self.handle_action(action)
    None => ()
  }
}

///|
pub fn Runner::game(self : Runner) -> Game {
  self.game
}

///|
pub fn Runner::frames(self : Runner) -> Int32 {
  self.clock.frames()
}
