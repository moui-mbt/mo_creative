///|
/// User-selectable filter modes for the image playground.
///
/// `Original` is an example-level comparison mode; the four p5 filters map to
/// `Grayscale`, `Invert`, `Threshold`, and `Blur`.
#derive(Eq, Debug)
pub(all) enum FilterKind {
  Original
  Grayscale
  Invert
  Threshold
  Blur
}

///|
pub fn FilterKind::from_code(code : Int32) -> FilterKind {
  match code {
    1 => Grayscale
    2 => Invert
    3 => Threshold
    4 => Blur
    _ => Original
  }
}

///|
pub fn FilterKind::code(self : FilterKind) -> Int32 {
  match self {
    Original => 0
    Grayscale => 1
    Invert => 2
    Threshold => 3
    Blur => 4
  }
}

///|
/// A host-decoded RGBA image plus a MoonBit filter selection.
///
/// The browser owns file loading and PNG/JPEG decoding. This package receives
/// only width, height, and straight RGBA8 bytes, stores an original `p5.Image`,
/// and rebuilds a filtered display image in MoonBit. It contains no decoder and
/// never reads files or URLs.
pub struct ImagePlayground {
  priv mut source_ : @p5.Image?
  priv mut display_ : @p5.Image?
  priv mut width_ : Int32
  priv mut height_ : Int32
  priv mut frame_count_ : Int32
  priv mut filter_ : FilterKind
  priv mut strength_ : Double
  priv mut digest_ : UInt32
}

///|
pub fn ImagePlayground::new() -> ImagePlayground {
  {
    source_: None,
    display_: None,
    width_: 0,
    height_: 0,
    frame_count_: 0,
    filter_: Grayscale,
    strength_: 1.0,
    digest_: 0U,
  }
}

///|
fn image_digest(bytes : Bytes) -> UInt32 {
  let mut hash = 2_166_136_261U
  for byte in bytes {
    hash = (hash ^ byte.to_int().reinterpret_as_uint()) * 16_777_619U
  }
  hash
}

///|
fn validate_strength(strength : Double) -> Unit raise @p5.ImageError {
  if strength.is_nan() || strength < 0.0 || strength > 1.0 {
    raise @p5.ImageError::InvalidFilter(
      "playground strength must be finite and between 0.0 and 1.0",
    )
  }
}

///|
fn blend_images(
  base : @p5.Image,
  filtered : @p5.Image,
  amount : Double,
) -> @p5.Image raise @p5.ImageError {
  if amount <= 0.0 {
    return base.copy()
  }
  if amount >= 1.0 {
    return filtered.copy()
  }
  let base_bytes = base.to_rgba()
  let filtered_bytes = filtered.to_rgba()
  let output = FixedArray::make(base_bytes.length(), b'\x00')
  let clamped = amount.max(0.0).min(1.0)
  for index in 0..<base_bytes.length() {
    let mixed = (base_bytes[index].to_double() * (1.0 - clamped) +
      filtered_bytes[index].to_double() * clamped)
      .round()
      .to_int()
    output[index] = mixed.max(0).min(255).to_byte()
  }
  @p5.Image::from_rgba(
    base.width(),
    base.height(),
    output.unsafe_reinterpret_as_bytes(),
  )
}

///|
fn filtered_image(
  source : @p5.Image,
  filter : FilterKind,
  strength : Double,
) -> @p5.Image raise @p5.ImageError {
  validate_strength(strength)
  match filter {
    Original => source.copy()
    Grayscale => {
      let gray = source.filter(@p5.Filter::Gray)
      blend_images(source, gray, strength)
    }
    Invert => {
      let inverted = source.filter(@p5.Filter::Invert)
      blend_images(source, inverted, strength)
    }
    Threshold => source.threshold(strength)
    Blur => source.blur(strength * 8.0)
  }
}

///|
/// Replaces the host-decoded source image and rebuilds the filtered display.
///
/// Invalid dimensions or byte lengths raise `ImageError`; the previous source
/// and display remain current on failure.
pub fn ImagePlayground::set_image(
  self : ImagePlayground,
  width : Int32,
  height : Int32,
  rgba : Bytes,
) -> Unit raise @p5.ImageError {
  let source = @p5.Image::from_rgba(width, height, rgba)
  let display = filtered_image(source, self.filter_, self.strength_)
  self.source_ = Some(source)
  self.display_ = Some(display)
  self.width_ = width
  self.height_ = height
  self.frame_count_ = self.frame_count_ + 1
  self.digest_ = image_digest(display.to_rgba())
}

///|
pub fn ImagePlayground::has_image(self : ImagePlayground) -> Bool {
  self.display_ is Some(_)
}

///|
pub fn ImagePlayground::width(self : ImagePlayground) -> Int32 {
  self.width_
}

///|
pub fn ImagePlayground::height(self : ImagePlayground) -> Int32 {
  self.height_
}

///|
pub fn ImagePlayground::frame_count(self : ImagePlayground) -> Int32 {
  self.frame_count_
}

///|
pub fn ImagePlayground::filter(self : ImagePlayground) -> FilterKind {
  self.filter_
}

///|
/// Filter strength or parameter, always in `0.0..=1.0`.
///
/// Grayscale and Invert use it as a linear mix between the source and filtered
/// pixels. Threshold uses it as the p5 threshold level. Blur maps it linearly
/// to a box-blur radius of `0..=8` pixels. At `0.0`, Blur and the two mix
/// filters return the original image.
pub fn ImagePlayground::strength(self : ImagePlayground) -> Double {
  self.strength_
}

///|
/// FNV-1a digest of the current filtered RGBA buffer.
pub fn ImagePlayground::digest(self : ImagePlayground) -> UInt32 {
  self.digest_
}

///|
/// Returns an independent RGBA8 copy of the filtered display image.
pub fn ImagePlayground::rgba(self : ImagePlayground) -> Bytes {
  match self.display_ {
    Some(image) => image.to_rgba()
    None => b""
  }
}

///|
/// Atomically changes the filter and strength, then rebuilds the display.
///
/// Invalid strengths raise `ImageError::InvalidFilter` without changing the
/// previous selection. A missing source image is allowed; the selection is
/// stored for the next host frame.
pub fn ImagePlayground::set_selection(
  self : ImagePlayground,
  filter : FilterKind,
  strength : Double,
) -> Unit raise @p5.ImageError {
  validate_strength(strength)
  match self.source_ {
    Some(source) => {
      let display = filtered_image(source, filter, strength)
      self.display_ = Some(display)
      self.digest_ = image_digest(display.to_rgba())
    }
    None => ()
  }
  self.filter_ = filter
  self.strength_ = strength
}

///|
pub fn ImagePlayground::set_filter(
  self : ImagePlayground,
  filter : FilterKind,
) -> Unit raise @p5.ImageError {
  self.set_selection(filter, self.strength_)
}

///|
pub fn ImagePlayground::set_strength(
  self : ImagePlayground,
  strength : Double,
) -> Unit raise @p5.ImageError {
  self.set_selection(self.filter_, strength)
}

///|
/// Resets to the default Grayscale selection at full strength and rebuilds.
pub fn ImagePlayground::reset(
  self : ImagePlayground,
) -> Unit raise @p5.ImageError {
  self.set_selection(Grayscale, 1.0)
}

///|
/// Draws the filtered image scaled to the sketch canvas.
pub fn ImagePlayground::draw(
  self : ImagePlayground,
  sketch : @p5.Sketch,
) -> Unit {
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
  match self.display_ {
    Some(image) =>
      sketch.image(image, 0.0, 0.0, width=sketch.width, height=sketch.height)
    None => ()
  }
}
