///|
test "image new keeps clamping semantics and allocates transparent pixels" {
  let image = @p5.Image::new(2, 2)
  assert_eq(image.width(), 2)
  assert_eq(image.height(), 2)
  assert_eq(
    image.to_rgba(),
    b"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00",
  )
  let empty = @p5.Image::new(-10, -1)
  assert_eq(empty.width(), 0)
  assert_eq(empty.height(), 0)
  assert_eq(empty.to_rgba().length(), 0)
  assert_eq(@p5.Image::new(0, 0).width(), 0)
}

///|
test "image from_rgba validates dimensions and byte length" {
  let image = @p5.Image::from_rgba(2, 1, b"\xFF\x00\x00\xFF\x00\xFF\x00\x80")
  assert_eq(image.width(), 2)
  assert_eq(image.height(), 1)
  assert_eq(image.to_rgba(), b"\xFF\x00\x00\xFF\x00\xFF\x00\x80")
  try {
    ignore(@p5.Image::from_rgba(2, 2, b"\x00"))
    fail("expected ImageError::InvalidLength")
  } catch {
    @p5.ImageError::InvalidLength(expected, actual) => {
      assert_eq(expected, 16L)
      assert_eq(actual, 1)
    }
    _ => fail("unexpected error")
  }
  try {
    ignore(@p5.Image::from_rgba(-1, 1, b""))
    fail("expected ImageError::InvalidSize")
  } catch {
    @p5.ImageError::InvalidSize(width, height) => {
      assert_eq(width, -1)
      assert_eq(height, 1)
    }
    _ => fail("unexpected error")
  }
  try {
    ignore(@p5.Image::from_rgba(2_147_483_647, 2_147_483_647, b""))
    fail("expected ImageError::InvalidSize")
  } catch {
    @p5.ImageError::InvalidSize(width, height) => {
      assert_eq(width, 2_147_483_647)
      assert_eq(height, 2_147_483_647)
    }
    _ => fail("unexpected error")
  }
}

///|
test "image from_rgba copies the caller buffer" {
  let source = FixedArray::make(4, b'\x00')
  source[0] = b'\x0A'
  source[1] = b'\x14'
  source[2] = b'\x1E'
  source[3] = b'\xFF'
  let image = @p5.Image::from_rgba(1, 1, source.unsafe_reinterpret_as_bytes())
  source[0] = b'\x63'
  assert_eq(try! image.get_pixel(0, 0), @p5.Rgba::new(10, 20, 30, a=255))
}

///|
test "image get_pixel and set_pixel cover RGBA channels" {
  let image = @p5.Image::new(2, 2)
  try! image.set_pixel(1, 1, @p5.Rgba::new(255, 128, 0, a=64))
  assert_eq(try! image.get_pixel(1, 1), @p5.Rgba::new(255, 128, 0, a=64))
  assert_eq(
    image.to_rgba(),
    b"\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xFF\x80\x00\x40",
  )
  try! image.set_pixel(0, 1, @p5.Rgba::new(300, -4, 9, a=999))
  assert_eq(try! image.get_pixel(0, 1), @p5.Rgba::new(255, 0, 9, a=255))
  try! image.set_pixel(0, 0, { r: -7, g: 300, b: 128, a: 1_000, })
  assert_eq(try! image.get_pixel(0, 0), @p5.Rgba::new(0, 255, 128, a=255))
}

///|
test "image pixel access reports out-of-bounds coordinates" {
  let image = @p5.Image::new(2, 2)
  try {
    ignore(image.get_pixel(2, 0))
    fail("expected ImageError::OutOfBounds")
  } catch {
    @p5.ImageError::OutOfBounds(x, y) => {
      assert_eq(x, 2)
      assert_eq(y, 0)
    }
    _ => fail("unexpected error")
  }
  try {
    image.set_pixel(-1, 0, @p5.Rgba::new(0, 0, 0))
    fail("expected ImageError::OutOfBounds")
  } catch {
    @p5.ImageError::OutOfBounds(x, y) => {
      assert_eq(x, -1)
      assert_eq(y, 0)
    }
    _ => fail("unexpected error")
  }
}

///|
test "image copy is an independent deep copy" {
  let image = @p5.Image::from_rgba(1, 1, b"\x01\x02\x03\x04")
  let copy = image.copy()
  try! image.set_pixel(0, 0, @p5.Rgba::new(9, 8, 7, a=6))
  assert_eq(try! image.get_pixel(0, 0), @p5.Rgba::new(9, 8, 7, a=6))
  assert_eq(try! copy.get_pixel(0, 0), @p5.Rgba::new(1, 2, 3, a=4))
  assert_eq(copy.width(), image.width())
  assert_eq(copy.height(), image.height())
}

///|
test "rgba channels clamp to 0..=255" {
  assert_eq(@p5.Rgba::new(-5, 300, 128, a=-1), @p5.Rgba::new(0, 255, 128, a=0))
  assert_eq(@p5.Rgba::new(1, 2, 3).a, 255)
}
