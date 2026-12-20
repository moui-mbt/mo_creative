///|
test "raw key codes map to platformer controls" {
  assert_eq(@game.platformer_input_for_key(37), Some(@game.Action(0)))
  assert_eq(@game.platformer_input_for_key(65), Some(@game.Action(0)))
  assert_eq(@game.platformer_input_for_key(68), Some(@game.Action(1)))
  assert_eq(@game.platformer_input_for_key(32), Some(@game.Action(2)))
  assert_eq(@game.platformer_input_for_key(87), Some(@game.Action(2)))
  assert_eq(@game.platformer_input_for_key(82), Some(@game.Restart))
  assert_eq(@game.platformer_input_for_key(80), None)
}

///|
test "pointer thirds drive the one-pointer fallback" {
  let game = @game.PlatformerGame::new()
  let pointer = @game.PlatformerPointer::new()
  pointer.down(game, 100.0)
  game.advance_ms(1000.0 / 120.0)
  assert_true(game.body_vx() < 0.0 || game.body_x() < 0.0)
  pointer.up(game, 100.0)
  pointer.down(game, 700.0)
  pointer.pointer_move(game, 800.0)
  pointer.cancel(game)
  assert_false(pointer.is_active())
  @game.clear_platformer_input(game)
}

///|
test "center tap restarts a won run without jumping" {
  let game = @game.PlatformerGame::new()
  game.advance_ms(1000.0 / 120.0)
  game.teleport(game.level().goal_x + 18.0, game.level().goal_y)
  game.advance_ms(1000.0 / 120.0)
  assert_true(game.phase() == @game.Won)
  let pointer = @game.PlatformerPointer::new()
  pointer.down(game, 480.0)
  assert_true(game.phase() == @game.Playing)
  assert_eq(game.coins_collected(), 0)
  assert_eq(game.jumps(), 0)
  pointer.pointer_move(game, 500.0)
  pointer.up(game, 500.0)
  assert_eq(game.jumps(), 0)
  assert_false(pointer.is_active())
}

///|
test "side tap does not restart a won run" {
  let game = @game.PlatformerGame::new()
  game.advance_ms(1000.0 / 120.0)
  game.teleport(game.level().goal_x + 18.0, game.level().goal_y)
  game.advance_ms(1000.0 / 120.0)
  assert_true(game.phase() == @game.Won)
  let pointer = @game.PlatformerPointer::new()
  pointer.down(game, 100.0)
  assert_true(game.phase() == @game.Won)
  pointer.up(game, 100.0)
  pointer.down(game, 480.0)
  assert_true(game.phase() == @game.Playing)
}
