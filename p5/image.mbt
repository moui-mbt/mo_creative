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
  InvalidFilter(String)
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
    InvalidFilter(message) =>
      logger.write_string("ImageError: invalid filter parameter: \{message}")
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

///|
/// BT.601 luma weights, used by `Gray` and `Threshold`.
///
/// `0.299 R + 0.587 G + 0.114 B`, rounded to the nearest 8-bit value. These
/// weights are deliberately named here instead of relying on a backend's
/// color-management conventions.
fn luma_601(r : Int32, g : Int32, b : Int32) -> Int32 {
  (0.299 * r.to_double() + 0.587 * g.to_double() + 0.114 * b.to_double())
  .round()
  .to_int()
  .max(0)
  .min(255)
}

///|
fn posterize_channel(value : Int32, levels : Int32) -> Int32 {
  let maximum = levels - 1
  let level = (value.to_double() * maximum.to_double() / 255.0)
    .round()
    .to_int()
    .max(0)
    .min(maximum)
  (level * 255 + maximum / 2) / maximum
}

///|
fn horizontal_blur(
  source : FixedArray[Byte],
  target : FixedArray[Byte],
  width : Int32,
  height : Int32,
  radius : Int32,
  channel : Int32,
) -> Unit {
  let window = radius * 2 + 1
  let half = window / 2
  let last = width - 1
  for y in 0..<height {
    let row = y * width * 4
    let mut sum = 0
    let mut sample = -radius
    while sample <= radius {
      let x = sample.max(0).min(last)
      sum += source[row + x * 4 + channel].to_int()
      sample += 1
    }
    for x in 0..<width {
      target[row + x * 4 + channel] = ((sum + half) / window).to_byte()
      let leaving = x - radius
      let entering = x + radius + 1
      let leave_index = row + leaving.max(0).min(last) * 4 + channel
      let enter_index = row + entering.max(0).min(last) * 4 + channel
      sum -= source[leave_index].to_int()
      sum += source[enter_index].to_int()
    }
  }
}

///|
fn vertical_blur(
  source : FixedArray[Byte],
  target : FixedArray[Byte],
  width : Int32,
  height : Int32,
  radius : Int32,
  channel : Int32,
) -> Unit {
  let window = radius * 2 + 1
  let half = window / 2
  let last = height - 1
  for x in 0..<width {
    let mut sum = 0
    let mut sample = -radius
    while sample <= radius {
      let y = sample.max(0).min(last)
      sum += source[(y * width + x) * 4 + channel].to_int()
      sample += 1
    }
    for y in 0..<height {
      target[(y * width + x) * 4 + channel] = ((sum + half) / window).to_byte()
      let leaving = y - radius
      let entering = y + radius + 1
      let leave_index = (leaving.max(0).min(last) * width + x) * 4 + channel
      let enter_index = (entering.max(0).min(last) * width + x) * 4 + channel
      sum -= source[leave_index].to_int()
      sum += source[enter_index].to_int()
    }
  }
}

///|
fn Image::apply_blur(self : Image, radius : Int32) -> Unit {
  if radius == 0 || self.data_.length() == 0 {
    return
  }
  let width = self.width_
  let height = self.height_
  let horizontal = FixedArray::make(self.data_.length(), b'\x00')
  let vertical = FixedArray::make(self.data_.length(), b'\x00')
  for channel in 0..<4 {
    horizontal_blur(self.data_, horizontal, width, height, radius, channel)
    vertical_blur(horizontal, vertical, width, height, radius, channel)
  }
  for index in 0..<self.data_.length() {
    self.data_[index] = vertical[index]
  }
}

///|
fn Image::apply_morphology(self : Image, erode : Bool) -> Unit {
  if self.data_.length() == 0 {
    return
  }
  let width = self.width_
  let height = self.height_
  let source = FixedArray::make(self.data_.length(), b'\x00')
  for index in 0..<self.data_.length() {
    source[index] = self.data_[index]
  }
  for y in 0..<height {
    let start_y = (y - 1).max(0)
    let end_y = (y + 1).min(height - 1)
    for x in 0..<width {
      let start_x = (x - 1).max(0)
      let end_x = (x + 1).min(width - 1)
      let mut value = if erode { 255 } else { 0 }
      let mut sample_y = start_y
      while sample_y <= end_y {
        let mut sample_x = start_x
        while sample_x <= end_x {
          let alpha = source[(sample_y * width + sample_x) * 4 + 3].to_int()
          value = if erode { value.min(alpha) } else { value.max(alpha) }
          sample_x += 1
        }
        sample_y += 1
      }
      self.data_[(y * width + x) * 4 + 3] = value.to_byte()
    }
  }
}

///|
/// Applies a CPU pixel filter in place.
///
/// This is the p5-style mutating entry point. Use `filter` when an independent
/// result is preferred.
///
/// - `Gray` uses BT.601 luma `0.299 R + 0.587 G + 0.114 B`, rounded to the
///   nearest integer; alpha is unchanged.
/// - `Invert` maps each RGB channel to `255 - value`; alpha is unchanged.
/// - `Threshold(level)` maps BT.601 luma greater than or equal to
///   `level * 255` to white and the rest to black. `level` must be finite and
///   in `0.0..=1.0`; alpha is unchanged.
/// - `Blur(radius)` performs a separable box blur over all four channels,
///   including alpha. `radius` is rounded to the nearest whole pixel, must be
///   finite and in `0.0..=32.0`, and samples outside the image clamp to the
///   nearest edge pixel. Each channel is rounded to the nearest 8-bit value.
/// - `Opaque` sets alpha to 255. `Posterize(levels)` quantizes each RGB
///   channel to `levels` evenly spaced values (`2..=255`) and leaves alpha
///   unchanged. `Erode` and `Dilate` apply a 3×3 minimum/maximum to alpha
///   with clamped edges; RGB is unchanged.
///
/// Every write is clamped to `0..=255` through `Byte`. Invalid parameters
/// raise `ImageError::InvalidFilter` before any pixel is modified. A blur
/// allocates temporary buffers of the same RGBA size, so filtering a
/// near-limit image can temporarily use more than the 64 MiB pixel budget.
pub fn Image::filter_in_place(
  self : Image,
  filter : Filter,
) -> Unit raise ImageError {
  match filter {
    Threshold(level) => {
      if level.is_nan() || level < 0.0 || level > 1.0 {
        raise InvalidFilter(
          "Threshold level must be finite and between 0.0 and 1.0",
        )
      }
      let cutoff = level * 255.0
      for pixel in 0..<(self.width_ * self.height_) {
        let offset = pixel * 4
        let value = luma_601(
          self.data_[offset].to_int(),
          self.data_[offset + 1].to_int(),
          self.data_[offset + 2].to_int(),
        )
        let output = if value.to_double() >= cutoff { 255 } else { 0 }
        self.data_[offset] = output.to_byte()
        self.data_[offset + 1] = output.to_byte()
        self.data_[offset + 2] = output.to_byte()
      }
    }
    Gray =>
      for pixel in 0..<(self.width_ * self.height_) {
        let offset = pixel * 4
        let value = luma_601(
          self.data_[offset].to_int(),
          self.data_[offset + 1].to_int(),
          self.data_[offset + 2].to_int(),
        )
        self.data_[offset] = value.to_byte()
        self.data_[offset + 1] = value.to_byte()
        self.data_[offset + 2] = value.to_byte()
      }
    Opaque =>
      for pixel in 0..<(self.width_ * self.height_) {
        self.data_[pixel * 4 + 3] = b'\xFF'
      }
    Invert =>
      for pixel in 0..<(self.width_ * self.height_) {
        let offset = pixel * 4
        self.data_[offset] = (255 - self.data_[offset].to_int()).to_byte()
        self.data_[offset + 1] = (255 - self.data_[offset + 1].to_int()).to_byte()
        self.data_[offset + 2] = (255 - self.data_[offset + 2].to_int()).to_byte()
      }
    Posterize(levels) => {
      if levels < 2 || levels > 255 {
        raise InvalidFilter("Posterize levels must be between 2 and 255")
      }
      for pixel in 0..<(self.width_ * self.height_) {
        let offset = pixel * 4
        self.data_[offset] = posterize_channel(
          self.data_[offset].to_int(),
          levels,
        ).to_byte()
        self.data_[offset + 1] = posterize_channel(
          self.data_[offset + 1].to_int(),
          levels,
        ).to_byte()
        self.data_[offset + 2] = posterize_channel(
          self.data_[offset + 2].to_int(),
          levels,
        ).to_byte()
      }
    }
    Blur(radius) => {
      if radius.is_nan() || radius < 0.0 || radius > 32.0 {
        raise InvalidFilter(
          "Blur radius must be finite and between 0.0 and 32.0 pixels",
        )
      }
      self.apply_blur(radius.round().to_int())
    }
    Erode => self.apply_morphology(true)
    Dilate => self.apply_morphology(false)
  }
}

///|
/// Returns an independent filtered copy, leaving `self` unchanged.
///
/// See `filter_in_place` for the exact channel, alpha, edge, rounding, and
/// parameter rules.
pub fn Image::filter(self : Image, filter : Filter) -> Image raise ImageError {
  let output = self.copy()
  output.filter_in_place(filter)
  output
}

///|
/// Returns a copy converted to BT.601 grayscale.
pub fn Image::grayscale(self : Image) -> Image raise ImageError {
  self.filter(Gray)
}

///|
/// Returns a copy with every RGB channel inverted.
pub fn Image::invert(self : Image) -> Image raise ImageError {
  self.filter(Invert)
}

///|
/// Returns a thresholded copy using the same BT.601 luma rule as
/// `Filter::Threshold`.
pub fn Image::threshold(self : Image, level : Double) -> Image raise ImageError {
  self.filter(Threshold(level))
}

///|
/// Returns a box-blurred copy using the same edge and rounding rules as
/// `Filter::Blur`.
pub fn Image::blur(self : Image, radius : Double) -> Image raise ImageError {
  self.filter(Blur(radius))
}
