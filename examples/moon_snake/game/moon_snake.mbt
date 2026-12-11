///|
/// Moon Snake is a fixed-grid survival game. Direction changes are queued so a
/// fast double-turn cannot reverse the snake into itself, and food placement is
/// seeded for repeatable demo runs.

///|
#derive(Eq, Debug)
pub(all) enum SnakeDirection {
  Up
  Right
  Down
  Left
}

///|
#derive(Eq, Debug)
pub(all) enum SnakePhase {
  Playing
  GameOver
}

///|
#derive(Eq)
pub(all) struct SnakeCell {
  x : Int32
  y : Int32
}

///|
#derive(Eq)
pub(all) struct SnakeFood {
  x : Int32
  y : Int32
  golden : Bool
}

///|
pub const GRID_COLUMNS : Int32 = 24

///|
pub const GRID_ROWS : Int32 = 16

///|
pub fn direction_for_key(key : String) -> SnakeDirection? {
  match key {
    "ArrowUp" | "KeyW" => Some(Up)
    "ArrowRight" | "KeyD" => Some(Right)
    "ArrowDown" | "KeyS" => Some(Down)
    "ArrowLeft" | "KeyA" => Some(Left)
    _ => None
  }
}

///|
pub fn direction_for_swipe(dx : Double, dy : Double) -> SnakeDirection? {
  if dx.abs() < 18.0 && dy.abs() < 18.0 {
    return None
  }
  if dx.abs() >= dy.abs() {
    if dx > 0.0 {
      Some(Right)
    } else {
      Some(Left)
    }
  } else if dy > 0.0 {
    Some(Down)
  } else {
    Some(Up)
  }
}

///|
fn opposite_direction(left : SnakeDirection, right : SnakeDirection) -> Bool {
  match left {
    Up => right == Down
    Right => right == Left
    Down => right == Up
    Left => right == Right
  }
}

///|
fn offset_for_direction(direction : SnakeDirection) -> (Int32, Int32) {
  match direction {
    Up => (0, -1)
    Right => (1, 0)
    Down => (0, 1)
    Left => (-1, 0)
  }
}

///|
pub struct MoonSnake {
  priv seed : UInt32
  priv mut rng : @engine.Rng
  priv mut phase : SnakePhase
  priv mut body : Array[SnakeCell]
  priv mut direction : SnakeDirection
  priv mut queued : SnakeDirection?
  priv mut food : SnakeFood
  priv mut score : Int32
  priv mut best : Int32
  priv mut foods : Int32
  priv mut step_accumulator : Double
  priv mut time : Double
  priv mut flash : Double
  priv mut last_gain : Int32
  priv particles : @engine.ParticleSystem
  priv mut camera : @engine.Camera
}

///|
fn default_body() -> Array[SnakeCell] {
  [{ x: 11, y: 8, }, { x: 10, y: 8, }, { x: 9, y: 8, }, { x: 8, y: 8, }]
}

///|
fn default_food() -> SnakeFood {
  { x: 16, y: 8, golden: false, }
}

///|
pub fn MoonSnake::new(seed~ : UInt32 = 0x5A4B) -> MoonSnake {
  let game : MoonSnake = {
    seed,
    rng: @engine.Rng::new(seed),
    phase: Playing,
    body: default_body(),
    direction: Right,
    queued: None,
    food: default_food(),
    score: 0,
    best: 0,
    foods: 0,
    step_accumulator: 0.0,
    time: 0.0,
    flash: 0.0,
    last_gain: 0,
    particles: @engine.ParticleSystem::new(seed),
    camera: @engine.Camera::new(),
  }
  game.spawn_food()
  game
}

///|
pub fn MoonSnake::from_state(
  seed~ : UInt32 = 0x5A4B,
  body : Array[SnakeCell],
  direction : SnakeDirection,
  food~ : SnakeFood = default_food(),
) -> MoonSnake {
  let game : MoonSnake = {
    seed,
    rng: @engine.Rng::new(seed),
    phase: Playing,
    body: body.copy(),
    direction,
    queued: None,
    food,
    score: 0,
    best: 0,
    foods: 0,
    step_accumulator: 0.0,
    time: 0.0,
    flash: 0.0,
    last_gain: 0,
    particles: @engine.ParticleSystem::new(seed),
    camera: @engine.Camera::new(),
  }
  game
}

///|
pub fn MoonSnake::restart(self : MoonSnake) -> Unit {
  self.rng = @engine.Rng::new(self.seed)
  self.phase = Playing
  self.body = default_body()
  self.direction = Right
  self.queued = None
  self.food = default_food()
  self.score = 0
  self.foods = 0
  self.step_accumulator = 0.0
  self.time = 0.0
  self.flash = 0.0
  self.last_gain = 0
  self.particles.clear()
  self.camera = @engine.Camera::new()
  self.spawn_food()
}

///|
pub fn MoonSnake::turn(self : MoonSnake, direction : SnakeDirection) -> Bool {
  if self.phase != Playing {
    return false
  }
  let base = match self.queued {
    Some(queued) => queued
    None => self.direction
  }
  if opposite_direction(base, direction) {
    return false
  }
  self.queued = Some(direction)
  true
}

///|
pub fn MoonSnake::handle_key(self : MoonSnake, key : String) -> Bool {
  match direction_for_key(key) {
    Some(direction) => self.turn(direction)
    None => false
  }
}

///|
pub fn MoonSnake::handle_swipe(
  self : MoonSnake,
  dx : Double,
  dy : Double,
) -> Bool {
  match direction_for_swipe(dx, dy) {
    Some(direction) => self.turn(direction)
    None => false
  }
}

///|
pub fn MoonSnake::primary(self : MoonSnake, down : Bool) -> Unit {
  if down && self.phase == GameOver {
    self.restart()
  }
}

///|
pub fn MoonSnake::update(self : MoonSnake, delta_s : Double) -> Unit {
  if delta_s <= 0.0 {
    return
  }
  self.time = self.time + delta_s
  self.flash = (self.flash - delta_s * 3.4).max(0.0)
  self.particles.update(delta_s)
  self.camera.update(delta_s)
  if self.phase != Playing {
    return
  }
  self.step_accumulator = self.step_accumulator + delta_s
  let interval = self.step_interval()
  let mut steps = 0
  while self.step_accumulator >= interval && self.phase == Playing && steps < 8 {
    self.step_accumulator = self.step_accumulator - interval
    self.step()
    steps = steps + 1
  }
}

///|
pub fn MoonSnake::step_interval(self : MoonSnake) -> Double {
  (0.17 - self.foods.to_double() * 0.003).max(0.105)
}

///|
fn MoonSnake::step(self : MoonSnake) -> Unit {
  match self.queued {
    Some(direction) => self.direction = direction
    None => ()
  }
  self.queued = None
  let (dx, dy) = offset_for_direction(self.direction)
  let head = self.body[0]
  let next = { x: head.x + dx, y: head.y + dy, }
  if next.x < 0 || next.x >= GRID_COLUMNS || next.y < 0 || next.y >= GRID_ROWS {
    self.end_game()
    return
  }
  let eating = next.x == self.food.x && next.y == self.food.y
  let limit = if eating {
    self.body.length()
  } else {
    (self.body.length() - 1).max(0)
  }
  for index in 0..<limit {
    if self.body[index].x == next.x && self.body[index].y == next.y {
      self.end_game()
      return
    }
  }
  let next_body : Array[SnakeCell] = [next]
  let keep = if eating {
    self.body.length()
  } else {
    (self.body.length() - 1).max(0)
  }
  for index in 0..<keep {
    next_body.push(self.body[index])
  }
  self.body = next_body
  if eating {
    let points = if self.food.golden { 30 } else { 10 }
    self.score = self.score + points
    self.last_gain = points
    self.foods = self.foods + 1
    self.flash = 0.22
    self.particles.emit(
      if self.food.golden {
        @engine.Crystal
      } else {
        @engine.Spark
      },
      next.x.to_double(),
      next.y.to_double(),
      12,
      speed=130.0,
      size=3.5,
      life=0.45,
    )
    self.camera.shake(2.0, 0.12)
    self.spawn_food()
  }
}

///|
fn MoonSnake::end_game(self : MoonSnake) -> Unit {
  self.phase = GameOver
  self.best = self.best.max(self.score)
  self.camera.shake(10.0, 0.4)
  let head = self.body[0]
  self.particles.emit(
    @engine.Debris,
    head.x.to_double(),
    head.y.to_double(),
    20,
    speed=210.0,
    size=4.0,
    life=0.65,
  )
}

///|
fn MoonSnake::spawn_food(self : MoonSnake) -> Unit {
  let empty : Array[SnakeCell] = []
  for y in 0..<GRID_ROWS {
    for x in 0..<GRID_COLUMNS {
      let mut occupied = false
      for cell in self.body {
        if cell.x == x && cell.y == y {
          occupied = true
          break
        }
      }
      if !occupied {
        empty.push({ x, y, })
      }
    }
  }
  if empty.length() == 0 {
    return
  }
  let pick = (self.rng.unit() * empty.length().to_double()).floor().to_int()
  let cell = empty[pick]
  self.food = { x: cell.x, y: cell.y, golden: self.rng.chance(0.18), }
}

///|
pub fn MoonSnake::body(self : MoonSnake) -> Array[SnakeCell] {
  self.body
}

///|
pub fn MoonSnake::food(self : MoonSnake) -> SnakeFood {
  self.food
}

///|
pub fn MoonSnake::direction(self : MoonSnake) -> SnakeDirection {
  self.direction
}

///|
pub fn MoonSnake::phase(self : MoonSnake) -> SnakePhase {
  self.phase
}

///|
pub fn MoonSnake::score(self : MoonSnake) -> Int32 {
  self.score
}

///|
pub fn MoonSnake::best(self : MoonSnake) -> Int32 {
  self.best
}

///|
pub fn MoonSnake::foods(self : MoonSnake) -> Int32 {
  self.foods
}

///|
pub fn MoonSnake::last_gain(self : MoonSnake) -> Int32 {
  self.last_gain
}

///|
pub fn MoonSnake::time(self : MoonSnake) -> Double {
  self.time
}

///|
pub fn MoonSnake::flash(self : MoonSnake) -> Double {
  self.flash
}

///|
pub fn MoonSnake::particles(self : MoonSnake) -> @engine.ParticleSystem {
  self.particles
}

///|
pub fn MoonSnake::camera(self : MoonSnake) -> @engine.Camera {
  self.camera
}
