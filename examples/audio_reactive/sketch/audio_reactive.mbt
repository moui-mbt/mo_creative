///|
/// Number of normalized FFT bands the Toy host sends to MoonBit.
pub const FFT_BINS : Int32 = 32

///|
/// One normalized audio observation from the browser host.
///
/// Values are `0.0..=1.0`; `fft` is always normalized to `FFT_BINS` entries.
/// The browser owns the AudioContext, analyzers, and sound generation. This
/// package contains no decoder, no audio asset, and no native audio backend.
pub(all) struct AudioFeatures {
  rms : Double
  peak : Double
  bass : Double
  mid : Double
  treble : Double
  centroid : Double
  fft : Array[Double]
}

///|
fn finite01(value : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    0.0
  } else {
    value.max(0.0).min(1.0)
  }
}

///|
pub fn AudioFeatures::new(
  rms~ : Double,
  peak~ : Double,
  bass~ : Double,
  mid~ : Double,
  treble~ : Double,
  centroid~ : Double,
  fft~ : Array[Double],
) -> AudioFeatures {
  let bins : Array[Double] = []
  for index in 0..<FFT_BINS {
    let value = if index < fft.length() { fft[index] } else { 0.0 }
    bins.push(finite01(value))
  }
  {
    rms: finite01(rms),
    peak: finite01(peak),
    bass: finite01(bass),
    mid: finite01(mid),
    treble: finite01(treble),
    centroid: finite01(centroid),
    fft: bins,
  }
}

///|
pub fn AudioFeatures::silent() -> AudioFeatures {
  let empty : Array[Double] = []
  AudioFeatures::new(
    rms=0.0,
    peak=0.0,
    bass=0.0,
    mid=0.0,
    treble=0.0,
    centroid=0.0,
    fft=empty,
  )
}

///|
pub fn AudioFeatures::fft_bins(self : AudioFeatures) -> Int32 {
  self.fft.length()
}

///|
fn smooth_signal(current : Double, target : Double) -> Double {
  let rate = if target > current { 0.48 } else { 0.12 }
  current + (target - current) * rate
}

///|
fn palette_color(palette : Int32, amount : Double, alpha : Double) -> @p5.Color {
  let t = amount.max(0.0).min(1.0)
  match palette {
    1 => {
      let r = 255.0
      let g = 92.0 + 142.0 * t
      let b = 40.0 + 92.0 * t
      @p5.Color::rgb(r, g, b, a=alpha)
    }
    2 => {
      let r = 116.0 + 128.0 * t
      let g = 190.0 + 55.0 * t
      let b = 255.0
      @p5.Color::rgb(r, g, b, a=alpha)
    }
    _ => {
      let r = 58.0 + 160.0 * t
      let g = 226.0 - 78.0 * t
      let b = 255.0
      @p5.Color::rgb(r, g, b, a=alpha)
    }
  }
}

///|
fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b, a~)
}

///|
/// Audio-reactive drawing state.
///
/// The host sends numeric features; this type smooths them, detects a simple
/// bass transient, keeps a short energy history, and paints with p5. It never
/// decodes audio and never reads a file.
pub struct AudioReactiveVisualizer {
  priv mut features_ : AudioFeatures
  priv mut smooth_rms_ : Double
  priv mut smooth_peak_ : Double
  priv mut smooth_bass_ : Double
  priv mut smooth_mid_ : Double
  priv mut smooth_treble_ : Double
  priv mut smooth_centroid_ : Double
  priv mut pulse_ : Double
  priv mut beat_ : Double
  priv mut time_ : Double
  priv mut frame_count_ : Int32
  priv mut packet_count_ : Int32
  priv mut last_packet_age_ : Double
  priv mut intensity_ : Double
  priv mut palette_ : Int32
  priv history_ : Array[Double]
  priv mut history_index_ : Int32
}

///|
pub fn AudioReactiveVisualizer::new() -> AudioReactiveVisualizer {
  let history : Array[Double] = []
  for _ in 0..<72 {
    history.push(0.0)
  }
  {
    features_: AudioFeatures::silent(),
    smooth_rms_: 0.0,
    smooth_peak_: 0.0,
    smooth_bass_: 0.0,
    smooth_mid_: 0.0,
    smooth_treble_: 0.0,
    smooth_centroid_: 0.0,
    pulse_: 0.0,
    beat_: 0.0,
    time_: 0.0,
    frame_count_: 0,
    packet_count_: 0,
    last_packet_age_: 1.0,
    intensity_: 1.0,
    palette_: 0,
    history_: history,
    history_index_: 0,
  }
}

///|
pub fn AudioReactiveVisualizer::features(
  self : AudioReactiveVisualizer,
) -> AudioFeatures {
  self.features_
}

///|
pub fn AudioReactiveVisualizer::smooth_rms(
  self : AudioReactiveVisualizer,
) -> Double {
  self.smooth_rms_
}

///|
pub fn AudioReactiveVisualizer::smooth_bass(
  self : AudioReactiveVisualizer,
) -> Double {
  self.smooth_bass_
}

///|
pub fn AudioReactiveVisualizer::smooth_mid(
  self : AudioReactiveVisualizer,
) -> Double {
  self.smooth_mid_
}

///|
pub fn AudioReactiveVisualizer::smooth_treble(
  self : AudioReactiveVisualizer,
) -> Double {
  self.smooth_treble_
}

///|
pub fn AudioReactiveVisualizer::beat(self : AudioReactiveVisualizer) -> Double {
  self.beat_
}

///|
pub fn AudioReactiveVisualizer::pulse(self : AudioReactiveVisualizer) -> Double {
  self.pulse_
}

///|
pub fn AudioReactiveVisualizer::energy(
  self : AudioReactiveVisualizer,
) -> Double {
  ((
    self.smooth_bass_ * 0.45 +
    self.smooth_mid_ * 0.30 +
    self.smooth_treble_ * 0.25
  ) *
  self.intensity_)
  .max(0.0)
  .min(1.0)
}

///|
pub fn AudioReactiveVisualizer::frame_count(
  self : AudioReactiveVisualizer,
) -> Int32 {
  self.frame_count_
}

///|
pub fn AudioReactiveVisualizer::packet_count(
  self : AudioReactiveVisualizer,
) -> Int32 {
  self.packet_count_
}

///|
pub fn AudioReactiveVisualizer::fft_bins(
  self : AudioReactiveVisualizer,
) -> Int32 {
  self.features_.fft.length()
}

///|
pub fn AudioReactiveVisualizer::intensity(
  self : AudioReactiveVisualizer,
) -> Double {
  self.intensity_
}

///|
pub fn AudioReactiveVisualizer::set_intensity(
  self : AudioReactiveVisualizer,
  value : Double,
) -> Unit {
  let value = if value.is_nan() || value.is_inf() { 1.0 } else { value }
  self.intensity_ = value.max(0.25).min(2.5)
}

///|
pub fn AudioReactiveVisualizer::palette(
  self : AudioReactiveVisualizer,
) -> Int32 {
  self.palette_
}

///|
pub fn AudioReactiveVisualizer::set_palette(
  self : AudioReactiveVisualizer,
  palette : Int32,
) -> Unit {
  self.palette_ = palette.max(0).min(2)
}

///|
/// Applies one host observation. FFT arrays are copied and normalized by
/// `AudioFeatures::new`; the visualizer retains only numeric state.
pub fn AudioReactiveVisualizer::push(
  self : AudioReactiveVisualizer,
  features : AudioFeatures,
) -> Unit {
  let previous_bass = self.smooth_bass_
  self.features_ = features
  self.packet_count_ = self.packet_count_ + 1
  self.last_packet_age_ = 0.0
  self.smooth_rms_ = smooth_signal(self.smooth_rms_, features.rms)
  self.smooth_peak_ = smooth_signal(self.smooth_peak_, features.peak)
  self.smooth_bass_ = smooth_signal(self.smooth_bass_, features.bass)
  self.smooth_mid_ = smooth_signal(self.smooth_mid_, features.mid)
  self.smooth_treble_ = smooth_signal(self.smooth_treble_, features.treble)
  self.smooth_centroid_ = smooth_signal(
    self.smooth_centroid_,
    features.centroid,
  )
  if features.bass > previous_bass * 1.35 + 0.035 && features.bass > 0.08 {
    self.beat_ = 1.0
  }
  self.pulse_ = self.pulse_.max(features.rms * 0.85 + features.peak * 0.35)
  let energy = ((
      features.bass * 0.45 + features.mid * 0.30 + features.treble * 0.25
    ) *
    self.intensity_)
    .max(0.0)
    .min(1.0)
  self.history_[self.history_index_] = energy
  self.history_index_ = (self.history_index_ + 1) % self.history_.length()
}

///|
/// Advances decay and animation time. `dt` is clamped to 50 ms so a stalled
/// host cannot jump the visualizer.
pub fn AudioReactiveVisualizer::update(
  self : AudioReactiveVisualizer,
  dt : Double,
) -> Unit {
  let dt = if dt.is_nan() || dt.is_inf() { 0.0 } else { dt.max(0.0).min(0.05) }
  self.time_ = self.time_ + dt
  self.frame_count_ = self.frame_count_ + 1
  self.beat_ = (self.beat_ - dt * 2.4).max(0.0)
  self.pulse_ = (self.pulse_ - dt * 1.7).max(0.0)
  self.last_packet_age_ = self.last_packet_age_ + dt
  if self.last_packet_age_ > 0.30 {
    let decay = (dt * 1.9).min(1.0)
    self.smooth_rms_ = self.smooth_rms_ * (1.0 - decay)
    self.smooth_peak_ = self.smooth_peak_ * (1.0 - decay)
    self.smooth_bass_ = self.smooth_bass_ * (1.0 - decay)
    self.smooth_mid_ = self.smooth_mid_ * (1.0 - decay)
    self.smooth_treble_ = self.smooth_treble_ * (1.0 - decay)
  }
  if self.last_packet_age_ > 0.30 {
    self.history_[self.history_index_] = 0.0
    self.history_index_ = (self.history_index_ + 1) % self.history_.length()
  }
}

///|
pub fn AudioReactiveVisualizer::setup(
  self : AudioReactiveVisualizer,
  sketch : @p5.Sketch,
) -> Unit {
  let _ = self
  sketch.background(rgba(3.0, 6.0, 18.0, 255.0))
  sketch.smooth()
}

///|
/// Draws a radial FFT spectrum, a bass-driven core, orbiting accents, and a
/// short energy history. All geometry is derived from host numbers.
pub fn AudioReactiveVisualizer::draw(
  self : AudioReactiveVisualizer,
  sketch : @p5.Sketch,
) -> Unit {
  let width = sketch.width
  let height = sketch.height
  let cx = width * 0.5
  let cy = height * 0.47
  let intensity = self.intensity_
  let energy = self.energy()

  sketch.background(rgba(3.0, 6.0, 18.0, 255.0))

  sketch.no_fill()
  sketch.stroke(rgba(74.0, 132.0, 210.0, 22.0))
  sketch.stroke_weight(1.0)
  for index in 0..<7 {
    let radius = 92.0 + index.to_double() * 28.0
    sketch.ellipse(cx, cy, radius * 2.0, height=radius * 1.74)
  }

  let fft = self.features_.fft
  let count = fft.length()
  for index in 0..<count {
    let t = index.to_double() / count.to_double()
    let value = (fft[index] * intensity).max(0.0).min(1.0)
    let angle = t * @p5.TAU + self.time_ * 0.18 - @p5.HALF_PI
    let inner = 88.0 + self.smooth_bass_ * 26.0
    let outer = inner + 10.0 + value * 158.0 + self.pulse_ * 14.0
    let x1 = cx + @cmath.cos(angle) * inner
    let y1 = cy + @cmath.sin(angle) * inner
    let x2 = cx + @cmath.cos(angle) * outer
    let y2 = cy + @cmath.sin(angle) * outer
    sketch.stroke(palette_color(self.palette_, t, 135.0 + value * 112.0))
    sketch.stroke_weight(2.0 + value * 4.8)
    sketch.line(x1, y1, x2, y2)
    let mirror = angle + @p5.PI
    let mx = cx + @cmath.cos(mirror) * (inner + 8.0)
    let my = cy + @cmath.sin(mirror) * (inner + 8.0)
    let mx2 = cx + @cmath.cos(mirror) * (outer * 0.92)
    let my2 = cy + @cmath.sin(mirror) * (outer * 0.92)
    sketch.stroke(palette_color(self.palette_, t, 38.0 + value * 34.0))
    sketch.stroke_weight(1.0 + value * 2.0)
    sketch.line(mx, my, mx2, my2)
  }

  sketch.no_stroke()
  let core = 24.0 + self.smooth_bass_ * 58.0 + self.pulse_ * 20.0
  for ring in 0..<4 {
    let radius = core * (1.0 + ring.to_double() * 0.62)
    sketch.fill(
      palette_color(self.palette_, 0.45, 12.0 + ring.to_double() * 2.0),
    )
    sketch.circle(cx, cy, radius * 2.0)
  }
  sketch.fill(palette_color(self.palette_, 0.58, 214.0))
  sketch.circle(cx, cy, core * 2.0)
  sketch.fill(rgba(242.0, 255.0, 255.0, 226.0))
  sketch.circle(cx, cy, core * 0.58)

  for index in 0..<12 {
    let angle = self.time_ * 0.72 +
      index.to_double() * @p5.TAU / 12.0 +
      self.smooth_centroid_ * @p5.TAU
    let radius = 148.0 +
      self.smooth_mid_ * 74.0 +
      @cmath.sin(self.time_ * 0.9 + index.to_double()) * 9.0
    let x = cx + @cmath.cos(angle) * radius
    let y = cy + @cmath.sin(angle) * radius * 0.94
    sketch.fill(palette_color(self.palette_, index.to_double() / 12.0, 150.0))
    sketch.circle(x, y, 4.0 + self.smooth_treble_ * 12.0)
  }

  let history_length = self.history_.length()
  let baseline = height - 78.0
  for index in 0..<history_length {
    let history_index = (self.history_index_ + index) % history_length
    let value = (self.history_[history_index] * intensity).max(0.0).min(1.0)
    let x = 42.0 +
      index.to_double() * (width - 84.0) / (history_length - 1).to_double()
    sketch.stroke(palette_color(self.palette_, value, 90.0 + value * 140.0))
    sketch.stroke_weight(2.0)
    sketch.line(x, baseline, x, baseline - value * 54.0)
  }

  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(124.0, 226.0, 255.0, 220.0))
  sketch.text_font("system-ui")
  sketch.text_size(11.0)
  sketch.text("AUDIO REACTIVE / HOST WEB AUDIO FFT", 36.0, 30.0)
  sketch.fill(rgba(232.0, 247.0, 255.0, 226.0))
  sketch.text_size(26.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text("signal -> MoonBit -> p5", 36.0, 48.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(150.0, 184.0, 224.0, 178.0))
  sketch.text_size(10.0)
  sketch.text("NO MOONBIT DECODER", width - 36.0, 30.0)
  sketch.text("RMS / PEAK / BASS / MID / TREBLE / FFT32", width - 36.0, 46.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(rgba(150.0, 184.0, 224.0, 178.0))
  sketch.text_size(10.0)
  sketch.text(
    "rms " +
    @p5.round(self.smooth_rms_, decimals=2).to_string() +
    "  bass " +
    @p5.round(self.smooth_bass_, decimals=2).to_string() +
    "  mid " +
    @p5.round(self.smooth_mid_, decimals=2).to_string() +
    "  treble " +
    @p5.round(self.smooth_treble_, decimals=2).to_string(),
    36.0,
    height - 34.0,
  )
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.text(
    "energy " +
    @p5.round(energy, decimals=2).to_string() +
    "  packets " +
    self.packet_count_.to_string() +
    "  frame " +
    self.frame_count_.to_string(),
    width - 36.0,
    height - 34.0,
  )
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
}
