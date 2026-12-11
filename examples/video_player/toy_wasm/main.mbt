///|
priv struct VideoBridge {
  mut width : Int32
  mut height : Int32
  mut buffer : FixedArray[Byte]
  mut media_time_ms : Double
  mut last_frame_ok : Bool
  mut last_frame_error : Int32
}

///|
let bridge : VideoBridge = {
  width: 0,
  height: 0,
  buffer: FixedArray::make(0, b'\x00'),
  media_time_ms: 0.0,
  last_frame_ok: false,
  last_frame_error: 0,
}

///|
let surface : @canvas.ToyCanvasSurface = @canvas.ToyCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let player : @player.VideoPlayer = @player.VideoPlayer::new()

///|
const MAX_FRAME_BYTES : Int64 = 64L * 1024L * 1024L

///|
fn reset_bridge(width : Int32, height : Int32) -> Unit {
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
  bridge.last_frame_error = 0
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
/// Starts one decoded video frame upload. The browser's `<video>` element
/// produces the RGBA bytes; MoonBit never opens or decodes the WebM file.
#export_name("toy_frame_begin")
pub fn frame_begin(width : Int32, height : Int32) -> Unit {
  reset_bridge(width, height)
}

///|
/// Uploads 32 RGBA bytes as eight little-endian words.
#export_name("toy_frame_chunk")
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
/// Records the browser media clock for the frame currently being uploaded.
#export_name("toy_set_media_time")
pub fn set_media_time(media_time_ms : Double) -> Unit {
  bridge.media_time_ms = if media_time_ms.is_nan() {
    0.0
  } else {
    media_time_ms.max(0.0)
  }
}

///|
#export_name("toy_frame_end")
pub fn frame_end() -> Unit {
  if bridge.width > 0 && bridge.height > 0 {
    let rgba = bridge.buffer.unsafe_reinterpret_as_bytes()
    player.set_frame(bridge.width, bridge.height, rgba, bridge.media_time_ms) catch {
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
      _ => {
        bridge.last_frame_ok = false
        bridge.last_frame_error = 3
        return
      }
    }
    bridge.last_frame_ok = true
    bridge.last_frame_error = 0
  } else {
    bridge.last_frame_ok = false
    bridge.last_frame_error = 1
  }
}

///|
#export_name("toy_last_frame_ok")
pub fn last_frame_ok() -> Int32 {
  if bridge.last_frame_ok {
    1
  } else {
    0
  }
}

///|
#export_name("toy_last_frame_error")
pub fn last_frame_error() -> Int32 {
  bridge.last_frame_error
}

///|
#export_name("toy_frame_count")
pub fn frame_count() -> Int32 {
  player.frame_count()
}

///|
#export_name("toy_media_time_ms")
pub fn media_time_ms() -> Double {
  player.media_time_ms()
}

///|
fn draw_frame(now_ms : Double) -> Unit {
  surface.begin_frame()
  ignore(sketch.frame(now_ms))
  surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  sketch.draw(fn(s) { player.draw(s) })
  draw_frame(0.0)
}

///|
#export_name("toy_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}
