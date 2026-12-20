///|
using @game {
  type Game,
  type LevelGenerator,
  type Runner,
  type ScoreState,
  action_for_event,
  key_action,
}

///|
test "seeded chunks repeat and keep jumpable spacing" {
  let a = LevelGenerator::new(0xB11B, ground_y=432.0)
  let b = LevelGenerator::new(0xB11B, ground_y=432.0)
  let mut previous = 0.0
  for index in 0..<24 {
    let left = a.next_chunk()
    let right = b.next_chunk()
    assert_eq(left.start_x, right.start_x)
    assert_eq(left.obstacles.length(), right.obstacles.length())
    assert_eq(left.obstacles[0].kind, right.obstacles[0].kind)
    assert_eq(left.obstacles[0].height, right.obstacles[0].height)
    assert_eq(left.crystals.length(), right.crystals.length())
    if index > 0 {
      assert_true(left.start_x - previous >= 330.0)
    }
    previous = left.start_x
    assert_true(left.end_x > left.start_x)
  }
}

///|
test "different seeds produce different worlds" {
  let a = LevelGenerator::new(0xB11B, ground_y=432.0)
  let b = LevelGenerator::new(99, ground_y=432.0)
  let mut differs = false
  for _ in 0..<8 {
    let left = a.next_chunk()
    let right = b.next_chunk()
    if left.obstacles[0].kind != right.obstacles[0].kind ||
      (left.obstacles[0].height - right.obstacles[0].height).abs() > 0.01 {
      differs = true
    }
  }
  assert_true(differs)
}

///|
test "runner input maps keys and pointer events" {
  assert_eq(key_action("Space", true), Some(Press))
  assert_eq(key_action("ArrowUp", false), Some(Release))
  assert_eq(key_action("KeyD", true), Some(Dash))
  assert_eq(key_action("KeyD", false), None)
  assert_eq(key_action("KeyR", true), Some(Restart))
  assert_eq(key_action("KeyP", true), Some(Pause))
  assert_eq(key_action("KeyQ", true), None)
  assert_eq(action_for_event(@engine.pointer_event(false)), Some(Release))
  assert_eq(action_for_event(@engine.key_event("KeyD", true)), Some(Dash))
  assert_eq(action_for_event(@engine.key_event("KeyD", false)), None)
}

///|
test "score combo multiplies crystals and decays" {
  let score = ScoreState::new()
  assert_eq(score.register_crystal(100), 100)
  assert_eq(score.register_crystal(100), 100)
  assert_eq(score.register_crystal(100), 200)
  assert_eq(score.register_crystal(100), 200)
  assert_eq(score.score(), 600)
  assert_eq(score.combo(), 4)
  assert_eq(score.multiplier(), 2)
  score.update(2.5)
  assert_eq(score.combo(), 0)
  assert_eq(score.multiplier(), 1)
  score.finish()
  assert_eq(score.best(), 600)
}

///|
test "game moves through attract, playing, game over, restart" {
  let game = Game::new()
  assert_eq(game.phase(), Attract)
  game.handle(Press)
  assert_eq(game.phase(), Playing)
  game.handle(Press)
  assert_false(game.player().on_ground)
  let mut frames = 0
  while game.phase() != GameOver && frames < 600 {
    game.update(1.0 / 60.0)
    frames += 1
  }
  assert_eq(game.phase(), GameOver)
  let crashed_distance = game.distance_px()
  game.handle(Press)
  assert_eq(game.phase(), GameOver)
  game.update(0.7)
  game.handle(Press)
  assert_eq(game.phase(), Playing)
  assert_true(game.distance_px() < crashed_distance)
  assert_eq(game.player().y, game.config().ground_y)
}

///|
test "tap jump, second tap air dash, and hold dash" {
  let game = Game::new()
  game.handle(Press)
  game.handle(Press)
  assert_false(game.player().on_ground)
  game.handle(Release)
  game.update(0.08)
  game.handle(Press)
  assert_true(game.player().dash_time > 0.0)
  let game2 = Game::new()
  game2.handle(Press)
  game2.handle(Press)
  game2.update(0.20)
  assert_true(game2.player().dash_time > 0.0)
}

///|
test "pause freezes simulation" {
  let game = Game::new()
  game.handle(Press)
  for _ in 0..<30 {
    game.update(1.0 / 60.0)
  }
  game.handle(Pause)
  assert_eq(game.phase(), Paused)
  let distance = game.distance_px()
  game.update(2.0)
  assert_eq(game.distance_px(), distance)
  game.handle(Press)
  assert_eq(game.phase(), Playing)
}

///|
test "restart resets an active run and resumes from pause" {
  let game = Game::new()
  game.handle(Press)
  for _ in 0..<40 {
    game.update(1.0 / 60.0)
  }
  assert_eq(game.phase(), Playing)
  assert_true(game.distance_px() > 0.0)
  game.handle(Restart)
  assert_eq(game.phase(), Playing)
  assert_eq(game.distance_px(), 0.0)
  assert_eq(game.player().y, game.config().ground_y)
  game.handle(Pause)
  assert_eq(game.phase(), Paused)
  game.handle(Restart)
  assert_eq(game.phase(), Playing)
}

///|
test "attract mode is a headless multi-frame smoke run" {
  let game = Game::new()
  let before = game.distance_px()
  for _ in 0..<600 {
    game.update(1.0 / 60.0)
  }
  assert_eq(game.phase(), Attract)
  assert_true(game.distance_px() > before + 1000.0)
  assert_true(game.obstacles().length() > 0)
  assert_true(game.crystals().length() > 0)
}

///|
test "runner advances at most four fixed steps and counts frames" {
  let runner = Runner::new(seed=0xB11B)
  runner.handle_event(@engine.pointer_event(true))
  runner.handle_event(@engine.pointer_event(false))
  runner.advance(1000.0)
  runner.advance(1160.0)
  runner.advance(3000.0)
  assert_eq(runner.frames(), 3)
  assert_true(runner.game().distance_px() > 0.0)
  assert_eq(runner.game().phase(), Playing)
}
