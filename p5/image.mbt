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
/// Recording an image into `create_graphics` captures the pixels at record
/// time; unchanged sources share that snapshot until a later pixel write,
/// resize, or in-place filter copies the buffer before mutating it.
pub struct Image {
  priv mut width_ : Int32
  priv mut height_ : Int32
  priv mut data_ : FixedArray[Byte]
  priv mut digest_ : UInt64
  priv mut digest_valid_ : Bool
  priv mut frozen_ : @ref.Ref[Bool]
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
  {
    width_: width,
    height_: height,
    data_: FixedArray::make(length, b'\x00'),
    digest_: 0UL,
    digest_valid_: false,
    frozen_: @ref.Ref(false),
  }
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
  let data = rgba.to_fixedarray()
  {
    width_: width,
    height_: height,
    data_: data,
    digest_: image_digest_64(data),
    digest_valid_: true,
    frozen_: @ref.Ref(false),
  }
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
  self.data_.copy().unsafe_reinterpret_as_bytes()
}

///|
/// Returns a 64-bit fingerprint of the current RGBA pixels.
///
/// The low 32 bits use the same FNV-1a hash as the frame and video digests, so
/// `content_digest().to_uint()` matches those public digests. Hosts can use the
/// full value to cache uploaded images without copying `to_rgba()` every frame.
/// The fingerprint is invalidated by pixel writes, `resize`, and in-place
/// filters, and recomputed lazily on the next call.
pub fn Image::content_digest(self : Image) -> UInt64 {
  if !self.digest_valid_ {
    self.digest_ = image_digest_64(self.data_)
    self.digest_valid_ = true
  }
  self.digest_
}

///|
fn image_digest_64(data : FixedArray[Byte]) -> UInt64 {
  let mut low = 2_166_136_261U
  let mut high = 0x9E37_79B9U
  let mut index = 0
  while index < data.length() {
    let byte = data.unsafe_get(index).to_int().reinterpret_as_uint()
    low = (low ^ byte) * 16_777_619U
    high = (high ^ (byte + index.reinterpret_as_uint())) * 2_246_822_519U
    index += 1
  }
  (high.to_uint64() << 32) | low.to_uint64()
}

///|
/// Returns an independent, deep copy of the image.
pub fn Image::copy(self : Image) -> Image {
  {
    width_: self.width_,
    height_: self.height_,
    data_: self.data_.copy(),
    digest_: self.digest_,
    digest_valid_: self.digest_valid_,
    frozen_: @ref.Ref(false),
  }
}

///|
fn Image::ensure_unique(self : Image) -> Unit {
  if self.frozen_.val {
    self.data_ = self.data_.copy()
    self.frozen_ = @ref.Ref(false)
  }
}

///|
fn Image::snapshot(self : Image) -> Image {
  self.frozen_.val = true
  {
    width_: self.width_,
    height_: self.height_,
    data_: self.data_,
    digest_: self.digest_,
    digest_valid_: self.digest_valid_,
    frozen_: self.frozen_,
  }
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
  self.ensure_unique()
  self.data_[offset] = pixel.r.max(0).min(255).to_byte()
  self.data_[offset + 1] = pixel.g.max(0).min(255).to_byte()
  self.data_[offset + 2] = pixel.b.max(0).min(255).to_byte()
  self.data_[offset + 3] = pixel.a.max(0).min(255).to_byte()
  self.digest_valid_ = false
}

///|
/// Reads one pixel in p5's tolerant style. Out-of-bounds coordinates return a
/// transparent pixel instead of raising.
pub fn Image::get(self : Image, x : Int32, y : Int32) -> Rgba {
  if x < 0 || y < 0 || x >= self.width_ || y >= self.height_ {
    return Rgba::new(0, 0, 0, a=0)
  }
  let offset = (y * self.width_ + x) * 4
  Rgba::new(
    self.data_[offset].to_int(),
    self.data_[offset + 1].to_int(),
    self.data_[offset + 2].to_int(),
    a=self.data_[offset + 3].to_int(),
  )
}

///|
/// Writes one pixel in p5's tolerant style. Out-of-bounds coordinates are
/// ignored; channels are clamped to `0..=255`.
pub fn Image::set(self : Image, x : Int32, y : Int32, pixel : Rgba) -> Unit {
  if x < 0 || y < 0 || x >= self.width_ || y >= self.height_ {
    return
  }
  let offset = (y * self.width_ + x) * 4
  self.ensure_unique()
  self.data_[offset] = pixel.r.max(0).min(255).to_byte()
  self.data_[offset + 1] = pixel.g.max(0).min(255).to_byte()
  self.data_[offset + 2] = pixel.b.max(0).min(255).to_byte()
  self.data_[offset + 3] = pixel.a.max(0).min(255).to_byte()
  self.digest_valid_ = false
}

///|
/// Pixels are already resident in this CPU image. Kept for p5 API
/// compatibility; pixel writes are immediate.
pub fn Image::load_pixels(self : Image) -> Unit {
  let _ = self
}

///|
/// Pixel writes are immediate in this CPU image. Kept for p5 API
/// compatibility.
pub fn Image::update_pixels(self : Image) -> Unit {
  let _ = self
}

///|
/// Resizes the image in place, replacing its pixels with transparent black.
/// Negative dimensions clamp to zero. Dimensions whose RGBA buffer would
/// exceed 64 MiB abort instead of allocating an invalid buffer.
pub fn Image::resize(self : Image, width : Int32, height : Int32) -> Unit {
  let width = width.max(0)
  let height = height.max(0)
  if !image_length_is_valid(width, height) {
    abort("Image::resize: dimensions exceed the 64 MiB RGBA limit")
  }
  let length = rgba_byte_length(width, height).to_int()
  self.width_ = width
  self.height_ = height
  self.data_ = FixedArray::make(length, b'\x00')
  self.frozen_ = @ref.Ref(false)
  self.digest_valid_ = false
}

///|
fn tint_channel(value : Byte, factor : Int32) -> Byte {
  ((value.to_int() * factor).to_double() / 255.0).round().to_int().to_byte()
}

///|
/// Returns an independent copy with RGB and alpha multiplied by `tint`.
pub fn Image::tinted(self : Image, tint : Rgba) -> Image {
  let output = self.copy()
  output.digest_valid_ = false
  let factor_r = tint.r.max(0).min(255)
  let factor_g = tint.g.max(0).min(255)
  let factor_b = tint.b.max(0).min(255)
  let factor_a = tint.a.max(0).min(255)
  let mut offset = 0
  while offset + 3 < output.data_.length() {
    output.data_[offset] = tint_channel(output.data_[offset], factor_r)
    output.data_[offset + 1] = tint_channel(output.data_[offset + 1], factor_g)
    output.data_[offset + 2] = tint_channel(output.data_[offset + 2], factor_b)
    output.data_[offset + 3] = tint_channel(output.data_[offset + 3], factor_a)
    offset = offset + 4
  }
  output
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
) -> Unit {
  let window = radius * 2 + 1
  let half = window / 2
  let last = width - 1
  for y in 0..<height {
    let row = y * width * 4
    let mut sum_r = 0
    let mut sum_g = 0
    let mut sum_b = 0
    let mut sum_a = 0
    let mut sample = -radius
    while sample <= radius {
      let x = sample.max(0).min(last)
      let offset = row + x * 4
      sum_r += source[offset].to_int()
      sum_g += source[offset + 1].to_int()
      sum_b += source[offset + 2].to_int()
      sum_a += source[offset + 3].to_int()
      sample += 1
    }
    for x in 0..<width {
      let offset = row + x * 4
      target[offset] = ((sum_r + half) / window).to_byte()
      target[offset + 1] = ((sum_g + half) / window).to_byte()
      target[offset + 2] = ((sum_b + half) / window).to_byte()
      target[offset + 3] = ((sum_a + half) / window).to_byte()
      let leaving = x - radius
      let entering = x + radius + 1
      let leave_index = row + leaving.max(0).min(last) * 4
      let enter_index = row + entering.max(0).min(last) * 4
      sum_r = sum_r -
        source[leave_index].to_int() +
        source[enter_index].to_int()
      sum_g = sum_g -
        source[leave_index + 1].to_int() +
        source[enter_index + 1].to_int()
      sum_b = sum_b -
        source[leave_index + 2].to_int() +
        source[enter_index + 2].to_int()
      sum_a = sum_a -
        source[leave_index + 3].to_int() +
        source[enter_index + 3].to_int()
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
) -> Unit {
  let window = radius * 2 + 1
  let half = window / 2
  let last = height - 1
  for x in 0..<width {
    let mut sum_r = 0
    let mut sum_g = 0
    let mut sum_b = 0
    let mut sum_a = 0
    let mut sample = -radius
    while sample <= radius {
      let y = sample.max(0).min(last)
      let offset = (y * width + x) * 4
      sum_r += source[offset].to_int()
      sum_g += source[offset + 1].to_int()
      sum_b += source[offset + 2].to_int()
      sum_a += source[offset + 3].to_int()
      sample += 1
    }
    for y in 0..<height {
      let offset = (y * width + x) * 4
      target[offset] = ((sum_r + half) / window).to_byte()
      target[offset + 1] = ((sum_g + half) / window).to_byte()
      target[offset + 2] = ((sum_b + half) / window).to_byte()
      target[offset + 3] = ((sum_a + half) / window).to_byte()
      let leaving = y - radius
      let entering = y + radius + 1
      let leave_index = (leaving.max(0).min(last) * width + x) * 4
      let enter_index = (entering.max(0).min(last) * width + x) * 4
      sum_r = sum_r -
        source[leave_index].to_int() +
        source[enter_index].to_int()
      sum_g = sum_g -
        source[leave_index + 1].to_int() +
        source[enter_index + 1].to_int()
      sum_b = sum_b -
        source[leave_index + 2].to_int() +
        source[enter_index + 2].to_int()
      sum_a = sum_a -
        source[leave_index + 3].to_int() +
        source[enter_index + 3].to_int()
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
  horizontal_blur(self.data_, horizontal, width, height, radius)
  vertical_blur(horizontal, self.data_, width, height, radius)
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
/// allocates one temporary RGBA-sized buffer, so filtering a near-limit image
/// can temporarily use about twice the 64 MiB pixel budget.
pub fn Image::filter_in_place(
  self : Image,
  filter : Filter,
) -> Unit raise ImageError {
  self.digest_valid_ = false
  match filter {
    Threshold(level) => {
      if level.is_nan() || level < 0.0 || level > 1.0 {
        raise InvalidFilter(
          "Threshold level must be finite and between 0.0 and 1.0",
        )
      }
      self.ensure_unique()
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
    Gray => {
      self.ensure_unique()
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
    }
    Opaque => {
      self.ensure_unique()
      for pixel in 0..<(self.width_ * self.height_) {
        self.data_[pixel * 4 + 3] = b'\xFF'
      }
    }
    Invert => {
      self.ensure_unique()
      for pixel in 0..<(self.width_ * self.height_) {
        let offset = pixel * 4
        self.data_[offset] = (255 - self.data_[offset].to_int()).to_byte()
        self.data_[offset + 1] = (255 - self.data_[offset + 1].to_int()).to_byte()
        self.data_[offset + 2] = (255 - self.data_[offset + 2].to_int()).to_byte()
      }
    }
    Posterize(levels) => {
      if levels < 2 || levels > 255 {
        raise InvalidFilter("Posterize levels must be between 2 and 255")
      }
      self.ensure_unique()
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
      let rounded = radius.round().to_int()
      if rounded != 0 {
        self.ensure_unique()
        self.apply_blur(rounded)
      }
    }
    Erode => {
      self.ensure_unique()
      self.apply_morphology(true)
    }
    Dilate => {
      self.ensure_unique()
      self.apply_morphology(false)
    }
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

///|
/// Creates a transparent RGBA image, like p5's `createImage`.
pub fn Sketch::create_image(
  self : Sketch,
  width : Int32,
  height : Int32,
) -> Image {
  let _ = self
  Image::new(width, height)
}

///|
/// Creates a vector graphics buffer. It is a normal `Sketch` with a recording
/// surface: draw with `rect`/`circle`/`text`/..., then pass it to `image()` to
/// replay the recorded operations onto another sketch.
///
/// Only vector operations and already-decoded pixel images are recorded. No
/// PNG/JPEG codec or file I/O is involved.
pub fn Sketch::create_graphics(
  self : Sketch,
  width : Int32,
  height : Int32,
) -> Sketch {
  let _ = self
  let width = width.max(0)
  let height = height.max(0)
  let recorder = RecordingSurface::new(width.to_double(), height.to_double())
  let sketch = Sketch::new(
    recorder as &Surface,
    width.to_double(),
    height.to_double(),
  )
  sketch.graphics = Some(recorder)
  sketch
}

///|
/// Something `Sketch::image` can draw: a pixel `Image` or a graphics sketch.
pub(open) trait ImageSource {
  fn image_size(Self) -> (Double, Double)
  fn draw_as_image(Self, Sketch, Double, Double, Double, Double, Double, Color?) -> Unit
}

///|
pub impl ImageSource for Image with fn image_size(self) {
  (self.width().to_double(), self.height().to_double())
}

///|
fn normalize_tint(tint : Color?) -> Color? {
  match tint {
    Some(color) => Some(normalize_color(color))
    None => None
  }
}

///|
pub impl ImageSource for Image with fn draw_as_image(
  self,
  target,
  x,
  y,
  width,
  height,
  opacity,
  tint,
) {
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let width = finite_or_zero(width).max(0.0)
  let height = finite_or_zero(height).max(0.0)
  let opacity = clamp01(opacity)
  target.surface.set_transform(target.style.matrix)
  target.surface.set_blend_mode(target.style.blend)
  target.surface.draw_image(
    self,
    x,
    y,
    width,
    height,
    opacity,
    normalize_tint(tint),
  )
}

///|
pub impl ImageSource for Sketch with fn image_size(self) {
  (finite_or(self.width, 0.0).max(0.0), finite_or(self.height, 0.0).max(0.0))
}

///|
pub impl ImageSource for Sketch with fn draw_as_image(
  self,
  target,
  x,
  y,
  width,
  height,
  opacity,
  tint,
) {
  match self.graphics {
    Some(graphics) =>
      target.replay_graphics(
        graphics,
        x,
        y,
        width,
        height,
        opacity,
        normalize_tint(tint),
      )
    None => ()
  }
}

///|
fn combine_tint(outer : Color?, inner : Color?) -> Color? {
  match (normalize_tint(outer), normalize_tint(inner)) {
    (Some(a), Some(b)) =>
      Some(Color::new(a.r * b.r, a.g * b.g, a.b * b.b, a.a * b.a))
    (Some(a), None) => Some(a)
    (None, Some(b)) => Some(b)
    (None, None) => None
  }
}

///|
fn scale_color_alpha(color : Color, opacity : Double) -> Color {
  color.with_alpha(color.a * opacity)
}

///|
fn Sketch::replay_graphics(
  self : Sketch,
  graphics : RecordingSurface,
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  opacity : Double,
  tint : Color?,
) -> Unit {
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let width = finite_or_zero(width).max(0.0)
  let height = finite_or_zero(height).max(0.0)
  let graphics_width = finite_or_zero(graphics.width).max(0.0)
  let graphics_height = finite_or_zero(graphics.height).max(0.0)
  if width <= 0.0 ||
    height <= 0.0 ||
    graphics_width <= 0.0 ||
    graphics_height <= 0.0 {
    return
  }
  let opacity = clamp01(opacity)
  let tint = normalize_tint(tint)
  let scale_x = width / graphics_width
  let scale_y = height / graphics_height
  let base = self.style.matrix.compose(
    Matrix::translation(x, y).compose(Matrix::scaling(scale_x, scale_y)),
  )
  self.surface.save()
  self.surface.set_transform(base)
  let mut open_clips = 0
  for op in graphics.ops {
    self.surface.set_transform(base.compose(op.transform))
    self.surface.set_blend_mode(op.blend)
    match op.kind {
      FillPath(path, color) =>
        self.surface.fill_path(path, scale_color_alpha(color, opacity))
      StrokePath(path, color, stroke_width, cap, join) =>
        self.surface.stroke_path(
          path,
          scale_color_alpha(color, opacity),
          stroke_width,
          cap,
          join,
        )
      FillRect(fx, fy, fw, fh, color) =>
        self.surface.fill_rect(
          fx,
          fy,
          fw,
          fh,
          scale_color_alpha(color, opacity),
        )
      FillRoundRect(fx, fy, fw, fh, radius, color) =>
        self.surface.fill_rounded_rect(
          fx,
          fy,
          fw,
          fh,
          radius,
          scale_color_alpha(color, opacity),
        )
      StrokeRoundRect(fx, fy, fw, fh, radius, color, stroke_width) =>
        self.surface.stroke_rounded_rect(
          fx,
          fy,
          fw,
          fh,
          radius,
          scale_color_alpha(color, opacity),
          stroke_width,
        )
      DrawImage(image, ix, iy, iw, ih, child_opacity, child_tint) =>
        self.surface.draw_image(
          image,
          ix,
          iy,
          iw,
          ih,
          clamp01(opacity * child_opacity),
          combine_tint(tint, child_tint),
        )
      FillText(
        text,
        tx,
        ty,
        color,
        stroke,
        stroke_width,
        font,
        align_h,
        align_v,
      ) =>
        self.surface.fill_text(
          text,
          tx,
          ty,
          scale_color_alpha(color, opacity),
          match stroke {
            Some(value) => Some(scale_color_alpha(value, opacity))
            None => None
          },
          stroke_width,
          font,
          align_h,
          align_v,
        )
      ClipPath(path) => {
        self.surface.clip_path(path)
        open_clips = open_clips + 1
      }
      ClipEnd =>
        if open_clips > 0 {
          self.surface.clip_end()
          open_clips = open_clips - 1
        }
    }
  }
  while open_clips > 0 {
    self.surface.clip_end()
    open_clips = open_clips - 1
  }
  self.surface.restore()
}

///|
pub extend Image with ImageSource::{draw_as_image, image_size}

///|
pub extend Sketch with ImageSource::{draw_as_image, image_size}
