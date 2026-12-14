///|
test "raw key codes map to snake actions" {
  assert_eq(
    @game.snake_input_for_key(38, true),
    Some(@game.Direction(@game.Up)),
  )
  assert_eq(
    @game.snake_input_for_key(87, true),
    Some(@game.Direction(@game.Up)),
  )
  assert_eq(
    @game.snake_input_for_key(39, true),
    Some(@game.Direction(@game.Right)),
  )
  assert_eq(
    @game.snake_input_for_key(83, true),
    Some(@game.Direction(@game.Down)),
  )
  assert_eq(
    @game.snake_input_for_key(65, true),
    Some(@game.Direction(@game.Left)),
  )
  assert_eq(@game.snake_input_for_key(32, true), Some(@game.Primary))
  assert_eq(@game.snake_input_for_key(13, true), Some(@game.Primary))
  assert_eq(@game.snake_input_for_key(82, true), Some(@game.Restart))
  assert_eq(@game.snake_input_for_key(38, false), None)
}

///|
test "tap and swipe cross the 24 pixel threshold" {
  let gesture = @game.SwipeGesture::new()
  gesture.down(100.0, 100.0)
  assert_eq(gesture.up(123.0, 100.0), @game.Tap)
  gesture.down(100.0, 100.0)
  assert_eq(gesture.up(124.0, 100.0), @game.Swipe(24.0, 0.0))
  gesture.down(100.0, 100.0)
  gesture.cancel()
  assert_eq(gesture.up(100.0, 100.0), @game.Cancelled)
}
