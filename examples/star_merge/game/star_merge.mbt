///|
/// A 4x4 merge puzzle. Cells store tile exponents: 0 is empty, 1 is 2,
/// 2 is 4, and so on. Keeping the exponent instead of the displayed value
/// makes merge checks and deterministic scoring cheap.

///|
#derive(Eq, Debug)
pub(all) enum MergeDirection {
  Left
  Right
  Up
  Down
}

///|
#derive(Eq, Debug)
pub(all) enum MergePhase {
  Playing
  GameOver
}

///|
pub fn direction_for_key(key : String) -> MergeDirection? {
  match key {
    "ArrowLeft" | "KeyA" => Some(Left)
    "ArrowRight" | "KeyD" => Some(Right)
    "ArrowUp" | "KeyW" => Some(Up)
    "ArrowDown" | "KeyS" => Some(Down)
    _ => None
  }
}

///|
pub fn direction_for_swipe(dx : Double, dy : Double) -> MergeDirection? {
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
fn slide_line(line : Array[Int32]) -> (Array[Int32], Int32, Int32) {
  let compact : Array[Int32] = []
  for value in line {
    if value != 0 {
      compact.push(value)
    }
  }
  let merged : Array[Int32] = []
  let mut gain = 0
  let mut merges = 0
  let mut index = 0
  while index < compact.length() {
    if index + 1 < compact.length() && compact[index] == compact[index + 1] {
      let level = compact[index] + 1
      merged.push(level)
      gain = gain + (1 << level)
      merges = merges + 1
      index = index + 2
    } else {
      merged.push(compact[index])
      index = index + 1
    }
  }
  while merged.length() < 4 {
    merged.push(0)
  }
  (merged, gain, merges)
}

///|
fn read_line(
  board : Array[Int32],
  direction : MergeDirection,
  line : Int32,
) -> Array[Int32] {
  let values : Array[Int32] = []
  match direction {
    Left =>
      for column in 0..<4 {
        values.push(board[line * 4 + column])
      }
    Right =>
      for column in 0..<4 {
        values.push(board[line * 4 + (3 - column)])
      }
    Up =>
      for row in 0..<4 {
        values.push(board[row * 4 + line])
      }
    Down =>
      for row in 0..<4 {
        values.push(board[(3 - row) * 4 + line])
      }
  }
  values
}

///|
fn write_line(
  board : Array[Int32],
  direction : MergeDirection,
  line : Int32,
  values : Array[Int32],
) -> Unit {
  match direction {
    Left =>
      for column in 0..<4 {
        board[line * 4 + column] = values[column]
      }
    Right =>
      for column in 0..<4 {
        board[line * 4 + (3 - column)] = values[column]
      }
    Up =>
      for row in 0..<4 {
        board[row * 4 + line] = values[row]
      }
    Down =>
      for row in 0..<4 {
        board[(3 - row) * 4 + line] = values[row]
      }
  }
}

///|
pub struct StarMerge {
  priv seed : UInt32
  priv mut rng : @engine.Rng
  priv mut board : Array[Int32]
  priv mut phase : MergePhase
  priv mut score : Int32
  priv mut best : Int32
  priv mut moves : Int32
  priv mut merges : Int32
  priv mut last_gain : Int32
  priv mut flash : Double
  priv mut time : Double
  priv mut hint_time : Double
  priv particles : @engine.ParticleSystem
  priv mut camera : @engine.Camera
}

///|
pub fn StarMerge::new(seed~ : UInt32 = 0x2048) -> StarMerge {
  let game : StarMerge = {
    seed,
    rng: @engine.Rng::new(seed),
    board: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    phase: Playing,
    score: 0,
    best: 0,
    moves: 0,
    merges: 0,
    last_gain: 0,
    flash: 0.0,
    time: 0.0,
    hint_time: 0.0,
    particles: @engine.ParticleSystem::new(seed),
    camera: @engine.Camera::new(),
  }
  game.spawn_tile()
  game.spawn_tile()
  game
}

///|
/// Builds a deterministic puzzle from an explicit 16-cell board. This is useful
/// for tests, replay tools, and saved-board restores; it does not spawn tiles.
pub fn StarMerge::from_cells(
  seed~ : UInt32 = 0x2048,
  cells : Array[Int32],
) -> StarMerge {
  let board = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  for index in 0..<cells.length().min(16) {
    board[index] = cells[index].max(0)
  }
  {
    seed,
    rng: @engine.Rng::new(seed),
    board,
    phase: Playing,
    score: 0,
    best: 0,
    moves: 0,
    merges: 0,
    last_gain: 0,
    flash: 0.0,
    time: 0.0,
    hint_time: 0.0,
    particles: @engine.ParticleSystem::new(seed),
    camera: @engine.Camera::new(),
  }
}

///|
/// Pure line slide helper exposed for tests and deterministic puzzle tools.
pub fn slide_values(line : Array[Int32]) -> (Array[Int32], Int32, Int32) {
  slide_line(line)
}

///|
pub fn StarMerge::restart(self : StarMerge) -> Unit {
  self.board = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  self.rng = @engine.Rng::new(self.seed)
  self.phase = Playing
  self.score = 0
  self.moves = 0
  self.merges = 0
  self.last_gain = 0
  self.flash = 0.0
  self.time = 0.0
  self.hint_time = 0.0
  self.particles.clear()
  self.camera = @engine.Camera::new()
  self.spawn_tile()
  self.spawn_tile()
}

///|
pub fn StarMerge::shift(self : StarMerge, direction : MergeDirection) -> Bool {
  if self.phase != Playing {
    return false
  }
  if !self.can_move() {
    self.end_game()
    return false
  }
  let before = self.board.copy()
  let mut gain = 0
  let mut line_merges = 0
  for line in 0..<4 {
    let (values, line_gain, merges) = slide_line(
      read_line(self.board, direction, line),
    )
    write_line(self.board, direction, line, values)
    gain = gain + line_gain
    line_merges = line_merges + merges
  }
  let mut changed = false
  for index in 0..<16 {
    if before[index] != self.board[index] {
      changed = true
    }
  }
  if !changed {
    return false
  }
  self.score = self.score + gain
  self.last_gain = gain
  self.merges = self.merges + line_merges
  self.moves = self.moves + 1
  self.flash = 0.22
  self.spawn_tile()
  if gain > 0 {
    self.particles.emit(
      @engine.Crystal,
      480.0,
      250.0,
      10 + line_merges.min(6),
      speed=160.0,
      size=4.0,
      life=0.48,
    )
    self.camera.shake(3.0 + line_merges.to_double(), 0.18)
  }
  if !self.can_move() {
    self.end_game()
  }
  true
}

///|
pub fn StarMerge::handle_key(self : StarMerge, key : String) -> Bool {
  match direction_for_key(key) {
    Some(direction) => self.shift(direction)
    None => false
  }
}

///|
pub fn StarMerge::handle_swipe(
  self : StarMerge,
  dx : Double,
  dy : Double,
) -> Bool {
  match direction_for_swipe(dx, dy) {
    Some(direction) => self.shift(direction)
    None => false
  }
}

///|
pub fn StarMerge::update(self : StarMerge, delta_s : Double) -> Unit {
  if delta_s <= 0.0 {
    return
  }
  self.time = self.time + delta_s
  self.hint_time = self.hint_time + delta_s
  self.flash = (self.flash - delta_s * 3.2).max(0.0)
  self.particles.update(delta_s)
  self.camera.update(delta_s)
}

///|
fn StarMerge::end_game(self : StarMerge) -> Unit {
  self.phase = GameOver
  self.best = self.best.max(self.score)
  self.camera.shake(10.0, 0.35)
}

///|
fn StarMerge::spawn_tile(self : StarMerge) -> Unit {
  let empty : Array[Int32] = []
  for index in 0..<16 {
    if self.board[index] == 0 {
      empty.push(index)
    }
  }
  if empty.length() == 0 {
    return
  }
  let pick = (self.rng.unit() * empty.length().to_double()).floor().to_int()
  let level = if self.rng.chance(0.85) { 1 } else { 2 }
  self.board[empty[pick]] = level
}

///|
fn StarMerge::can_move(self : StarMerge) -> Bool {
  for index in 0..<16 {
    if self.board[index] == 0 {
      return true
    }
  }
  for row in 0..<4 {
    for column in 0..<3 {
      if self.board[row * 4 + column] == self.board[row * 4 + column + 1] {
        return true
      }
    }
  }
  for column in 0..<4 {
    for row in 0..<3 {
      if self.board[row * 4 + column] == self.board[(row + 1) * 4 + column] {
        return true
      }
    }
  }
  false
}

///|
pub fn StarMerge::board(self : StarMerge) -> Array[Int32] {
  self.board
}

///|
pub fn StarMerge::phase(self : StarMerge) -> MergePhase {
  self.phase
}

///|
pub fn StarMerge::score(self : StarMerge) -> Int32 {
  self.score
}

///|
pub fn StarMerge::best(self : StarMerge) -> Int32 {
  self.best
}

///|
pub fn StarMerge::moves(self : StarMerge) -> Int32 {
  self.moves
}

///|
pub fn StarMerge::merges(self : StarMerge) -> Int32 {
  self.merges
}

///|
pub fn StarMerge::last_gain(self : StarMerge) -> Int32 {
  self.last_gain
}

///|
pub fn StarMerge::flash(self : StarMerge) -> Double {
  self.flash
}

///|
pub fn StarMerge::time(self : StarMerge) -> Double {
  self.time
}

///|
pub fn StarMerge::hint_time(self : StarMerge) -> Double {
  self.hint_time
}

///|
pub fn StarMerge::camera(self : StarMerge) -> @engine.Camera {
  self.camera
}

///|
pub fn StarMerge::particles(self : StarMerge) -> @engine.ParticleSystem {
  self.particles
}

///|
pub fn tile_value(level : Int32) -> Int32 {
  if level <= 0 {
    0
  } else {
    1 << level
  }
}
