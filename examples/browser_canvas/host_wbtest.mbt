///|
test "logical size clamping helpers bound finite values and replace non-finite values" {
  assert_eq(clamp_logical_width(1280.0), 1280.0)
  assert_eq(clamp_logical_width(100.0), 320.0)
  assert_eq(clamp_logical_width(-10.0), 320.0)
  assert_eq(clamp_logical_width(1920.0), 1920.0)
  assert_eq(clamp_logical_width(4000.0), 1920.0)
  assert_eq(clamp_logical_height(720.0), 720.0)
  assert_eq(clamp_logical_height(100.0), 240.0)
  assert_eq(clamp_logical_height(-10.0), 240.0)
  assert_eq(clamp_logical_height(1920.0), 1920.0)
  assert_eq(clamp_logical_height(4000.0), 1920.0)

  let infinity = 1.0e309
  let nan = infinity - infinity
  assert_eq(clamp_logical_width(nan), 960.0)
  assert_eq(clamp_logical_width(infinity), 960.0)
  assert_eq(clamp_logical_width(-infinity), 960.0)
  assert_eq(clamp_logical_height(nan), 540.0)
  assert_eq(clamp_logical_height(infinity), 540.0)
  assert_eq(clamp_logical_height(-infinity), 540.0)
}
