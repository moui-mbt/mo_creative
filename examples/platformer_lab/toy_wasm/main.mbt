///|
let toy_surface : @canvas.ToyCanvasSurface = @canvas.ToyCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_game : @game.PlatformerGame = @game.PlatformerGame::new()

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
#export_name("toy_tick")
pub fn tick(now_ms : Double) -> Unit {
  toy_game.advance(now_ms)
  paint_frame()
}

///|
#export_name("toy_action")
pub fn action(action : Int32, down : Int32) -> Unit {
  if action == 3 {
    if down != 0 {
      toy_game.restart()
    }
  } else {
    toy_game.handle_action(action, down != 0)
  }
  paint_frame()
}

///|
#export_name("toy_pointer")
pub fn pointer(x : Double, down : Int32) -> Unit {
  toy_game.handle_pointer(x, down != 0)
  paint_frame()
}

///|
#export_name("toy_restart")
pub fn restart() -> Unit {
  toy_game.restart()
  paint_frame()
}
