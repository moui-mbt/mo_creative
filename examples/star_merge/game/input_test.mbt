///|
test "raw key codes map to star merge actions" {
  assert_eq(
    @game.merge_input_for_key(37, true),
    Some(@game.Direction(@game.Left)),
  )
  assert_eq(
    @game.merge_input_for_key(65, true),
    Some(@game.Direction(@game.Left)),
  )
  assert_eq(
    @game.merge_input_for_key(39, true),
    Some(@game.Direction(@game.Right)),
  )
  assert_eq(
    @game.merge_input_for_key(87, true),
    Some(@game.Direction(@game.Up)),
  )
  assert_eq(
    @game.merge_input_for_key(83, true),
    Some(@game.Direction(@game.Down)),
  )
  assert_eq(@game.merge_input_for_key(32, true), Some(@game.Primary))
  assert_eq(@game.merge_input_for_key(13, true), Some(@game.Primary))
  assert_eq(@game.merge_input_for_key(82, true), Some(@game.Restart))
  assert_eq(@game.merge_input_for_key(82, false), None)
  assert_eq(@game.merge_input_for_key(80, true), None)
}

///|
test "tap and swipe cross the 24 pixel threshold" {
  let gesture = @game.SwipeGesture::new()
  gesture.down(100.0, 100.0)
  assert_eq(gesture.up(100.0, 100.0), @game.Tap)
  gesture.down(100.0, 100.0)
  assert_eq(gesture.up(123.0, 100.0), @game.Tap)
  gesture.down(100.0, 100.0)
  assert_eq(gesture.up(124.0, 100.0), @game.Swipe(24.0, 0.0))
  gesture.down(100.0, 100.0)
  gesture.drag(300.0, 100.0)
  assert_eq(gesture.up(300.0, 100.0), @game.Swipe(200.0, 0.0))
}

///|
test "cancelled gestures do not become taps" {
  let gesture = @game.SwipeGesture::new()
  gesture.down(40.0, 50.0)
  gesture.cancel()
  assert_false(gesture.is_active())
  assert_eq(gesture.up(40.0, 50.0), @game.Cancelled)
}
