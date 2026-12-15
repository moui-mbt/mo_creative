///|
test "raw key codes map to runner actions" {
  assert_eq(@game.key_name_for_code(32), Some("Space"))
  assert_eq(@game.key_name_for_code(68), Some("KeyD"))
  assert_eq(@game.key_name_for_code(16), Some("ShiftLeft"))
  assert_eq(@game.key_code_action(32, true), Some(@game.Press))
  assert_eq(@game.key_code_action(87, true), Some(@game.Press))
  assert_eq(@game.key_code_action(32, false), Some(@game.Release))
  assert_eq(@game.key_code_action(68, true), Some(@game.Dash))
  assert_eq(@game.key_code_action(80, true), Some(@game.Pause))
  assert_eq(@game.key_code_action(27, true), Some(@game.Pause))
  assert_eq(@game.key_code_action(82, true), Some(@game.Restart))
  assert_eq(@game.key_code_action(13, true), None)
}
