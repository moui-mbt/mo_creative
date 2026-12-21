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
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let player : @player.VideoPlayer = @player.VideoPlayer::new()

///|
priv struct PlaybackInput {
  mut toggle_requested : Bool
}

///|
let playback_input : PlaybackInput = { toggle_requested: false, }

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
fn write_word_fast(offset : Int32, word : Int32) -> Unit {
  bridge.buffer.unsafe_set(offset + 0, (word & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 1, ((word >> 8) & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 2, ((word >> 16) & 0xFF).to_byte())
  bridge.buffer.unsafe_set(offset + 3, ((word >> 24) & 0xFF).to_byte())
}

///|
/// Starts one decoded video frame upload. The browser's `<video>` element
/// produces the RGBA bytes; MoonBit never opens or decodes the WebM file.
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
/// Records the browser media clock for the frame currently being uploaded.
/// Non-finite clocks fall back to `0.0`; negative values clamp to `0.0`.
#export_name("runtime_set_media_time")
pub fn set_media_time(media_time_ms : Double) -> Unit {
  bridge.media_time_ms = if media_time_ms.is_nan() || media_time_ms.is_inf() {
    0.0
  } else {
    media_time_ms.max(0.0)
  }
}

///|
#export_name("runtime_frame_end")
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
    sketch.request_redraw(frames=1)
  } else {
    bridge.last_frame_ok = false
    bridge.last_frame_error = 1
  }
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
#export_name("runtime_frame_count")
pub fn frame_count() -> Int32 {
  player.frame_count()
}

///|
#export_name("runtime_media_time_ms")
pub fn media_time_ms() -> Double {
  player.media_time_ms()
}

///|
fn draw_scene(s : @p5.Sketch) -> Unit {
  surface.begin_frame()
  player.draw(s)
  surface.end_frame()
}

///|
fn draw_frame(now_ms : Double) -> Unit {
  ignore(sketch.frame(now_ms))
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
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  if code == 32 || code == 80 {
    if down != 0 {
      playback_input.toggle_requested = true
    }
    1
  } else {
    0
  }
}

///|
#export_name("runtime_take_play_toggle")
pub fn take_play_toggle() -> Int32 {
  if playback_input.toggle_requested {
    playback_input.toggle_requested = false
    1
  } else {
    0
  }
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
