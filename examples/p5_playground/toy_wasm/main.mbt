///|
/// Browser Toy ABI for the p5 playground. Canvas2D drawing stays in the
/// shared `ToyCanvasSurface`; this file only routes host input into the
/// active `@p5.Sketch`.
let surface : @canvas.ToyCanvasSurface = @canvas.ToyCanvasSurface::new()

///|
let playground : @playground.P5Playground = @playground.P5Playground::new(
  surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
fn draw_frame(now_ms : Double) -> Unit {
  surface.begin_frame()
  ignore(playground.frame(now_ms))
  surface.end_frame()
}

///|
fn request_draw() -> Unit {
  playground.request_redraw()
  draw_frame(0.0)
}

///|
fn key_string(code_point : Int32) -> String {
  if code_point < 0 ||
    code_point > 0x10FFFF ||
    (code_point >= 0xD800 && code_point <= 0xDFFF) {
    ""
  } else {
    code_point.unsafe_to_char().to_string()
  }
}

///|
#export_name("_start")
pub fn start() -> Unit {
  draw_frame(0.0)
}

///|
#export_name("toy_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}

///|
#export_name("toy_set_demo")
pub fn set_demo(demo : Int32) -> Unit {
  playground.set_demo(demo)
  request_draw()
}

///|
#export_name("toy_demo")
pub fn demo() -> Int32 {
  playground.demo()
}

///|
#export_name("toy_next_demo")
pub fn next_demo() -> Unit {
  playground.next_demo()
  request_draw()
}

///|
#export_name("toy_reset")
pub fn reset() -> Unit {
  playground.reset()
  request_draw()
}

///|
#export_name("toy_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  playground.pointer_down(x, y)
}

///|
#export_name("toy_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  playground.pointer_move(x, y)
}

///|
#export_name("toy_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  playground.pointer_up(x, y)
}

///|
#export_name("toy_pointer_leave")
pub fn pointer_leave() -> Unit {
  playground.pointer_leave()
}

///|
#export_name("toy_pointer_wheel")
pub fn pointer_wheel(delta : Double) -> Unit {
  playground.pointer_wheel(delta)
}

///|
#export_name("toy_key_down")
pub fn key_down(code_point : Int32) -> Unit {
  playground.key_down(key_string(code_point))
}

///|
#export_name("toy_key_up")
pub fn key_up(code_point : Int32) -> Unit {
  playground.key_up(key_string(code_point))
}
