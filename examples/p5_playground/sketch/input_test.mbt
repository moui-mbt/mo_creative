///|
test "p5 key codes select demos, reset, and forward typed keys" {
  assert_eq(@sketch.p5_key_action(49), Some(@sketch.Demo(0)))
  assert_eq(@sketch.p5_key_action(52), Some(@sketch.Demo(3)))
  assert_eq(@sketch.p5_key_action(82), Some(@sketch.Reset))
  assert_eq(@sketch.p5_key_action(78), Some(@sketch.Key("n")))
  assert_eq(@sketch.p5_key_action(32), Some(@sketch.Key(" ")))
  assert_eq(@sketch.p5_key_action(80), None)
}
