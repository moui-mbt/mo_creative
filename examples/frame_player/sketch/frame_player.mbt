///|
/// A renderer-neutral player for RGBA frames supplied by the host.
///
/// This package owns no decoder and no codec. The browser host paints frames
/// into an RGBA buffer, sends them through the Toy ABI, and this player keeps
/// the latest `p5.Image` so the MoonBit sketch can draw it with
/// `Surface::draw_image`.
pub struct FramePlayer {
  priv mut image_ : @p5.Image?
  priv mut width_ : Int32
  priv mut height_ : Int32
  priv mut frame_count_ : Int32
  priv mut playing_ : Bool
  priv mut speed_ : Double
  priv mut time_ms_ : Double
  priv mut pattern_ : Int32
  priv mut digest_ : UInt32
}

///|
pub fn FramePlayer::new() -> FramePlayer {
  {
    image_: None,
    width_: 0,
    height_: 0,
    frame_count_: 0,
    playing_: true,
    speed_: 1.0,
    time_ms_: 0.0,
    pattern_: 0,
    digest_: 0U,
  }
}

///|
fn frame_digest(bytes : Bytes) -> UInt32 {
  let mut hash = 2_166_136_261U
  for byte in bytes {
    hash = (hash ^ byte.to_int().reinterpret_as_uint()) * 16_777_619U
  }
  hash
}

///|
/// Replaces the current frame with a copied RGBA8 buffer.
///
/// Invalid dimensions or byte length raise `ImageError` from
/// `@p5.Image::from_rgba`; the previous frame remains current on failure.
pub fn FramePlayer::set_frame(
  self : FramePlayer,
  width : Int32,
  height : Int32,
  rgba : Bytes,
) -> Unit raise @p5.ImageError {
  let image = @p5.Image::from_rgba(width, height, rgba)
  self.image_ = Some(image)
  self.width_ = width
  self.height_ = height
  self.frame_count_ = self.frame_count_ + 1
  self.digest_ = frame_digest(image.to_rgba())
}

///|
pub fn FramePlayer::has_frame(self : FramePlayer) -> Bool {
  self.image_ is Some(_)
}

///|
pub fn FramePlayer::width(self : FramePlayer) -> Int32 {
  self.width_
}

///|
pub fn FramePlayer::height(self : FramePlayer) -> Int32 {
  self.height_
}

///|
pub fn FramePlayer::frame_count(self : FramePlayer) -> Int32 {
  self.frame_count_
}

///|
/// FNV-1a digest of the current RGBA buffer, for deterministic evidence.
pub fn FramePlayer::digest(self : FramePlayer) -> UInt32 {
  self.digest_
}

///|
pub fn FramePlayer::is_playing(self : FramePlayer) -> Bool {
  self.playing_
}

///|
pub fn FramePlayer::set_playing(self : FramePlayer, playing : Bool) -> Unit {
  self.playing_ = playing
}

///|
pub fn FramePlayer::toggle_playing(self : FramePlayer) -> Bool {
  self.playing_ = !self.playing_
  self.playing_
}

///|
pub fn FramePlayer::speed(self : FramePlayer) -> Double {
  self.speed_
}

///|
/// Playback-rate multiplier used by `advance`; clamped to `0.1..=4.0`.
pub fn FramePlayer::set_speed(self : FramePlayer, speed : Double) -> Unit {
  if speed.is_nan() {
    return
  }
  self.speed_ = speed.max(0.1).min(4.0)
}

///|
pub fn FramePlayer::time_ms(self : FramePlayer) -> Double {
  self.time_ms_
}

///|
/// Advances playback time only while playing. Hosts still own frame
/// generation; this is the deterministic playback state used by tests.
pub fn FramePlayer::advance(self : FramePlayer, delta_ms : Double) -> Unit {
  if self.playing_ && delta_ms > 0.0 {
    self.time_ms_ = self.time_ms_ + delta_ms * self.speed_
  }
}

///|
pub fn FramePlayer::pattern(self : FramePlayer) -> Int32 {
  self.pattern_
}

///|
pub fn FramePlayer::set_pattern(self : FramePlayer, pattern : Int32) -> Unit {
  self.pattern_ = pattern.max(0)
}

///|
/// Draws the latest host frame scaled to the sketch canvas.
pub fn FramePlayer::draw(self : FramePlayer, sketch : @p5.Sketch) -> Unit {
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
  match self.image_ {
    Some(image) =>
      sketch.image(image, 0.0, 0.0, width=sketch.width, height=sketch.height)
    None => ()
  }
}
