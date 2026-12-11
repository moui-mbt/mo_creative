///|
/// A CPU-backed RGBA8 image.
///
/// `Image` is a pixel container, not a decoder. Hosts can build one from
/// already-decoded RGBA bytes (for example video frames supplied by JavaScript)
/// and draw it through `Surface::draw_image`. The p5 subset never reads PNG,
/// JPEG, or video files itself.
///
/// Pixel channels are stored as four bytes per pixel in RGBA order. All
/// exported pixel data is copied, so callers cannot mutate the image through a
/// returned `Bytes` value, and `copy` always produces an independent buffer.
pub struct Image {
  priv width_ : Int32
  priv height_ : Int32
  priv data_ : FixedArray[Byte]
}

///|
/// Maximum number of RGBA bytes an image may allocate (64 MiB).
const MAX_RGBA_BYTES : Int64 = 64L * 1024L * 1024L

///|
/// An 8-bit RGBA pixel value. Channels outside `0..=255` are clamped.
#derive(Eq, Debug)
pub(all) struct Rgba {
  r : Int32
  g : Int32
  b : Int32
  a : Int32
}

///|
pub impl Show for Rgba with fn output(self, logger) {
  logger.write_string("Rgba(\{self.r},\{self.g},\{self.b},\{self.a})")
}

///|
pub fn Rgba::new(r : Int32, g : Int32, b : Int32, a~ : Int32 = 255) -> Rgba {
  {
    r: r.max(0).min(255),
    g: g.max(0).min(255),
    b: b.max(0).min(255),
    a: a.max(0).min(255),
  }
}

///|
/// Explicit image construction and pixel-access failures.
pub(all) suberror ImageError {
  InvalidSize(Int32, Int32)
  InvalidLength(Int64, Int32)
  OutOfBounds(Int32, Int32)
}

///|
pub impl Show for ImageError with fn output(self, logger) {
  match self {
    InvalidSize(width, height) =>
      logger.write_string(
        "ImageError: invalid size \{width}x\{height}; dimensions must be non-negative and fit in 64 MiB",
      )
    InvalidLength(expected, actual) =>
      logger.write_string(
        "ImageError: expected \{expected} RGBA bytes, received \{actual}",
      )
    OutOfBounds(x, y) =>
      logger.write_string("ImageError: pixel (\{x},\{y}) is outside the image")
  }
}

///|
fn rgba_byte_length(width : Int32, height : Int32) -> Int64 {
  width.to_int64() * height.to_int64() * 4L
}

///|
fn image_length_is_valid(width : Int32, height : Int32) -> Bool {
  if width < 0 || height < 0 {
    return false
  }
  if width == 0 || height == 0 {
    return true
  }
  let width64 = width.to_int64()
  let height64 = height.to_int64()
  if width64 > MAX_RGBA_BYTES / 4L / height64 {
    return false
  }
  let length = rgba_byte_length(width, height)
  length >= 0L && length <= MAX_RGBA_BYTES
}

///|
/// Creates a transparent-black RGBA image.
///
/// Negative dimensions clamp to zero, preserving the previous `Image::new`
/// contract. Dimensions whose RGBA buffer would exceed 64 MiB abort instead of
/// silently allocating an invalid buffer.
pub fn Image::new(width : Int32, height : Int32) -> Image {
  let width = width.max(0)
  let height = height.max(0)
  if !image_length_is_valid(width, height) {
    abort("Image::new: dimensions exceed the 64 MiB RGBA limit")
  }
  let length = rgba_byte_length(width, height).to_int()
  { width_: width, height_: height, data_: FixedArray::make(length, b'\x00'), }
}

///|
/// Builds an image from RGBA8 bytes.
///
/// `rgba.length()` must equal `width * height * 4`. The input is copied, so the
/// resulting image is independent from the caller's buffer. Negative
/// dimensions, oversized allocations, and mismatched lengths raise
/// `ImageError`.
pub fn Image::from_rgba(
  width : Int32,
  height : Int32,
  rgba : Bytes,
) -> Image raise ImageError {
  if !image_length_is_valid(width, height) {
    raise InvalidSize(width, height)
  }
  let expected = rgba_byte_length(width, height)
  if expected != rgba.length().to_int64() {
    raise InvalidLength(expected, rgba.length())
  }
  { width_: width, height_: height, data_: rgba.to_fixedarray(), }
}

///|
pub fn Image::width(self : Image) -> Int32 {
  self.width_
}

///|
pub fn Image::height(self : Image) -> Int32 {
  self.height_
}

///|
/// Returns an independent RGBA8 copy of the image.
pub fn Image::to_rgba(self : Image) -> Bytes {
  let output = FixedArray::make(self.data_.length(), b'\x00')
  for index in 0..<self.data_.length() {
    output[index] = self.data_[index]
  }
  output.unsafe_reinterpret_as_bytes()
}

///|
/// Returns an independent, deep copy of the image.
pub fn Image::copy(self : Image) -> Image {
  let output = FixedArray::make(self.data_.length(), b'\x00')
  for index in 0..<self.data_.length() {
    output[index] = self.data_[index]
  }
  { width_: self.width_, height_: self.height_, data_: output, }
}

///|
fn Image::pixel_offset(
  self : Image,
  x : Int32,
  y : Int32,
) -> Int32 raise ImageError {
  if x < 0 || y < 0 || x >= self.width_ || y >= self.height_ {
    raise OutOfBounds(x, y)
  }
  (y * self.width_ + x) * 4
}

///|
/// Reads one pixel. Out-of-bounds coordinates raise `ImageError::OutOfBounds`.
pub fn Image::get_pixel(
  self : Image,
  x : Int32,
  y : Int32,
) -> Rgba raise ImageError {
  let offset = self.pixel_offset(x, y)
  Rgba::new(
    self.data_[offset].to_int(),
    self.data_[offset + 1].to_int(),
    self.data_[offset + 2].to_int(),
    a=self.data_[offset + 3].to_int(),
  )
}

///|
/// Writes one pixel. Channels are clamped to `0..=255`; out-of-bounds
/// coordinates raise `ImageError::OutOfBounds`.
pub fn Image::set_pixel(
  self : Image,
  x : Int32,
  y : Int32,
  pixel : Rgba,
) -> Unit raise ImageError {
  let offset = self.pixel_offset(x, y)
  self.data_[offset] = pixel.r.max(0).min(255).to_byte()
  self.data_[offset + 1] = pixel.g.max(0).min(255).to_byte()
  self.data_[offset + 2] = pixel.b.max(0).min(255).to_byte()
  self.data_[offset + 3] = pixel.a.max(0).min(255).to_byte()
}
