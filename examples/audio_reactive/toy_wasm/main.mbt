///|
const AUDIO_FFT_BINS : Int32 = 32

///|
priv struct AudioBridge {
  mut active : Bool
  mut rms : Double
  mut peak : Double
  mut bass : Double
  mut mid : Double
  mut treble : Double
  mut centroid : Double
  bins : FixedArray[Double]
  mut cursor : Int32
  mut last_ok : Bool
}

///|
let bridge : AudioBridge = {
  active: false,
  rms: 0.0,
  peak: 0.0,
  bass: 0.0,
  mid: 0.0,
  treble: 0.0,
  centroid: 0.0,
  bins: FixedArray::make(AUDIO_FFT_BINS.to_int(), 0.0),
  cursor: 0,
  last_ok: true,
}

///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let visualizer : @audio.AudioReactiveVisualizer = @audio.AudioReactiveVisualizer::new()

///|
fn draw_frame(now_ms : Double) -> Unit {
  surface.begin_frame()
  ignore(sketch.frame(now_ms))
  surface.end_frame()
}

///|
fn request_draw() -> Unit {
  sketch.request_redraw(frames=1)
  draw_frame(0.0)
}

///|
/// Starts one normalized feature packet. The browser sends six scalar features
/// followed by exactly 32 ordered FFT bins and a commit.
#export_name("runtime_audio_begin")
pub fn audio_begin(
  rms : Double,
  peak : Double,
  bass : Double,
  mid : Double,
  treble : Double,
  centroid : Double,
) -> Unit {
  bridge.active = true
  bridge.last_ok = true
  bridge.cursor = 0
  bridge.rms = rms
  bridge.peak = peak
  bridge.bass = bass
  bridge.mid = mid
  bridge.treble = treble
  bridge.centroid = centroid
}

///|
/// Appends one FFT bin. Bins must arrive in order from 0 to 31; a duplicate,
/// gap, or out-of-range index invalidates the packet.
#export_name("runtime_audio_bin")
pub fn audio_bin(index : Int32, value : Double) -> Unit {
  if !bridge.active ||
    index != bridge.cursor ||
    index < 0 ||
    index >= AUDIO_FFT_BINS {
    bridge.last_ok = false
    return
  }
  let value = if value.is_nan() || value.is_inf() {
    0.0
  } else {
    value.max(0.0).min(1.0)
  }
  bridge.bins[index.to_int()] = value
  bridge.cursor = bridge.cursor + 1
}

///|
/// Commits a complete packet into MoonBit state. Returns 1 on success and 0 on
/// an incomplete or invalid packet; a failed packet leaves the previous state.
#export_name("runtime_audio_commit")
pub fn audio_commit() -> Int32 {
  if !bridge.active || !bridge.last_ok || bridge.cursor != AUDIO_FFT_BINS {
    bridge.active = false
    bridge.last_ok = false
    return 0
  }
  let fft : Array[Double] = []
  for index in 0..<AUDIO_FFT_BINS.to_int() {
    fft.push(bridge.bins[index])
  }
  visualizer.push(
    @audio.AudioFeatures::new(
      rms=bridge.rms,
      peak=bridge.peak,
      bass=bridge.bass,
      mid=bridge.mid,
      treble=bridge.treble,
      centroid=bridge.centroid,
      fft~,
    ),
  )
  bridge.active = false
  1
}

///|
#export_name("runtime_audio_last_ok")
pub fn audio_last_ok() -> Int32 {
  if bridge.last_ok {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_set_intensity")
pub fn set_intensity(value : Double) -> Unit {
  visualizer.set_intensity(value)
  request_draw()
}

///|
#export_name("runtime_set_palette")
pub fn set_palette(code : Int32) -> Unit {
  visualizer.set_palette(code)
  request_draw()
}

///|
#export_name("runtime_audio_packets")
pub fn audio_packets() -> Int32 {
  visualizer.packet_count()
}

///|
#export_name("runtime_audio_fft_bins")
pub fn audio_fft_bins() -> Int32 {
  AUDIO_FFT_BINS
}

///|
#export_name("runtime_audio_rms")
pub fn audio_rms() -> Double {
  visualizer.smooth_rms()
}

///|
#export_name("runtime_audio_bass")
pub fn audio_bass() -> Double {
  visualizer.smooth_bass()
}

///|
#export_name("runtime_audio_mid")
pub fn audio_mid() -> Double {
  visualizer.smooth_mid()
}

///|
#export_name("runtime_audio_treble")
pub fn audio_treble() -> Double {
  visualizer.smooth_treble()
}

///|
#export_name("runtime_audio_beat")
pub fn audio_beat() -> Double {
  visualizer.beat()
}

///|
#export_name("runtime_audio_pulse")
pub fn audio_pulse() -> Double {
  visualizer.pulse()
}

///|
#export_name("runtime_audio_energy")
pub fn audio_energy() -> Double {
  visualizer.energy()
}

///|
#export_name("runtime_audio_intensity")
pub fn audio_intensity() -> Double {
  visualizer.intensity()
}

///|
#export_name("runtime_audio_palette")
pub fn audio_palette() -> Int32 {
  visualizer.palette()
}

///|
#export_name("runtime_frame_count")
pub fn frame_count() -> Int32 {
  visualizer.frame_count()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  sketch.setup(fn(s) { visualizer.setup(s) })
  sketch.draw(fn(s) {
    visualizer.update(s.delta_time / 1000.0)
    visualizer.draw(s)
  })
  draw_frame(0.0)
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}

///|
#export_name("runtime_key")
pub fn key(_code : Int32, _modifiers : Int32, _down : Int32) -> Int32 {
  0
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(_x : Double, _y : Double) -> Unit {
  ()
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(_x : Double, _y : Double) -> Unit {
  ()
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(_x : Double, _y : Double) -> Unit {
  ()
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  ()
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  ()
}
