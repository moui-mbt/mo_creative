///|
test "raw key codes map to meteor break actions" {
  assert_eq(
    @game.break_input_for_key(37, true),
    Some(@game.Move(@game.PaddleLeft)),
  )
  assert_eq(
    @game.break_input_for_key(65, true),
    Some(@game.Move(@game.PaddleLeft)),
  )
  assert_eq(
    @game.break_input_for_key(68, true),
    Some(@game.Move(@game.PaddleRight)),
  )
  assert_eq(@game.break_input_for_key(32, true), Some(@game.Primary))
  assert_eq(@game.break_input_for_key(87, true), Some(@game.Primary))
  assert_eq(@game.break_input_for_key(82, true), Some(@game.Restart))
  assert_eq(@game.break_input_for_key(82, false), None)
  assert_eq(@game.break_input_for_key(80, true), None)
}

///|
test "held paddle movement is cleared on focus loss" {
  let game = @game.MeteorBreak::new(seed=3)
  let start = game.paddle_x()
  assert_true(@game.apply_break_key(game, 37, true))
  game.update(0.1)
  assert_true(game.paddle_x() < start)
  @game.clear_break_input(game)
  let stopped = game.paddle_x()
  game.update(0.1)
  assert_eq(game.paddle_x(), stopped)
}

///|
test "pointer down launches and pointer up releases" {
  let game = @game.MeteorBreak::new(seed=4)
  @game.apply_break_pointer(game, 480.0, true)
  assert_eq(game.paddle_x(), 480.0)
  assert_false(game.ball_attached())
  @game.apply_break_pointer(game, 500.0, false)
  assert_eq(game.paddle_x(), 500.0)
}
