///|
/// A complete platformer demo built on the generic `motion/` kernel.
///
/// This package owns the level rules (coins, falling, goal), while the root
/// `mo_creative` package remains free of game-specific rules.

///|
pub const VIEW_WIDTH : Double = 960.0

///|
pub const VIEW_HEIGHT : Double = 540.0

///|
#derive(Eq, Debug)
pub(all) enum PlatformerPhase {
  Playing
  Won
}

///|
#derive(Eq, Debug)
pub(all) struct Coin {
  x : Double
  y : Double
  mut collected : Bool
}

///|
pub struct PlatformerGame {
  priv level : Level
  priv mut body : @motion.Body
  priv config : @motion.MotionConfig
  priv mut clock : @core.FixedStep
  priv mut camera_x : Double
  priv mut phase : PlatformerPhase
  priv coins : Array[Coin]
  priv mut left_held : Bool
  priv mut right_held : Bool
  priv mut jump_held : Bool
  priv mut jump_pressed : Bool
  priv mut started : Bool
  priv mut last_ms : Double
  priv mut elapsed : Double
  priv mut ticks : Int32
  priv mut jumps : Int32
  priv mut respawns : Int32
  priv mut collected : Int32
  priv mut jump_pulse : Double
  priv mut land_pulse : Double
  priv mut coyote : Int32
  priv mut buffer : Int32
}

///|
pub fn PlatformerGame::new() -> PlatformerGame {
  let level = Level::demo()
  let coins : Array[Coin] = []
  for spawn in level.coins {
    coins.push({ x: spawn.x, y: spawn.y, collected: false, })
  }
  {
    level,
    body: @motion.Body::new(level.spawn_x, level.spawn_y),
    config: @motion.MotionConfig::new(),
    clock: @core.FixedStep::new(
      steps_per_second=120.0,
      max_frame_ms=100.0,
      max_steps=12,
    ),
    camera_x: 0.0,
    phase: Playing,
    coins,
    left_held: false,
    right_held: false,
    jump_held: false,
    jump_pressed: false,
    started: false,
    last_ms: 0.0,
    elapsed: 0.0,
    ticks: 0,
    jumps: 0,
    respawns: 0,
    collected: 0,
    jump_pulse: 0.0,
    land_pulse: 0.0,
    coyote: 0,
    buffer: 0,
  }
}

///|
pub fn PlatformerGame::level(self : PlatformerGame) -> Level {
  self.level
}

///|
pub fn PlatformerGame::phase(self : PlatformerGame) -> PlatformerPhase {
  self.phase
}

///|
pub fn PlatformerGame::body_x(self : PlatformerGame) -> Double {
  self.body.fx
}

///|
pub fn PlatformerGame::body_y(self : PlatformerGame) -> Double {
  self.body.fy
}

///|
pub fn PlatformerGame::body_vx(self : PlatformerGame) -> Double {
  self.body.vx
}

///|
pub fn PlatformerGame::body_vy(self : PlatformerGame) -> Double {
  self.body.vy
}

///|
pub fn PlatformerGame::on_ground(self : PlatformerGame) -> Bool {
  self.body.on_ground
}

///|
pub fn PlatformerGame::facing(self : PlatformerGame) -> Int32 {
  self.body.facing
}

///|
pub fn PlatformerGame::camera_x(self : PlatformerGame) -> Double {
  self.camera_x
}

///|
pub fn PlatformerGame::coins(self : PlatformerGame) -> Array[Coin] {
  self.coins
}

///|
pub fn PlatformerGame::coin_total(self : PlatformerGame) -> Int32 {
  self.coins.length()
}

///|
pub fn PlatformerGame::coins_collected(self : PlatformerGame) -> Int32 {
  self.collected
}

///|
pub fn PlatformerGame::time(self : PlatformerGame) -> Double {
  self.elapsed
}

///|
pub fn PlatformerGame::ticks(self : PlatformerGame) -> Int32 {
  self.ticks
}

///|
pub fn PlatformerGame::jumps(self : PlatformerGame) -> Int32 {
  self.jumps
}

///|
pub fn PlatformerGame::respawns(self : PlatformerGame) -> Int32 {
  self.respawns
}

///|
pub fn PlatformerGame::jump_pulse(self : PlatformerGame) -> Double {
  self.jump_pulse
}

///|
pub fn PlatformerGame::land_pulse(self : PlatformerGame) -> Double {
  self.land_pulse
}

///|
pub fn PlatformerGame::coyote(self : PlatformerGame) -> Int32 {
  self.coyote
}

///|
pub fn PlatformerGame::buffer(self : PlatformerGame) -> Int32 {
  self.buffer
}

///|
pub fn PlatformerGame::handle_action(
  self : PlatformerGame,
  action : Int32,
  down : Bool,
) -> Unit {
  match action {
    0 => self.left_held = down
    1 => self.right_held = down
    2 => {
      if down && !self.jump_held {
        self.jump_pressed = true
      }
      self.jump_held = down
    }
    _ => ()
  }
}

///|
pub fn PlatformerGame::handle_key(
  self : PlatformerGame,
  key : String,
  down : Bool,
) -> Unit {
  match key {
    "ArrowLeft" | "KeyA" => self.handle_action(0, down)
    "ArrowRight" | "KeyD" => self.handle_action(1, down)
    "Space" | "ArrowUp" | "KeyW" => self.handle_action(2, down)
    "KeyR" => if down { self.restart() }
    _ => ()
  }
}

///|
/// One-pointer fallback for touch play: left third holds left, right third
/// holds right, and the middle taps jump. Keyboard remains the full-fidelity
/// control path.
pub fn PlatformerGame::handle_pointer(
  self : PlatformerGame,
  x : Double,
  down : Bool,
) -> Unit {
  if !down {
    self.left_held = false
    self.right_held = false
    self.jump_held = false
    return
  }
  if x < 320.0 {
    self.left_held = true
    self.right_held = false
  } else if x > 640.0 {
    self.left_held = false
    self.right_held = true
  } else {
    self.left_held = false
    self.right_held = false
    if !self.jump_held {
      self.jump_pressed = true
    }
    self.jump_held = true
  }
}

///|
/// Moves the character to an exact feet-center position. This is useful for
/// deterministic tests and authoring tools; normal play uses the motion
/// kernel and level collision.
pub fn PlatformerGame::teleport(
  self : PlatformerGame,
  x : Double,
  y : Double,
) -> Unit {
  self.body = @motion.Body::new(x, y)
  self.jump_pressed = false
  self.jump_held = false
}

///|
pub fn PlatformerGame::restart(self : PlatformerGame) -> Unit {
  self.body = @motion.Body::new(self.level.spawn_x, self.level.spawn_y)
  self.clock = @core.FixedStep::new(
    steps_per_second=120.0,
    max_frame_ms=100.0,
    max_steps=12,
  )
  self.camera_x = 0.0
  self.phase = Playing
  for index in 0..<self.coins.length() {
    self.coins[index].collected = false
  }
  self.left_held = false
  self.right_held = false
  self.jump_held = false
  self.jump_pressed = false
  self.started = false
  self.last_ms = 0.0
  self.elapsed = 0.0
  self.ticks = 0
  self.jumps = 0
  self.respawns = 0
  self.collected = 0
  self.jump_pulse = 0.0
  self.land_pulse = 0.0
  self.coyote = 0
  self.buffer = 0
}

///|
pub fn PlatformerGame::advance(self : PlatformerGame, now_ms : Double) -> Unit {
  if !now_ms.is_finite() {
    return
  }
  let delta = if self.started { (now_ms - self.last_ms).max(0.0) } else { 0.0 }
  self.started = true
  self.last_ms = now_ms
  self.advance_ms(delta)
}

///|
pub fn PlatformerGame::advance_ms(
  self : PlatformerGame,
  delta_ms : Double,
) -> Unit {
  let steps = self.clock.push(delta_ms)
  for _ in 0..<steps {
    self.step_once()
  }
}

///|
fn PlatformerGame::step_once(self : PlatformerGame) -> Unit {
  if self.phase == Won {
    self.jump_pulse = (self.jump_pulse - 0.05).max(0.0)
    self.land_pulse = (self.land_pulse - 0.05).max(0.0)
    return
  }
  let previous_vy = self.body.vy
  let previous_ground = self.body.on_ground
  let input = @motion.MotionInput::new(
    left_held=self.left_held,
    right_held=self.right_held,
    jump_pressed=self.jump_pressed,
    jump_held=self.jump_held,
  )
  let level = self.level
  @motion.Motion::step(self.config, self.body, input, fn(x, y) {
    level.solid_at(x, y)
  })
  self.jump_pressed = false
  self.ticks = self.ticks + 1
  self.elapsed = self.elapsed + self.clock.step_seconds()
  self.coyote = self.body.coyote
  self.buffer = self.body.buffer
  if !previous_ground && self.body.on_ground {
    self.land_pulse = 1.0
  }
  if previous_vy >= 0.0 && self.body.vy < 0.0 {
    self.jump_pulse = 1.0
    self.jumps = self.jumps + 1
  }
  self.jump_pulse = (self.jump_pulse - 0.045).max(0.0)
  self.land_pulse = (self.land_pulse - 0.035).max(0.0)
  if self.body.fy >
    (self.level.height + 3).to_double() * self.level.tile_size.to_double() {
    self.respawn()
    return
  }
  self.collect_coins()
  if self.reached_goal() {
    self.phase = Won
    return
  }
  let target = @motion.camera_clamp_x(
    self.body.fx - 320.0,
    VIEW_WIDTH,
    self.level.pixel_width(),
  )
  self.camera_x = self.camera_x + (target - self.camera_x) * 0.18
}

///|
fn PlatformerGame::respawn(self : PlatformerGame) -> Unit {
  self.body = @motion.Body::new(self.level.spawn_x, self.level.spawn_y)
  self.camera_x = 0.0
  self.left_held = false
  self.right_held = false
  self.jump_held = false
  self.jump_pressed = false
  self.respawns = self.respawns + 1
  self.jump_pulse = 0.0
  self.land_pulse = 0.0
  self.coyote = 0
  self.buffer = 0
}

///|
fn PlatformerGame::collect_coins(self : PlatformerGame) -> Unit {
  let center_y = self.body.fy - 14.0
  for index in 0..<self.coins.length() {
    if !self.coins[index].collected {
      let dx = self.coins[index].x - self.body.fx
      let dy = self.coins[index].y - center_y
      if dx * dx + dy * dy <= 20.0 * 20.0 {
        self.coins[index].collected = true
        self.collected = self.collected + 1
      }
    }
  }
}

///|
fn PlatformerGame::reached_goal(self : PlatformerGame) -> Bool {
  let left = self.body.fx - 10.0
  let right = self.body.fx + 10.0
  let top = self.body.fy - 28.0
  let bottom = self.body.fy
  let goal_left = self.level.goal_x
  let goal_right = goal_left + 48.0
  let goal_top = self.level.goal_y - 76.0
  let goal_bottom = self.level.goal_y
  right > goal_left &&
  left < goal_right &&
  bottom > goal_top &&
  top < goal_bottom
}
