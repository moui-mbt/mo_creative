///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let runner : @game.Runner = @game.Runner::new(seed=0xB11B)

///|
fn paint_frame() -> Unit {
  surface.begin_frame()
  @game_sketch.paint(sketch, runner.game())
  surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  paint_frame()
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  runner.advance(now_ms)
  paint_frame()
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  match @game.key_code_action(code, down != 0) {
    Some(action) => {
      runner.handle_action(action)
      1
    }
    None => 0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(_x : Double, _y : Double) -> Unit {
  runner.handle_event(@engine.pointer_event(true))
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(_x : Double, _y : Double) -> Unit {
  ()
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(_x : Double, _y : Double) -> Unit {
  runner.handle_event(@engine.pointer_event(false))
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  runner.handle_event(@engine.pointer_event(false))
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  runner.handle_event(@engine.pointer_event(false))
}
