///|
/// Meteor Break is a compact breakout simulation. The core owns ball motion,
/// paddle clamping, brick collision, lives, waves, and score. Painting lives in
/// the Toy composition root.

///|
#derive(Eq, Debug)
pub(all) enum BreakPhase {
  Ready
  Playing
  GameOver
  Cleared
}

///|
#derive(Eq, Debug)
pub(all) enum PaddleMove {
  PaddleLeft
  PaddleRight
}

///|
#derive(Eq)
pub(all) struct BreakBrick {
  x : Double
  y : Double
  width : Double
  height : Double
  row : Int32
  mut hits : Int32
}

///|
pub fn BreakBrick::new(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  row : Int32,
  hits~ : Int32 = 1,
) -> BreakBrick {
  { x, y, width, height, row, hits, }
}

///|
pub fn BreakBrick::aabb(self : BreakBrick) -> @engine.Aabb {
  @engine.Aabb::new(self.x, self.y, self.width, self.height)
}

///|
pub fn move_for_key(key : String) -> PaddleMove? {
  match key {
    "ArrowLeft" | "KeyA" => Some(PaddleLeft)
    "ArrowRight" | "KeyD" => Some(PaddleRight)
    _ => None
  }
}

///|
pub fn ball_circle(x : Double, y : Double) -> @engine.Circle {
  @engine.Circle::new(x, y, BALL_RADIUS)
}

///|
const FIELD_LEFT : Double = 40.0

///|
const FIELD_RIGHT : Double = 920.0

///|
const FIELD_TOP : Double = 86.0

///|
const FIELD_BOTTOM : Double = 520.0

///|
const PADDLE_Y : Double = 482.0

///|
const PADDLE_WIDTH : Double = 118.0

///|
const PADDLE_HEIGHT : Double = 16.0

///|
const PADDLE_SPEED : Double = 760.0

///|
const BALL_RADIUS : Double = 9.0

///|
pub struct MeteorBreak {
  priv seed : UInt32
  priv mut rng : @engine.Rng
  priv mut phase : BreakPhase
  priv mut paddle_x : Double
  priv mut ball_x : Double
  priv mut ball_y : Double
  priv mut ball_vx : Double
  priv mut ball_vy : Double
  priv mut ball_attached : Bool
  priv mut left_held : Bool
  priv mut right_held : Bool
  priv mut bricks : Array[BreakBrick]
  priv mut lives : Int32
  priv mut score : Int32
  priv mut best : Int32
  priv mut wave : Int32
  priv mut time : Double
  priv mut flash : Double
  priv particles : @engine.ParticleSystem
  priv mut camera : @engine.Camera
}

///|
pub fn MeteorBreak::new(seed~ : UInt32 = 0xB10C) -> MeteorBreak {
  let game : MeteorBreak = {
    seed,
    rng: @engine.Rng::new(seed),
    phase: Ready,
    paddle_x: 480.0,
    ball_x: 480.0,
    ball_y: PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS,
    ball_vx: 0.0,
    ball_vy: 0.0,
    ball_attached: true,
    left_held: false,
    right_held: false,
    bricks: [],
    lives: 3,
    score: 0,
    best: 0,
    wave: 1,
    time: 0.0,
    flash: 0.0,
    particles: @engine.ParticleSystem::new(seed),
    camera: @engine.Camera::new(),
  }
  game.build_wave()
  game
}

///|
pub fn MeteorBreak::restart(self : MeteorBreak) -> Unit {
  self.rng = @engine.Rng::new(self.seed)
  self.phase = Ready
  self.paddle_x = 480.0
  self.ball_x = 480.0
  self.ball_y = PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS
  self.ball_vx = 0.0
  self.ball_vy = 0.0
  self.ball_attached = true
  self.left_held = false
  self.right_held = false
  self.lives = 3
  self.score = 0
  self.wave = 1
  self.time = 0.0
  self.flash = 0.0
  self.particles.clear()
  self.camera = @engine.Camera::new()
  self.build_wave()
}

///|
pub fn MeteorBreak::handle_key(
  self : MeteorBreak,
  key : String,
  down : Bool,
) -> Unit {
  match move_for_key(key) {
    Some(PaddleLeft) => self.left_held = down
    Some(PaddleRight) => self.right_held = down
    None => ()
  }
  if down {
    match key {
      "Space" | "ArrowUp" | "KeyW" => self.primary(true)
      "KeyR" => self.restart()
      _ => ()
    }
  }
}

///|
pub fn MeteorBreak::primary(self : MeteorBreak, down : Bool) -> Unit {
  if !down {
    return
  }
  match self.phase {
    Ready => self.launch()
    Playing => if self.ball_attached { self.launch() }
    GameOver => self.restart()
    Cleared => self.next_wave()
  }
}

///|
pub fn MeteorBreak::launch(self : MeteorBreak) -> Unit {
  if !self.ball_attached {
    return
  }
  self.ball_attached = false
  if self.phase == Ready {
    self.phase = Playing
  }
  let speed = self.ball_speed()
  let angle = -1.06
  self.ball_vx = @cmath.cos(angle) * speed
  self.ball_vy = @cmath.sin(angle) * speed
  self.ball_x = self.paddle_x
  self.ball_y = PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS - 2.0
}

///|
/// Starts the next wave while keeping the current score and remaining lives.
pub fn MeteorBreak::next_wave(self : MeteorBreak) -> Unit {
  self.wave = self.wave + 1
  self.phase = Ready
  self.ball_attached = true
  self.ball_x = self.paddle_x
  self.ball_y = PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS
  self.ball_vx = 0.0
  self.ball_vy = 0.0
  self.particles.clear()
  self.flash = 0.0
  self.build_wave()
}

///|
pub fn MeteorBreak::set_pointer(self : MeteorBreak, x : Double) -> Unit {
  self.paddle_x = x
    .max(FIELD_LEFT + PADDLE_WIDTH / 2.0)
    .min(FIELD_RIGHT - PADDLE_WIDTH / 2.0)
  if self.ball_attached {
    self.ball_x = self.paddle_x
    self.ball_y = PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS
  }
}

///|
pub fn MeteorBreak::update(self : MeteorBreak, delta_s : Double) -> Unit {
  if delta_s <= 0.0 {
    return
  }
  self.time = self.time + delta_s
  self.flash = (self.flash - delta_s * 3.8).max(0.0)
  self.particles.update(delta_s)
  self.camera.update(delta_s)
  if self.phase == Ready || self.phase == Playing {
    self.update_paddle(delta_s)
  }
  if self.phase != Playing {
    return
  }
  if self.ball_attached {
    return
  }
  self.ball_x = self.ball_x + self.ball_vx * delta_s
  self.ball_y = self.ball_y + self.ball_vy * delta_s
  self.resolve_walls()
  self.resolve_paddle()
  self.resolve_bricks()
  self.resolve_bottom()
}

///|
fn MeteorBreak::update_paddle(self : MeteorBreak, delta_s : Double) -> Unit {
  let mut center = self.paddle_x
  if self.left_held {
    center = center - PADDLE_SPEED * delta_s
  }
  if self.right_held {
    center = center + PADDLE_SPEED * delta_s
  }
  self.set_pointer(center)
}

///|
fn MeteorBreak::resolve_walls(self : MeteorBreak) -> Unit {
  if self.ball_x - BALL_RADIUS < FIELD_LEFT {
    self.ball_x = FIELD_LEFT + BALL_RADIUS
    self.ball_vx = self.ball_vx.abs()
    self.impact(0.8)
  } else if self.ball_x + BALL_RADIUS > FIELD_RIGHT {
    self.ball_x = FIELD_RIGHT - BALL_RADIUS
    self.ball_vx = -self.ball_vx.abs()
    self.impact(0.8)
  }
  if self.ball_y - BALL_RADIUS < FIELD_TOP {
    self.ball_y = FIELD_TOP + BALL_RADIUS
    self.ball_vy = self.ball_vy.abs()
    self.impact(0.8)
  }
}

///|
fn MeteorBreak::resolve_paddle(self : MeteorBreak) -> Unit {
  if self.ball_vy <= 0.0 {
    return
  }
  let paddle = @engine.Aabb::new(
    self.paddle_x - PADDLE_WIDTH / 2.0,
    PADDLE_Y,
    PADDLE_WIDTH,
    PADDLE_HEIGHT,
  )
  let ball = ball_circle(self.ball_x, self.ball_y)
  if ball.overlaps_aabb(paddle) {
    let offset = @engine.clamp(
      (self.ball_x - self.paddle_x) / (PADDLE_WIDTH / 2.0),
      -1.0,
      1.0,
    )
    let angle = offset * 1.02
    let speed = self.ball_speed()
    self.ball_vx = @cmath.sin(angle) * speed
    self.ball_vy = -@cmath.cos(angle) * speed
    self.ball_y = PADDLE_Y - BALL_RADIUS - 1.0
    self.impact(1.6)
  }
}

///|
fn MeteorBreak::resolve_bricks(self : MeteorBreak) -> Unit {
  let ball = ball_circle(self.ball_x, self.ball_y)
  let mut hit_index = -1
  for index in 0..<self.bricks.length() {
    if ball.overlaps_aabb(self.bricks[index].aabb()) {
      hit_index = index
      break
    }
  }
  if hit_index < 0 {
    return
  }
  let brick = self.bricks[hit_index]
  let center_x = brick.x + brick.width / 2.0
  let center_y = brick.y + brick.height / 2.0
  let normalized_x = (self.ball_x - center_x).abs() /
    (brick.width / 2.0).max(0.001)
  let normalized_y = (self.ball_y - center_y).abs() /
    (brick.height / 2.0).max(0.001)
  if normalized_x > normalized_y {
    self.ball_vx = -self.ball_vx
    if self.ball_vx > 0.0 {
      self.ball_x = brick.x - BALL_RADIUS - 1.0
    } else {
      self.ball_x = brick.x + brick.width + BALL_RADIUS + 1.0
    }
  } else {
    self.ball_vy = -self.ball_vy
    if self.ball_vy > 0.0 {
      self.ball_y = brick.y - BALL_RADIUS - 1.0
    } else {
      self.ball_y = brick.y + brick.height + BALL_RADIUS + 1.0
    }
  }
  self.bricks[hit_index].hits = brick.hits - 1
  self.score = self.score + 10 + (2 - brick.row).max(0) * 5
  self.flash = 0.12
  self.impact(0.9)
  if self.bricks[hit_index].hits <= 0 {
    let kept : Array[BreakBrick] = []
    for index in 0..<self.bricks.length() {
      if index != hit_index {
        kept.push(self.bricks[index])
      }
    }
    self.bricks = kept
  }
  if self.bricks.length() == 0 {
    self.phase = Cleared
    self.best = self.best.max(self.score)
    self.camera.shake(14.0, 0.45)
    self.particles.emit(
      @engine.Spark,
      self.ball_x,
      self.ball_y,
      28,
      speed=260.0,
      size=4.0,
      life=0.7,
    )
  }
}

///|
fn MeteorBreak::resolve_bottom(self : MeteorBreak) -> Unit {
  if self.ball_y - BALL_RADIUS <= FIELD_BOTTOM {
    return
  }
  self.lives = self.lives - 1
  self.camera.shake(9.0, 0.35)
  self.flash = 0.7
  self.particles.emit(
    @engine.Debris,
    self.ball_x,
    FIELD_BOTTOM,
    18,
    speed=220.0,
    size=4.0,
    life=0.6,
  )
  if self.lives <= 0 {
    self.phase = GameOver
    self.best = self.best.max(self.score)
    self.ball_attached = false
  } else {
    self.ball_attached = true
    self.ball_x = self.paddle_x
    self.ball_y = PADDLE_Y - PADDLE_HEIGHT - BALL_RADIUS
    self.ball_vx = 0.0
    self.ball_vy = 0.0
  }
}

///|
fn MeteorBreak::impact(self : MeteorBreak, strength : Double) -> Unit {
  self.particles.emit(
    @engine.Spark,
    self.ball_x,
    self.ball_y,
    4 + strength.to_int(),
    speed=130.0 + strength * 60.0,
    size=2.4,
    life=0.28,
  )
  self.camera.shake(strength, 0.10)
}

///|
fn MeteorBreak::build_wave(self : MeteorBreak) -> Unit {
  self.bricks.clear()
  let columns = 7
  let rows = 3 + self.wave.min(2) - 1
  let margin = 56.0
  let gap = 8.0
  let brick_width = (FIELD_RIGHT - FIELD_LEFT - margin * 2.0 - gap * 6.0) / 7.0
  let brick_height = 22.0
  for row in 0..<rows {
    for column in 0..<columns {
      let skip = self.wave > 1 &&
        row == rows - 1 &&
        column % 3 == 2 &&
        self.rng.chance(0.45)
      if !skip {
        let hits = if self.wave > 1 && row == 0 { 2 } else { 1 }
        self.bricks.push(
          BreakBrick::new(
            FIELD_LEFT + margin + column.to_double() * (brick_width + gap),
            124.0 + row.to_double() * (brick_height + 10.0),
            brick_width,
            brick_height,
            row,
            hits~,
          ),
        )
      }
    }
  }
}

///|
pub fn MeteorBreak::replace_bricks(
  self : MeteorBreak,
  bricks : Array[BreakBrick],
) -> Unit {
  self.bricks = bricks
}

///|
/// Places the ball explicitly. This is useful for deterministic tests and for
/// restoring a saved rally without exposing the internal collision loop.
pub fn MeteorBreak::place_ball(
  self : MeteorBreak,
  x : Double,
  y : Double,
  vx : Double,
  vy : Double,
) -> Unit {
  self.phase = Playing
  self.ball_attached = false
  self.ball_x = x
  self.ball_y = y
  self.ball_vx = vx
  self.ball_vy = vy
}

///|
pub fn MeteorBreak::ball_speed(self : MeteorBreak) -> Double {
  420.0 + self.wave.to_double() * 34.0
}

///|
pub fn MeteorBreak::phase(self : MeteorBreak) -> BreakPhase {
  self.phase
}

///|
pub fn MeteorBreak::paddle_x(self : MeteorBreak) -> Double {
  self.paddle_x
}

///|
pub fn MeteorBreak::ball_x(self : MeteorBreak) -> Double {
  self.ball_x
}

///|
pub fn MeteorBreak::ball_y(self : MeteorBreak) -> Double {
  self.ball_y
}

///|
pub fn MeteorBreak::ball_vx(self : MeteorBreak) -> Double {
  self.ball_vx
}

///|
pub fn MeteorBreak::ball_vy(self : MeteorBreak) -> Double {
  self.ball_vy
}

///|
pub fn MeteorBreak::ball_attached(self : MeteorBreak) -> Bool {
  self.ball_attached
}

///|
pub fn MeteorBreak::bricks(self : MeteorBreak) -> Array[BreakBrick] {
  self.bricks
}

///|
pub fn MeteorBreak::lives(self : MeteorBreak) -> Int32 {
  self.lives
}

///|
pub fn MeteorBreak::score(self : MeteorBreak) -> Int32 {
  self.score
}

///|
pub fn MeteorBreak::best(self : MeteorBreak) -> Int32 {
  self.best
}

///|
pub fn MeteorBreak::wave(self : MeteorBreak) -> Int32 {
  self.wave
}

///|
pub fn MeteorBreak::time(self : MeteorBreak) -> Double {
  self.time
}

///|
pub fn MeteorBreak::flash(self : MeteorBreak) -> Double {
  self.flash
}

///|
pub fn MeteorBreak::particles(self : MeteorBreak) -> @engine.ParticleSystem {
  self.particles
}

///|
pub fn MeteorBreak::camera(self : MeteorBreak) -> @engine.Camera {
  self.camera
}

///|
pub fn MeteorBreak::field() -> @engine.Aabb {
  @engine.Aabb::new(
    FIELD_LEFT,
    FIELD_TOP,
    FIELD_RIGHT - FIELD_LEFT,
    FIELD_BOTTOM - FIELD_TOP,
  )
}

///|
pub fn MeteorBreak::paddle() -> @engine.Aabb {
  @engine.Aabb::new(0.0, PADDLE_Y, PADDLE_WIDTH, PADDLE_HEIGHT)
}
