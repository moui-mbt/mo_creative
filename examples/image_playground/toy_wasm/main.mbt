///|
priv struct ImageBridge {
  mut width : Int32
  mut height : Int32
  mut buffer : FixedArray[Byte]
  mut last_frame_ok : Bool
  mut last_frame_error : Int32
  mut last_filter_ok : Bool
}

///|
let bridge : ImageBridge = {
  width: 0,
  height: 0,
  buffer: FixedArray::make(0, b'\x00'),
  last_frame_ok: false,
  last_frame_error: 0,
  last_filter_ok: true,
}

///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let player : @player.ImagePlayground = @player.ImagePlayground::new()

///|
const MAX_FRAME_BYTES : Int64 = 64L * 1024L * 1024L

///|
fn reset_bridge(width : Int32, height : Int32) -> Unit {
  bridge.last_frame_error = 0
  if width <= 0 || height <= 0 {
    bridge.width = 0
    bridge.height = 0
    bridge.buffer = FixedArray::make(0, b'\x00')
    bridge.last_frame_ok = false
    bridge.last_frame_error = 1
    return
  }
  let width64 = width.to_int64()
  let height64 = height.to_int64()
  if width64 > MAX_FRAME_BYTES / 4L / height64 {
    bridge.width = 0
    bridge.height = 0
    bridge.buffer = FixedArray::make(0, b'\x00')
    bridge.last_frame_ok = false
    bridge.last_frame_error = 1
    return
  }
  let length = width64 * height64 * 4L
  bridge.width = width
  bridge.height = height
  if bridge.buffer.length() != length.to_int() {
    bridge.buffer = FixedArray::make(length.to_int(), b'\x00')
  }
  bridge.last_frame_ok = false
}

///|
fn write_byte(index : Int32, value : Int32) -> Unit {
  if index >= 0 && index < bridge.buffer.length() {
    bridge.buffer[index] = (value & 0xFF).to_byte()
  }
}

///|
fn write_word(offset : Int32, word : Int32) -> Unit {
  write_byte(offset + 0, word >> 0)
  write_byte(offset + 1, word >> 8)
  write_byte(offset + 2, word >> 16)
  write_byte(offset + 3, word >> 24)
}

///|
fn write_word_fast(offset : Int32, word : Int32) -> Unit {
  bridge.buffer.unsafe_set(offset + 0, (word & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 1, ((word >> 8) & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 2, ((word >> 16) & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 3, ((word >> 24) & 0xFF).to_byte())
}

///|
/// Starts one host-decoded image upload. The browser decodes PNG/JPEG and sends
/// RGBA8 bytes; MoonBit never receives a file, URL, or codec handle.
#export_name("runtime_frame_begin")
pub fn frame_begin(width : Int32, height : Int32) -> Unit {
  reset_bridge(width, height)
}

///|
/// Uploads 32 RGBA bytes as eight little-endian words.
#export_name("runtime_frame_chunk")
pub fn frame_chunk(
  offset : Int32,
  w0 : Int32,
  w1 : Int32,
  w2 : Int32,
  w3 : Int32,
  w4 : Int32,
  w5 : Int32,
  w6 : Int32,
  w7 : Int32,
) -> Unit {
  let length = bridge.buffer.length()
  if offset >= 0 && offset <= length - 32 {
    write_word_fast(offset + 0, w0)
    write_word_fast(offset + 4, w1)
    write_word_fast(offset + 8, w2)
    write_word_fast(offset + 12, w3)
    write_word_fast(offset + 16, w4)
    write_word_fast(offset + 20, w5)
    write_word_fast(offset + 24, w6)
    write_word_fast(offset + 28, w7)
    return
  }
  write_word(offset + 0, w0)
  write_word(offset + 4, w1)
  write_word(offset + 8, w2)
  write_word(offset + 12, w3)
  write_word(offset + 16, w4)
  write_word(offset + 20, w5)
  write_word(offset + 24, w6)
  write_word(offset + 28, w7)
}

///|
#export_name("runtime_frame_end")
pub fn frame_end() -> Unit {
  bridge.last_frame_error = 0
  if bridge.width <= 0 || bridge.height <= 0 {
    bridge.last_frame_ok = false
    bridge.last_frame_error = 1
    return
  }
  let rgba = bridge.buffer.unsafe_reinterpret_as_bytes()
  player.set_image(bridge.width, bridge.height, rgba) catch {
    @p5.ImageError::InvalidSize(_, _) => {
      bridge.last_frame_ok = false
      bridge.last_frame_error = 1
      return
    }
    @p5.ImageError::InvalidLength(_, _) => {
      bridge.last_frame_ok = false
      bridge.last_frame_error = 2
      return
    }
    @p5.ImageError::InvalidFilter(_) => {
      bridge.last_frame_ok = false
      bridge.last_frame_error = 3
      return
    }
    @p5.ImageError::OutOfBounds(_, _) => {
      bridge.last_frame_ok = false
      bridge.last_frame_error = 4
      return
    }
  }
  bridge.last_frame_ok = true
  sketch.request_redraw(frames=1)
}

///|
#export_name("runtime_last_frame_ok")
pub fn last_frame_ok() -> Int32 {
  if bridge.last_frame_ok {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_last_frame_error")
pub fn last_frame_error() -> Int32 {
  bridge.last_frame_error
}

///|
/// Selects a filter and strength atomically. `kind` is 0..=4
/// (Original, Grayscale, Invert, Threshold, Blur); `strength` is `0..=1`.
/// Returns 1 on success and 0 on an invalid parameter.
#export_name("runtime_set_filter")
pub fn set_filter(kind : Int32, strength : Double) -> Int32 {
  player.set_selection(@player.FilterKind::from_code(kind), strength) catch {
    _ => {
      bridge.last_filter_ok = false
      return 0
    }
  }
  bridge.last_filter_ok = true
  request_draw()
  return 1
}

///|
#export_name("runtime_reset_filter")
pub fn reset_filter() -> Int32 {
  player.reset() catch {
    _ => {
      bridge.last_filter_ok = false
      return 0
    }
  }
  bridge.last_filter_ok = true
  request_draw()
  return 1
}

///|
#export_name("runtime_last_filter_ok")
pub fn last_filter_ok() -> Int32 {
  if bridge.last_filter_ok {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_filter_kind")
pub fn filter_kind() -> Int32 {
  player.filter().code()
}

///|
#export_name("runtime_filter_strength")
pub fn filter_strength() -> Double {
  player.strength()
}

///|
#export_name("runtime_frame_count")
pub fn frame_count() -> Int32 {
  player.frame_count()
}

///|
#export_name("runtime_image_width")
pub fn image_width() -> Int32 {
  player.width()
}

///|
#export_name("runtime_image_height")
pub fn image_height() -> Int32 {
  player.height()
}

///|
#export_name("runtime_has_image")
pub fn has_image() -> Int32 {
  if player.has_image() {
    1
  } else {
    0
  }
}

///|
fn draw_frame(now_ms : Double) -> Unit {
  ignore(sketch.frame(now_ms))
}

///|
fn draw_scene(s : @p5.Sketch) -> Unit {
  surface.begin_frame()
  player.draw(s)
  surface.end_frame()
}

///|
fn request_draw() -> Unit {
  sketch.request_redraw(frames=1)
  draw_frame(0.0)
}

///|
#export_name("_start")
pub fn start() -> Unit {
  sketch.no_loop()
  sketch.draw(draw_scene)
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
