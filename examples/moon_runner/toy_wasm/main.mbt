///|
let toy_surface : ToyCanvasSurface = ToyCanvasSurface::new()

///|
let toy_sketch : @p5.Sketch = @p5.Sketch::new(
  toy_surface as &@p5.Surface,
  960.0,
  540.0,
)

///|
let toy_runner : @game.Runner = @game.Runner::new(seed=0xB11B)

///|
fn paint_frame() -> Unit {
  toy_surface.begin_frame()
  @game_sketch.paint(toy_sketch, toy_runner.game())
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
  toy_runner.advance(now_ms)
  paint_frame()
}

///|
#export_name("toy_primary")
pub fn primary(down : Int32) -> Unit {
  toy_runner.handle_event(@engine.pointer_event(down != 0))
}

///|
#export_name("toy_dash")
pub fn dash() -> Unit {
  toy_runner.handle_action(@game.Dash)
}

///|
#export_name("toy_pause")
pub fn pause() -> Unit {
  toy_runner.handle_action(@game.Pause)
}

///|
#export_name("toy_restart")
pub fn restart() -> Unit {
  toy_runner.handle_action(@game.Restart)
}
