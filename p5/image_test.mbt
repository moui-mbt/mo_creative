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
test "image content digest is stable, copy-preserving, and invalidated by edits" {
  let image = @p5.Image::from_rgba(1, 1, b"\x01\x02\x03\x04")
  let digest = image.content_digest()
  assert_eq(digest.to_uint(), 0x5734_A87DU)
  assert_eq(digest >> 32, 0xB5D3_AB59U.to_uint64())
  assert_eq(image.content_digest(), digest)
  let copy = image.copy()
  assert_eq(copy.content_digest(), digest)
  try! image.set_pixel(0, 0, @p5.Rgba::new(9, 8, 7, a=6))
  assert_true(image.content_digest() != digest)
  assert_eq(copy.content_digest(), digest)
}

///|
test "image content digest invalidates on resize and in-place filters" {
  let image = @p5.Image::from_rgba(2, 1, b"\xFF\x00\x00\x0A\x00\xFF\x00\x14")
  let digest = image.content_digest()
  let gray = image.filter(@p5.Filter::Gray)
  assert_true(gray.content_digest() != digest)
  image.filter_in_place(@p5.Filter::Invert)
  assert_true(image.content_digest() != digest)
  image.resize(1, 1)
  assert_true(image.content_digest() != digest)
}

///|
test "rgba channels clamp to 0..=255" {
  assert_eq(@p5.Rgba::new(-5, 300, 128, a=-1), @p5.Rgba::new(0, 255, 128, a=0))
  assert_eq(@p5.Rgba::new(1, 2, 3).a, 255)
}

///|
test "image grayscale uses BT.601 weights, preserves alpha, and returns a copy" {
  let image = @p5.Image::from_rgba(
    4, 1, b"\xFF\x00\x00\x0A\x00\xFF\x00\x14\x00\x00\xFF\x1E\xFF\xFF\xFF\x28",
  )
  let gray = image.filter(@p5.Filter::Gray)
  assert_eq(
    gray.to_rgba(),
    b"\x4C\x4C\x4C\x0A\x96\x96\x96\x14\x1D\x1D\x1D\x1E\xFF\xFF\xFF\x28",
  )
  assert_eq(
    image.to_rgba(),
    b"\xFF\x00\x00\x0A\x00\xFF\x00\x14\x00\x00\xFF\x1E\xFF\xFF\xFF\x28",
  )
  assert_eq(
    image.grayscale().to_rgba(),
    b"\x4C\x4C\x4C\x0A\x96\x96\x96\x14\x1D\x1D\x1D\x1E\xFF\xFF\xFF\x28",
  )
}

///|
test "image invert transforms RGB and preserves alpha in place" {
  let image = @p5.Image::from_rgba(
    2, 2, b"\x00\x01\x02\x03\x0A\x14\x1E\x28\xFA\x80\x40\xFF\xFF\xFF\xFF\x00",
  )
  image.filter_in_place(@p5.Filter::Invert)
  assert_eq(
    image.to_rgba(),
    b"\xFF\xFE\xFD\x03\xF5\xEB\xE1\x28\x05\x7F\xBF\xFF\x00\x00\x00\x00",
  )
  assert_eq(
    @p5.Image::from_rgba(1, 1, b"\x00\x7F\xFF\x80").invert().to_rgba(),
    b"\xFF\x80\x00\x80",
  )
}

///|
test "image threshold uses level in 0..=1, BT.601 luma, and keeps alpha" {
  let image = @p5.Image::from_rgba(
    4, 1, b"\xFF\x00\x00\x0A\x00\xFF\x00\x14\x00\x00\xFF\x1E\xFF\xFF\xFF\x28",
  )
  assert_eq(
    image.threshold(0.0).to_rgba(),
    b"\xFF\xFF\xFF\x0A\xFF\xFF\xFF\x14\xFF\xFF\xFF\x1E\xFF\xFF\xFF\x28",
  )
  assert_eq(
    image.threshold(0.5).to_rgba(),
    b"\x00\x00\x00\x0A\xFF\xFF\xFF\x14\x00\x00\x00\x1E\xFF\xFF\xFF\x28",
  )
  assert_eq(
    image.threshold(1.0).to_rgba(),
    b"\x00\x00\x00\x0A\x00\x00\x00\x14\x00\x00\x00\x1E\xFF\xFF\xFF\x28",
  )
  let gray = @p5.Image::from_rgba(2, 1, b"\x7F\x7F\x7F\x63\x80\x80\x80\x64")
  assert_eq(gray.threshold(0.5).to_rgba(), b"\x00\x00\x00\x63\xFF\xFF\xFF\x64")
}

///|
test "image posterize quantizes each RGB channel and preserves alpha" {
  let image = @p5.Image::from_rgba(
    4, 1, b"\x00\x00\x00\x0B\x55\x55\x55\x16\xAA\xAA\xAA\x21\xFF\xFF\xFF\x2C",
  )
  assert_eq(
    image.filter(@p5.Filter::Posterize(4)).to_rgba(),
    b"\x00\x00\x00\x0B\x55\x55\x55\x16\xAA\xAA\xAA\x21\xFF\xFF\xFF\x2C",
  )
  let two_level = @p5.Image::from_rgba(
    5, 1, b"\x00\x00\x00\x01\x40\x40\x40\x02\x7F\x7F\x7F\x03\x80\x80\x80\x04\xFF\xFF\xFF\x05",
  )
  assert_eq(
    two_level.filter(@p5.Filter::Posterize(2)).to_rgba(),
    b"\x00\x00\x00\x01\x00\x00\x00\x02\x00\x00\x00\x03\xFF\xFF\xFF\x04\xFF\xFF\xFF\x05",
  )
}

///|
test "image opaque sets alpha without changing RGB" {
  let image = @p5.Image::from_rgba(2, 1, b"\x10\x20\x30\x00\x40\x50\x60\x80")
  assert_eq(
    image.filter(@p5.Filter::Opaque).to_rgba(),
    b"\x10\x20\x30\xFF\x40\x50\x60\xFF",
  )
}

///|
test "image box blur has known 3x3 edge-clamped results including alpha" {
  let source = FixedArray::make(36, b'\x00')
  for value in 0..<9 {
    source[value * 4] = value.to_byte()
    source[value * 4 + 3] = value.to_byte()
  }
  let image = @p5.Image::from_rgba(3, 3, source.unsafe_reinterpret_as_bytes())
  let blurred = image.filter(@p5.Filter::Blur(1))
  let output = blurred.to_rgba()
  let expected = [1, 2, 3, 3, 4, 5, 5, 6, 7]
  for pixel in 0..<9 {
    assert_eq(output[pixel * 4].to_int(), expected[pixel])
    assert_eq(output[pixel * 4 + 1], b'\x00')
    assert_eq(output[pixel * 4 + 2], b'\x00')
    assert_eq(output[pixel * 4 + 3].to_int(), expected[pixel])
  }
  assert_eq(image.to_rgba()[0], b'\x00')
  assert_eq(image.filter(@p5.Filter::Blur(0.0)).to_rgba(), image.to_rgba())
  assert_eq(image.filter(@p5.Filter::Blur(0.4)).to_rgba(), image.to_rgba())
  let uniform = @p5.Image::from_rgba(1, 1, b"\x12\x34\x56\x78")
  assert_eq(
    uniform.filter(@p5.Filter::Blur(32.0)).to_rgba(),
    b"\x12\x34\x56\x78",
  )
}

///|
fn reference_box_blur(
  source : FixedArray[Byte],
  width : Int32,
  height : Int32,
  radius : Int32,
) -> FixedArray[Byte] {
  let horizontal = FixedArray::make(source.length(), b'\x00')
  let vertical = FixedArray::make(source.length(), b'\x00')
  let window = radius * 2 + 1
  let half = window / 2
  for y in 0..<height {
    for x in 0..<width {
      for channel in 0..<4 {
        let mut sum = 0
        let mut offset = -radius
        while offset <= radius {
          let sample_x = (x + offset).max(0).min(width - 1)
          sum += source[(y * width + sample_x) * 4 + channel].to_int()
          offset += 1
        }
        horizontal[(y * width + x) * 4 + channel] = ((sum + half) / window).to_byte()
      }
    }
  }
  for y in 0..<height {
    for x in 0..<width {
      for channel in 0..<4 {
        let mut sum = 0
        let mut offset = -radius
        while offset <= radius {
          let sample_y = (y + offset).max(0).min(height - 1)
          sum += horizontal[(sample_y * width + x) * 4 + channel].to_int()
          offset += 1
        }
        vertical[(y * width + x) * 4 + channel] = ((sum + half) / window).to_byte()
      }
    }
  }
  vertical
}

///|
test "image box blur matches an independent all-channel reference" {
  let width = 5
  let height = 4
  let source = FixedArray::make(width * height * 4, b'\x00')
  for pixel in 0..<(width * height) {
    source[pixel * 4] = (pixel * 37 + 11).to_byte()
    source[pixel * 4 + 1] = (pixel * 53 + 29).to_byte()
    source[pixel * 4 + 2] = (pixel * 71 + 43).to_byte()
    source[pixel * 4 + 3] = (pixel * 19 + 101).to_byte()
  }
  let image = @p5.Image::from_rgba(
    width,
    height,
    source.unsafe_reinterpret_as_bytes(),
  )
  let original = image.to_rgba()
  let expected = reference_box_blur(source, width, height, 2)
  assert_eq(
    image.filter(@p5.Filter::Blur(2)).to_rgba(),
    expected.unsafe_reinterpret_as_bytes(),
  )
  assert_eq(image.to_rgba(), original)
}

///|
test "image morphology erodes and dilates alpha with clamped edges" {
  let source = FixedArray::make(36, b'\x00')
  let alphas = [255, 10, 20, 30, 40, 50, 60, 70, 255]
  for pixel in 0..<9 {
    source[pixel * 4] = (10 * pixel + 1).to_byte()
    source[pixel * 4 + 1] = (2 * pixel).to_byte()
    source[pixel * 4 + 2] = (3 * pixel).to_byte()
    source[pixel * 4 + 3] = alphas[pixel].to_byte()
  }
  let image = @p5.Image::from_rgba(3, 3, source.unsafe_reinterpret_as_bytes())
  let eroded = image.filter(@p5.Filter::Erode).to_rgba()
  let dilated = image.filter(@p5.Filter::Dilate).to_rgba()
  let expected_erode = [10, 10, 10, 10, 10, 10, 30, 30, 40]
  let expected_dilate = [255, 255, 50, 255, 255, 255, 70, 255, 255]
  for pixel in 0..<9 {
    assert_eq(eroded[pixel * 4].to_int(), 10 * pixel + 1)
    assert_eq(eroded[pixel * 4 + 1].to_int(), 2 * pixel)
    assert_eq(eroded[pixel * 4 + 2].to_int(), 3 * pixel)
    assert_eq(eroded[pixel * 4 + 3].to_int(), expected_erode[pixel])
    assert_eq(dilated[pixel * 4].to_int(), 10 * pixel + 1)
    assert_eq(dilated[pixel * 4 + 3].to_int(), expected_dilate[pixel])
  }
}

///|
test "image filter rejects invalid parameters before mutating pixels" {
  let image = @p5.Image::from_rgba(2, 1, b"\xFF\x00\x00\x0A\x00\xFF\x00\x14")
  let original = image.to_rgba()
  let invalid : Array[@p5.Filter] = [
    @p5.Filter::Threshold(-0.1),
    @p5.Filter::Threshold(1.1),
    @p5.Filter::Threshold(0.0 / 0.0),
    @p5.Filter::Posterize(1),
    @p5.Filter::Posterize(256),
    @p5.Filter::Blur(-1.0),
    @p5.Filter::Blur(32.1),
    @p5.Filter::Blur(0.0 / 0.0),
  ]
  for filter in invalid {
    try {
      image.filter_in_place(filter)
      fail("expected ImageError::InvalidFilter")
    } catch {
      @p5.ImageError::InvalidFilter(message) =>
        assert_true(message.length() > 0)
      _ => fail("unexpected error")
    }
  }
  assert_eq(image.to_rgba(), original)
  try {
    ignore(image.blur(64.0))
    fail("expected ImageError::InvalidFilter")
  } catch {
    @p5.ImageError::InvalidFilter(message) =>
      assert_true(message.contains("Blur radius"))
    _ => fail("unexpected error")
  }
  assert_eq(image.to_rgba(), original)
}
