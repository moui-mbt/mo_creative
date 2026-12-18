///|
/// Browser composition root. Host code only forwards input, advances the
/// animation clock, paints read-only state, publishes compact JSON, and writes
/// live-region announcements.

///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new_sized(
  1280.0, 720.0,
)

///|
let sketch : @p5.Sketch = @p5.Sketch::new(
  surface as &@p5.Surface,
  1280.0,
  720.0,
)

///|
let run : @game.YirenRun = @game.YirenRun::new(seed=424242U)

///|
priv struct PublishClock {
  mut version : Int32
  mut last_ms : Double
}

///|
let publish_clock : PublishClock = { version: -1, last_ms: -1000.0, }

///|
fn paint_frame() -> Unit {
  surface.begin_frame()
  @paint.draw_frame(sketch, run)
  surface.end_frame()
}

///|
fn publish_state(now_ms : Double, force : Bool) -> Unit {
  if force ||
    (
      run.state_version() != publish_clock.version &&
      now_ms - publish_clock.last_ms >= 100.0
    ) {
    @canvas.publish_state(@game.state_json(run))
    publish_clock.version = run.state_version()
    publish_clock.last_ms = now_ms
  }
}

///|
fn flush_announcement() -> Unit {
  let message = run.take_announcement()
  if message != "" {
    @canvas.announce(message)
  }
}

///|
#export_name("_start")
pub fn start() -> Unit {
  run.set_reduced_motion(@canvas.prefers_reduced_motion())
  paint_frame()
  publish_state(0.0, true)
  flush_announcement()
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  run.advance(now_ms)
  paint_frame()
  publish_state(now_ms, false)
  flush_announcement()
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  if @game.key_action(run, code, down != 0) {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  ignore(@game.pointer_down(run, x, y))
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  @game.pointer_move(run, x, y)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  let _ = x
  let _ = y
  @game.pointer_release(run)
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  @game.pointer_cancel(run)
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  @game.pointer_cancel(run)
}

///|
#export_name("runtime_wheel")
pub fn wheel(delta : Double) -> Int32 {
  let _ = delta
  0
}
