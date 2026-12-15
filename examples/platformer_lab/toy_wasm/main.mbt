///|
let toy_surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_game : @game.PlatformerGame = @game.PlatformerGame::new()

///|
let pointer : @game.PlatformerPointer = @game.PlatformerPointer::new()

///|
fn paint_frame() -> Unit {
  toy_surface.begin_frame()
  @paint.paint(toy_sketch, toy_game)
  toy_surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  paint_frame()
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  toy_game.advance(now_ms)
  paint_frame()
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  if @game.apply_platformer_key(toy_game, code, down != 0) {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  let _ = y
  pointer.down(toy_game, x)
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  let _ = y
  pointer.pointer_move(toy_game, x)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  let _ = y
  pointer.up(toy_game, x)
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  pointer.cancel(toy_game)
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  pointer.cancel(toy_game)
  @game.clear_platformer_input(toy_game)
}
