///|
priv struct TextBridge {
  mut builder : StringBuilder
  mut uploading : Bool
  mut last_upload_ok : Bool
}

///|
let text_bridge : TextBridge = {
  builder: StringBuilder(),
  uploading: false,
  last_upload_ok: true,
}

///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let playground : @playground.TypographyPlayground = @playground.TypographyPlayground::new()

///|
fn draw_frame(now_ms : Double) -> Unit {
  ignore(sketch.frame(now_ms))
}

///|
fn draw_scene(s : @p5.Sketch) -> Unit {
  surface.begin_frame()
  playground.draw(s)
  surface.end_frame()
}

///|
fn request_draw() -> Unit {
  sketch.request_redraw(frames=1)
  draw_frame(0.0)
}

///|
/// Starts one UTF-16 code-point upload from the browser. MoonBit stores only
/// the resulting string; font files and shaping never cross the boundary.
#export_name("runtime_text_begin")
pub fn text_begin() -> Unit {
  text_bridge.builder = StringBuilder()
  text_bridge.uploading = true
  text_bridge.last_upload_ok = true
}

///|
#export_name("runtime_text_append")
pub fn text_append(code_point : Int32) -> Unit {
  if !text_bridge.uploading {
    text_bridge.last_upload_ok = false
    return
  }
  if code_point < 0 ||
    code_point > 0x10FFFF ||
    (code_point >= 0xD800 && code_point <= 0xDFFF) {
    text_bridge.last_upload_ok = false
    return
  }
  ignore(text_bridge.builder.write_char(code_point.unsafe_to_char()))
}

///|
#export_name("runtime_text_commit")
pub fn text_commit() -> Int32 {
  if !text_bridge.uploading {
    text_bridge.last_upload_ok = false
    return 0
  }
  playground.set_text(text_bridge.builder.to_string())
  text_bridge.uploading = false
  request_draw()
  if text_bridge.last_upload_ok {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_last_text_upload_ok")
pub fn last_text_upload_ok() -> Int32 {
  if text_bridge.last_upload_ok {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_set_font_size")
pub fn set_font_size(size : Double) -> Unit {
  playground.set_font_size(size)
  request_draw()
}

///|
#export_name("runtime_set_line_height")
pub fn set_line_height(height : Double) -> Unit {
  playground.set_line_height(height)
  request_draw()
}

///|
#export_name("runtime_set_letter_spacing")
pub fn set_letter_spacing(spacing : Double) -> Unit {
  playground.set_letter_spacing(spacing)
  request_draw()
}

///|
#export_name("runtime_set_wrap_width")
pub fn set_wrap_width(width : Double) -> Unit {
  playground.set_wrap_width(width)
  request_draw()
}

///|
#export_name("runtime_set_align")
pub fn set_align(code : Int32) -> Unit {
  playground.set_align_code(code)
  request_draw()
}

///|
#export_name("runtime_set_family")
pub fn set_family(code : Int32) -> Unit {
  let family = match code {
    1 => "monospace"
    2 => "serif"
    _ => "sans-serif"
  }
  playground.set_family(family)
  request_draw()
}

///|
#export_name("runtime_set_weight")
pub fn set_weight(weight : Int32) -> Unit {
  playground.set_weight(weight)
  request_draw()
}

///|
#export_name("runtime_frame_count")
pub fn frame_count() -> Int32 {
  playground.frame_count()
}

///|
#export_name("runtime_layout_width")
pub fn layout_width() -> Double {
  playground.layout_width()
}

///|
#export_name("runtime_layout_height")
pub fn layout_height() -> Double {
  playground.layout_height()
}

///|
#export_name("runtime_line_count")
pub fn line_count() -> Int32 {
  playground.line_count()
}

///|
#export_name("runtime_ascent")
pub fn ascent() -> Double {
  playground.ascent()
}

///|
#export_name("runtime_descent")
pub fn descent() -> Double {
  playground.descent()
}

///|
#export_name("runtime_line_gap")
pub fn line_gap() -> Double {
  playground.line_gap()
}

///|
#export_name("runtime_is_truncated")
pub fn is_truncated() -> Int32 {
  if playground.truncated() {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_font_size")
pub fn font_size() -> Double {
  playground.font_size()
}

///|
#export_name("runtime_line_height")
pub fn line_height() -> Double {
  playground.line_height()
}

///|
#export_name("runtime_letter_spacing")
pub fn letter_spacing() -> Double {
  playground.letter_spacing()
}

///|
#export_name("runtime_wrap_width")
pub fn wrap_width() -> Double {
  playground.wrap_width()
}

///|
#export_name("runtime_alignment")
pub fn alignment() -> Int32 {
  playground.align().code()
}

///|
#export_name("runtime_weight")
pub fn weight() -> Int32 {
  playground.weight()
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
