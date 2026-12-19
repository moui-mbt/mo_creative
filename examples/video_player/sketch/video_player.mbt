///|
/// A renderer-neutral target for RGBA frames decoded by the browser host.
///
/// The browser owns the `<video>` element, codec selection, playback clock,
/// and seeking. This package only stores the latest decoded RGBA frame as a
/// `p5.Image` and draws it through the p5 surface. It contains no video
/// decoder and does not read media files.
pub struct VideoPlayer {
  priv mut image_ : @p5.Image?
  priv mut width_ : Int32
  priv mut height_ : Int32
  priv mut frame_count_ : Int32
  priv mut media_time_ms_ : Double
  priv mut digest_ : UInt32
}

///|
pub fn VideoPlayer::new() -> VideoPlayer {
  {
    image_: None,
    width_: 0,
    height_: 0,
    frame_count_: 0,
    media_time_ms_: 0.0,
    digest_: 0U,
  }
}

///|
/// Replaces the displayed frame with a copied RGBA8 frame and records the
/// browser media timestamp. Invalid dimensions or lengths raise
/// `ImageError`; the previous frame and timestamp remain current on failure.
/// Non-finite timestamps normalize to `0.0` and negative values clamp to `0.0`.
pub fn VideoPlayer::set_frame(
  self : VideoPlayer,
  width : Int32,
  height : Int32,
  rgba : Bytes,
  media_time_ms : Double,
) -> Unit raise @p5.ImageError {
  let image = @p5.Image::from_rgba(width, height, rgba)
  self.image_ = Some(image)
  self.width_ = width
  self.height_ = height
  self.frame_count_ = self.frame_count_ + 1
  self.media_time_ms_ = if media_time_ms.is_nan() || media_time_ms.is_inf() {
    0.0
  } else {
    media_time_ms.max(0.0)
  }
  self.digest_ = image.content_digest().to_uint()
}

///|
/// Updates the media clock without replacing the frame, for pause/seek
/// bookkeeping and test evidence. Non-finite timestamps normalize to `0.0`
/// and negative values clamp to `0.0`.
pub fn VideoPlayer::set_media_time(
  self : VideoPlayer,
  media_time_ms : Double,
) -> Unit {
  self.media_time_ms_ = if media_time_ms.is_nan() || media_time_ms.is_inf() {
    0.0
  } else {
    media_time_ms.max(0.0)
  }
}

///|
pub fn VideoPlayer::has_frame(self : VideoPlayer) -> Bool {
  self.image_ is Some(_)
}

///|
pub fn VideoPlayer::width(self : VideoPlayer) -> Int32 {
  self.width_
}

///|
pub fn VideoPlayer::height(self : VideoPlayer) -> Int32 {
  self.height_
}

///|
pub fn VideoPlayer::frame_count(self : VideoPlayer) -> Int32 {
  self.frame_count_
}

///|
pub fn VideoPlayer::media_time_ms(self : VideoPlayer) -> Double {
  self.media_time_ms_
}

///|
/// FNV-1a digest of the latest RGBA buffer, for deterministic evidence.
pub fn VideoPlayer::digest(self : VideoPlayer) -> UInt32 {
  self.digest_
}

///|
/// Draws the latest decoded frame scaled to the sketch canvas.
pub fn VideoPlayer::draw(self : VideoPlayer, sketch : @p5.Sketch) -> Unit {
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
  match self.image_ {
    Some(image) =>
      sketch.image(image, 0.0, 0.0, width=sketch.width, height=sketch.height)
    None => ()
  }
}
