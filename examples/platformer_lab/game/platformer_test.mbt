///|
using @game {type Level, type PlatformerGame}

///|
fn ticks(game : PlatformerGame, count : Int32) -> Unit {
  for _ in 0..<count {
    game.advance_ms(1000.0 / 120.0)
  }
}

///|
test "demo level has gaps, platforms, coins, and a reachable goal" {
  let level = Level::demo()
  assert_eq(level.width, 72)
  assert_eq(level.height, 17)
  assert_true(level.solid_at(0, 15))
  assert_true(!level.solid_at(12, 15))
  assert_true(!level.solid_at(29, 15))
  assert_true(level.solid_at(5, 12))
  assert_true(level.solid_at(45, 10))
  assert_eq(level.coins.length(), 10)
  assert_true(level.goal_x > 2000.0)
}

///|
test "player settles on the ground and jump arcs back" {
  let game = PlatformerGame::new()
  ticks(game, 16)
  assert_true(game.on_ground())
  let ground = game.body_y()
  game.handle_action(2, true)
  ticks(game, 1)
  assert_true(game.body_vy() < 0.0)
  assert_true(game.jumps() == 1)
  ticks(game, 120)
  assert_true(game.on_ground())
  assert_eq(game.body_y(), ground)
  game.handle_action(2, false)
}

///|
test "coyote time keeps a late jump alive after walking off a ledge" {
  let game = PlatformerGame::new()
  ticks(game, 16)
  game.handle_action(1, true)
  let mut found = false
  for _ in 0..<160 {
    ticks(game, 1)
    if !game.on_ground() && game.coyote() > 0 {
      game.handle_action(2, true)
      ticks(game, 1)
      assert_true(game.body_vy() < 0.0)
      found = true
      break
    }
  }
  assert_true(found)
}

///|
test "jump buffer survives a short airborne window and fires on landing" {
  let game = PlatformerGame::new()
  ticks(game, 16)
  game.handle_action(2, true)
  ticks(game, 1)
  game.handle_action(2, false)
  ticks(game, 19)
  assert_true(!game.on_ground())
  game.handle_action(2, true)
  ticks(game, 1)
  assert_true(game.buffer() > 0)
  assert_true(game.jumps() == 1)
  ticks(game, 120)
  assert_true(game.on_ground())
  assert_true(game.jumps() == 2)
}

///|
test "collecting a coin and reaching the goal changes game state" {
  let game = PlatformerGame::new()
  ticks(game, 16)
  game.teleport(game.coins()[0].x, game.coins()[0].y + 14.0)
  ticks(game, 1)
  assert_true(game.coins()[0].collected)
  assert_eq(game.coins_collected(), 1)
  game.teleport(game.level().goal_x + 18.0, game.level().goal_y)
  ticks(game, 1)
  assert_true(game.phase() == Won)
}

///|
test "restart resets the run and coins" {
  let game = PlatformerGame::new()
  ticks(game, 16)
  game.handle_action(2, true)
  ticks(game, 10)
  game.handle_action(2, false)
  game.teleport(game.level().goal_x + 18.0, game.level().goal_y)
  ticks(game, 1)
  assert_true(game.phase() == Won)
  game.restart()
  assert_true(game.phase() == Playing)
  assert_eq(game.coins_collected(), 0)
  assert_eq(game.jumps(), 0)
  assert_eq(game.body_x(), game.level().spawn_x)
}

///|
test "deterministic replay produces the same state" {
  let left = PlatformerGame::new()
  let right = PlatformerGame::new()
  for tick in 0..<600 {
    let input = tick % 40 < 22
    left.handle_key("ArrowRight", input)
    right.handle_key("ArrowRight", input)
    if tick % 31 == 0 {
      left.handle_key("Space", true)
      right.handle_key("Space", true)
    }
    if tick % 31 == 7 {
      left.handle_key("Space", false)
      right.handle_key("Space", false)
    }
    ticks(left, 1)
    ticks(right, 1)
  }
  assert_eq(left.body_x(), right.body_x())
  assert_eq(left.body_y(), right.body_y())
  assert_eq(left.coins_collected(), right.coins_collected())
}

///|
test "non-finite host timestamps do not poison the platformer clock" {
  let game = PlatformerGame::new()
  game.advance(1000.0)
  assert_eq(game.ticks(), 0)
  game.advance(1.0 / 0.0)
  game.advance(0.0 / 0.0)
  game.advance(-1.0 / 0.0)
  assert_eq(game.ticks(), 0)
  assert_true(game.time() == 0.0)
  game.advance(1016.6666666667)
  assert_eq(game.ticks(), 2)
  assert_true(game.time() > 0.0)
}
