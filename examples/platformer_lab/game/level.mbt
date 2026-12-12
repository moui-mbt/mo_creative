///|
/// A small authored level for the motion-kernel demo. The level owns tile
/// occupancy and collectible placement only; movement remains in `motion/`.

///|
pub const TILE_SIZE : Int32 = 32

///|
pub const LEVEL_WIDTH : Int32 = 72

///|
pub const LEVEL_HEIGHT : Int32 = 17

///|
#derive(Eq, Debug)
pub(all) struct CoinSpawn {
  x : Double
  y : Double
}

///|
pub fn CoinSpawn::new(x : Double, y : Double) -> CoinSpawn {
  { x, y, }
}

///|
pub(all) struct Level {
  width : Int32
  height : Int32
  tile_size : Int32
  solids : Array[Bool]
  coins : Array[CoinSpawn]
  spawn_x : Double
  spawn_y : Double
  goal_x : Double
  goal_y : Double
}

///|
fn Level::fill_rect(
  self : Level,
  x : Int32,
  y : Int32,
  width : Int32,
  height : Int32,
) -> Unit {
  for row in y..<(y + height) {
    for column in x..<(x + width) {
      if column >= 0 && column < self.width && row >= 0 && row < self.height {
        self.solids[row * self.width + column] = true
      }
    }
  }
}

///|
fn Level::add_coin(self : Level, tile_x : Int32, surface_row : Int32) -> Unit {
  self.coins.push(
    CoinSpawn::new(
      (tile_x.to_double() + 0.5) * TILE_SIZE.to_double(),
      surface_row.to_double() * TILE_SIZE.to_double() - 20.0,
    ),
  )
}

///|
pub fn Level::demo() -> Level {
  let solids : Array[Bool] = []
  for _ in 0..<(LEVEL_WIDTH * LEVEL_HEIGHT) {
    solids.push(false)
  }
  let level = {
    width: LEVEL_WIDTH,
    height: LEVEL_HEIGHT,
    tile_size: TILE_SIZE,
    solids,
    coins: [],
    spawn_x: 2.5 * TILE_SIZE.to_double(),
    spawn_y: 15.0 * TILE_SIZE.to_double(),
    goal_x: 66.0 * TILE_SIZE.to_double(),
    goal_y: 15.0 * TILE_SIZE.to_double(),
  }
  // Ground runs with three authored gaps.
  level.fill_rect(0, 15, 12, 2)
  level.fill_rect(14, 15, 15, 2)
  level.fill_rect(31, 15, 15, 2)
  level.fill_rect(49, 15, 23, 2)
  // Floating lab platforms, ordered as a readable traversal.
  level.fill_rect(5, 12, 5, 1)
  level.fill_rect(12, 10, 4, 1)
  level.fill_rect(18, 12, 4, 1)
  level.fill_rect(24, 9, 4, 1)
  level.fill_rect(31, 11, 4, 1)
  level.fill_rect(38, 8, 4, 1)
  level.fill_rect(45, 10, 4, 1)
  level.fill_rect(52, 7, 4, 1)
  level.fill_rect(58, 9, 4, 1)
  level.fill_rect(63, 12, 4, 1)
  // Collectibles sit one tile above the surface they reward.
  level.add_coin(6, 12)
  level.add_coin(13, 10)
  level.add_coin(19, 12)
  level.add_coin(25, 9)
  level.add_coin(32, 11)
  level.add_coin(39, 8)
  level.add_coin(46, 10)
  level.add_coin(53, 7)
  level.add_coin(59, 9)
  level.add_coin(64, 12)
  level
}

///|
/// Tile occupancy only. Out-of-bounds horizontal and ceiling coordinates are
/// solid world walls; below the level is intentionally open so the game can
/// detect a fall and respawn.
pub fn Level::solid_at(self : Level, tile_x : Int32, tile_y : Int32) -> Bool {
  if tile_x < 0 || tile_x >= self.width || tile_y < 0 {
    true
  } else if tile_y >= self.height {
    false
  } else {
    self.solids[tile_y * self.width + tile_x]
  }
}

///|
pub fn Level::pixel_width(self : Level) -> Double {
  self.width.to_double() * self.tile_size.to_double()
}

///|
pub fn Level::pixel_height(self : Level) -> Double {
  self.height.to_double() * self.tile_size.to_double()
}
