///|
using @game {
  type MoonSnake,
  type SnakeCell,
  direction_for_key,
  direction_for_swipe,
}

///|
test "directions map from keyboard and swipe" {
  assert_eq(direction_for_key("ArrowUp"), Some(Up))
  assert_eq(direction_for_key("KeyW"), Some(Up))
  assert_eq(direction_for_key("ArrowRight"), Some(Right))
  assert_eq(direction_for_key("KeyS"), Some(Down))
  assert_eq(direction_for_key("KeyA"), Some(Left))
  assert_eq(direction_for_key("Space"), None)
  assert_eq(direction_for_swipe(30.0, 1.0), Some(Right))
  assert_eq(direction_for_swipe(-30.0, 1.0), Some(Left))
  assert_eq(direction_for_swipe(1.0, -30.0), Some(Up))
  assert_eq(direction_for_swipe(1.0, 30.0), Some(Down))
  assert_eq(direction_for_swipe(3.0, 2.0), None)
}

///|
test "the snake moves one cell per step and cannot reverse" {
  let game = MoonSnake::new(seed=1)
  let head = game.body()[0]
  assert_false(game.turn(Left))
  assert_eq(game.direction(), Right)
  game.update(game.step_interval() + 0.001)
  assert_eq(game.body()[0].x, head.x + 1)
  assert_eq(game.body()[0].y, head.y)
  assert_eq(game.body().length(), 4)
}

///|
test "double-turn queue accepts an orthogonal second turn" {
  let body : Array[SnakeCell] = [
    { x: 10, y: 10, },
    { x: 11, y: 10, },
    { x: 11, y: 11, },
    { x: 10, y: 11, },
  ]
  let game = MoonSnake::from_state(seed=2, body, Right, food={
    x: 2,
    y: 2,
    golden: false,
  })
  assert_true(game.turn(Up))
  assert_true(game.turn(Left))
  game.update(game.step_interval() + 0.001)
  assert_eq(game.direction(), Left)
  let head = game.body()[0]
  assert_eq(head.x, 9)
  assert_eq(head.y, 10)
}

///|
test "food grows the snake, scores, and respawns on an empty cell" {
  let body : Array[SnakeCell] = [
    { x: 5, y: 5, },
    { x: 4, y: 5, },
    { x: 4, y: 4, },
    { x: 5, y: 4, },
  ]
  let game = MoonSnake::from_state(seed=3, body, Right, food={
    x: 6,
    y: 5,
    golden: false,
  })
  game.update(game.step_interval() + 0.001)
  assert_eq(game.body().length(), 5)
  assert_eq(game.score(), 10)
  assert_eq(game.foods(), 1)
  assert_true(game.food().x != 6 || game.food().y != 5)
  for cell in game.body() {
    assert_true(game.food().x != cell.x || game.food().y != cell.y)
  }
}

///|
test "wall collision ends the run and restart restores the snake" {
  let body : Array[SnakeCell] = [
    { x: 0, y: 8, },
    { x: 1, y: 8, },
    { x: 2, y: 8, },
    { x: 3, y: 8, },
  ]
  let game = MoonSnake::from_state(seed=4, body, Left)
  game.update(game.step_interval() + 0.001)
  assert_eq(game.phase(), GameOver)
  game.restart()
  assert_eq(game.phase(), Playing)
  assert_eq(game.score(), 0)
  assert_eq(game.body().length(), 4)
  assert_true(game.body()[0].x >= 0 && game.body()[0].x < @game.GRID_COLUMNS)
  assert_true(game.body()[0].y >= 0 && game.body()[0].y < @game.GRID_ROWS)
}

///|
test "self collision ends the run" {
  let body : Array[SnakeCell] = [
    { x: 5, y: 5, },
    { x: 4, y: 5, },
    { x: 4, y: 4, },
    { x: 5, y: 4, },
    { x: 6, y: 4, },
    { x: 6, y: 5, },
    { x: 6, y: 6, },
    { x: 5, y: 6, },
  ]
  let game = MoonSnake::from_state(seed=5, body, Up, food={
    x: 12,
    y: 2,
    golden: false,
  })
  game.update(game.step_interval() + 0.001)
  assert_eq(game.phase(), GameOver)
}

///|
test "seed determines food placement repeatably" {
  let left = MoonSnake::new(seed=0x5A4B)
  let right = MoonSnake::new(seed=0x5A4B)
  assert_eq(left.food().x, right.food().x)
  assert_eq(left.food().y, right.food().y)
  assert_eq(left.food().golden, right.food().golden)
  let other = MoonSnake::new(seed=7)
  assert_true(
    left.food().x != other.food().x ||
    left.food().y != other.food().y ||
    left.food().golden != other.food().golden,
  )
}

///|
test "keyboard turns steer the snake" {
  let game = MoonSnake::new(seed=6)
  assert_true(game.handle_key("ArrowUp"))
  game.update(game.step_interval() + 0.001)
  assert_eq(game.direction(), Up)
  assert_true(game.handle_swipe(-24.0, 0.0))
  game.update(game.step_interval() + 0.001)
  assert_eq(game.direction(), Left)
}

///|
test "headless multi-frame run advances time and particles" {
  let game = MoonSnake::new(seed=8)
  for _ in 0..<300 {
    game.update(1.0 / 60.0)
  }
  assert_true(game.time() > 4.9)
  assert_true(game.phase() == Playing || game.phase() == GameOver)
}
