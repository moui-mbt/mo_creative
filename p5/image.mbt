///|
/// Minimal image handle for the vendored p5 surface.
///
/// The p5 subset does not load or decode images. This placeholder preserves
/// `Surface::draw_image` and lets the Toy hosts ignore image draws explicitly.
pub struct Image {
  priv width_ : Int32
  priv height_ : Int32
}

///|
pub fn Image::new(width : Int32, height : Int32) -> Image {
  { width_: width.max(0), height_: height.max(0), }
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
pub fn Image::copy(self : Image) -> Image {
  { width_: self.width_, height_: self.height_, }
}
