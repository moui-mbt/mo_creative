///|
test "image handles expose size, clamping, and copying only" {
  let image = @p5.Image::new(320, 180)
  assert_eq(image.width(), 320)
  assert_eq(image.height(), 180)
  let copy = image.copy()
  assert_eq(copy.width(), image.width())
  assert_eq(copy.height(), image.height())
  let empty = @p5.Image::new(-10, -1)
  assert_eq(empty.width(), 0)
  assert_eq(empty.height(), 0)
  assert_eq(@p5.Image::new(0, 0).width(), 0)
}
