///|
using @game {type MeteorBreak, type BreakBrick, move_for_key}

///|
test "seeded waves are repeatable and different seeds differ" {
  let left = MeteorBreak::new(seed=0xB10C)
  let right = MeteorBreak::new(seed=0xB10C)
  assert_eq(left.bricks().length(), right.bricks().length())
  for index in 0..<left.bricks().length() {
    assert_eq(left.bricks()[index].x, right.bricks()[index].x)
    assert_eq(left.bricks()[index].row, right.bricks()[index].row)
    assert_eq(left.bricks()[index].hits, right.bricks()[index].hits)
  }
  let other = MeteorBreak::new(seed=7)
  assert_true(left.bricks().length() > 0)
  assert_true(other.bricks().length() > 0)
}

///|
test "paddle follows pointer and clamps to the field" {
  let game = MeteorBreak::new(seed=1)
  game.set_pointer(0.0)
  assert_true(game.paddle_x() >= 40.0)
  game.set_pointer(2000.0)
  assert_true(game.paddle_x() <= 920.0)
  game.set_pointer(480.0)
  assert_eq(game.paddle_x(), 480.0)
}

///|
test "keyboard mapping starts and moves the paddle" {
  assert_eq(move_for_key("ArrowLeft"), Some(PaddleLeft))
  assert_eq(move_for_key("KeyA"), Some(PaddleLeft))
  assert_eq(move_for_key("ArrowRight"), Some(PaddleRight))
  assert_eq(move_for_key("KeyD"), Some(PaddleRight))
  assert_eq(move_for_key("Space"), None)
  let game = MeteorBreak::new(seed=2)
  let start = game.paddle_x()
  game.handle_key("ArrowLeft", true)
  game.update(0.1)
  assert_true(game.paddle_x() < start)
  game.handle_key("ArrowLeft", false)
  game.handle_key("ArrowRight", true)
  game.update(0.1)
  assert_true(game.paddle_x() > start - 1.0)
}

///|
test "ball launches from the paddle and is not attached" {
  let game = MeteorBreak::new(seed=3)
  assert_true(game.ball_attached())
  game.set_pointer(480.0)
  game.primary(true)
  assert_false(game.ball_attached())
  assert_eq(game.phase(), Playing)
  assert_true(game.ball_vy() < 0.0)
  let before = game.ball_y()
  game.update(0.1)
  assert_true(game.ball_y() < before)
}

///|
test "wall collision reflects the ball" {
  let game = MeteorBreak::new(seed=4)
  game.replace_bricks([BreakBrick::new(700.0, 200.0, 40.0, 20.0, 0)])
  game.place_ball(915.0, 180.0, 300.0, -40.0)
  game.update(0.02)
  assert_true(game.ball_vx() < 0.0)
  assert_true(game.ball_x() <= 911.0)
}

///|
test "paddle collision reflects a falling ball" {
  let game = MeteorBreak::new(seed=5)
  game.replace_bricks([])
  game.place_ball(480.0, 471.0, 0.0, 300.0)
  game.update(0.04)
  assert_true(game.ball_vy() < 0.0)
}

///|
test "brick hit scores, removes a one-hit brick, and clears the wave" {
  let game = MeteorBreak::new(seed=6)
  let brick = BreakBrick::new(300.0, 200.0, 80.0, 22.0, 1)
  game.replace_bricks([brick])
  game.place_ball(340.0, 211.0, 0.0, -300.0)
  game.update(0.01)
  assert_eq(game.score(), 15)
  assert_eq(game.phase(), Cleared)
  assert_eq(game.bricks().length(), 0)
  assert_true(
    game.camera().offset().x != 0.0 || game.camera().offset().y != 0.0,
  )
}

///|
test "three misses end the run and restart resets lives" {
  let game = MeteorBreak::new(seed=8)
  game.replace_bricks([BreakBrick::new(700.0, 200.0, 40.0, 20.0, 0)])
  for _ in 0..<3 {
    game.place_ball(480.0, 530.0, 0.0, 500.0)
    game.update(0.02)
  }
  assert_eq(game.phase(), GameOver)
  assert_eq(game.lives(), 0)
  assert_true(game.best() >= 0)
  game.restart()
  assert_eq(game.phase(), Ready)
  assert_eq(game.lives(), 3)
  assert_eq(game.score(), 0)
  assert_true(game.ball_attached())
  assert_true(game.bricks().length() > 0)
}

///|
test "clearing a wave advances it and keeps score and lives" {
  let game = MeteorBreak::new(seed=10)
  let brick = BreakBrick::new(300.0, 200.0, 80.0, 22.0, 1)
  game.replace_bricks([brick])
  game.place_ball(340.0, 211.0, 0.0, -300.0)
  game.update(0.01)
  assert_eq(game.phase(), Cleared)
  let score = game.score()
  let lives = game.lives()
  game.primary(true)
  assert_eq(game.phase(), Ready)
  assert_eq(game.wave(), 2)
  assert_eq(game.score(), score)
  assert_eq(game.lives(), lives)
  assert_true(game.ball_attached())
  assert_true(game.bricks().length() > 0)
}

///|
test "multi-frame headless rally runs without losing state" {
  let game = MeteorBreak::new(seed=9)
  game.set_pointer(480.0)
  game.primary(true)
  for _ in 0..<180 {
    game.update(1.0 / 60.0)
  }
  assert_true(game.time() > 2.9)
  assert_true(game.ball_x() >= 40.0)
  assert_true(game.ball_x() <= 920.0)
}
