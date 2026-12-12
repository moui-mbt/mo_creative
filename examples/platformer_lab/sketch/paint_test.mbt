///|
using @sketch {paint}

///|
using @game {type PlatformerGame}

///|
test "paint produces a deterministic non-empty frame" {
  let left_recorder = @p5.Recorder::new()
  let left_sketch = @p5.Sketch::new(left_recorder as &@p5.Surface, 960.0, 540.0)
  let left_game = PlatformerGame::new()
  paint(left_sketch, left_game)
  let left = left_recorder.snapshot()
  assert_true(left.length() > 200)
  assert_true(left.any(event => event.contains("PLATFORMER LAB")))
  assert_true(left.any(event => event.contains("NO TUNNELING")))
  let right_recorder = @p5.Recorder::new()
  let right_sketch = @p5.Sketch::new(
    right_recorder as &@p5.Surface,
    960.0,
    540.0,
  )
  let right_game = PlatformerGame::new()
  paint(right_sketch, right_game)
  assert_eq(left, right_recorder.snapshot())
}

///|
test "win overlay renders after reaching the goal" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let game = PlatformerGame::new()
  for _ in 0..<16 {
    game.advance_ms(1000.0 / 120.0)
  }
  game.teleport(game.level().goal_x + 18.0, game.level().goal_y)
  game.advance_ms(1000.0 / 120.0)
  paint(sketch, game)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("VAULT REACHED")))
}
