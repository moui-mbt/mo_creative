///|
/// Browser Toy ABI for the p5 playground. Canvas2D drawing stays in the
/// shared `BrowserCanvasSurface`; this file only routes host input into the
/// active `@p5.Sketch`.
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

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
#export_name("_start")
pub fn start() -> Unit {
  draw_frame(0.0)
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}

///|
#export_name("runtime_set_demo")
pub fn set_demo(demo : Int32) -> Unit {
  playground.set_demo(demo)
  request_draw()
}

///|
#export_name("runtime_demo")
pub fn demo() -> Int32 {
  playground.demo()
}

///|
#export_name("runtime_next_demo")
pub fn next_demo() -> Unit {
  playground.next_demo()
  request_draw()
}

///|
#export_name("runtime_reset")
pub fn reset() -> Unit {
  playground.reset()
  request_draw()
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  playground.pointer_down(x, y)
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  playground.pointer_move(x, y)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  playground.pointer_up(x, y)
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  playground.pointer_leave()
}

///|
#export_name("runtime_wheel")
pub fn wheel(delta : Double) -> Int32 {
  playground.pointer_wheel(delta)
  1
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  match @playground.p5_key_action(code) {
    Some(@playground.Demo(demo)) => {
      if down != 0 {
        playground.set_demo(demo)
        request_draw()
      }
      1
    }
    Some(@playground.Reset) => {
      if down != 0 {
        playground.reset()
        request_draw()
      }
      1
    }
    Some(@playground.Key(key)) => {
      if down != 0 {
        playground.key_down(key)
      } else {
        playground.key_up(key)
      }
      1
    }
    None => 0
  }
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  playground.pointer_leave()
}
