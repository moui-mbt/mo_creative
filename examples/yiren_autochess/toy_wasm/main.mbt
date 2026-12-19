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
fn load_records() -> Unit {
  run.apply_difficulty(@game.difficulty_from_id(@canvas.storage_int(4, 1)))
  let tiers : Array[Int32] = []
  for index in 0..<12 {
    tiers.push(@canvas.storage_int(5 + index, 0))
  }
  run.set_tier_records(tiers)
  run.apply_achievements(@canvas.storage_int(17, 0))
  run.set_records(
    @canvas.storage_int(0, 0),
    @canvas.storage_int(1, 0),
    @canvas.storage_int(2, 0),
    @canvas.storage_int(3, 0),
  )
  ignore(run.inherit_legacy_records())
}

///|
fn save_records() -> Unit {
  @canvas.set_storage_int(0, run.best_round())
  @canvas.set_storage_int(1, run.best_hp())
  @canvas.set_storage_int(2, run.runs())
  @canvas.set_storage_int(3, run.wins())
  for index in 0..<12 {
    @canvas.set_storage_int(5 + index, run.tier_record_at(index))
  }
  @canvas.set_storage_int(17, run.achievements())
}

///|
fn flush_preferences() -> Unit {
  if run.take_difficulty_dirty() {
    @canvas.set_storage_int(4, @game.difficulty_id(run.difficulty()))
  }
}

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
fn flush_sounds() -> Unit {
  for event in run.take_sounds() {
    @canvas.play_sound(@game.sound_id(event))
  }
}

///|
#export_name("_start")
pub fn start() -> Unit {
  run.set_reduced_motion(@canvas.prefers_reduced_motion())
  load_records()
  paint_frame()
  publish_state(0.0, true)
  flush_announcement()
  flush_sounds()
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  run.advance(now_ms)
  if run.complete_record() {
    save_records()
  }
  flush_preferences()
  paint_frame()
  publish_state(now_ms, false)
  flush_announcement()
  flush_sounds()
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  let consumed = @game.key_action(run, code, down != 0)
  flush_sounds()
  if consumed {
    1
  } else {
    0
  }
}

///|
#export_name("runtime_command")
pub fn command(id : Int32) -> Int32 {
  let consumed = @game.command_action(run, id)
  flush_announcement()
  flush_sounds()
  if consumed {
    publish_state(0.0, true)
    1
  } else {
    0
  }
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  ignore(@game.pointer_down(run, x, y))
  flush_sounds()
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  @game.pointer_move(run, x, y)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  @game.pointer_release_at(run, x, y)
  flush_sounds()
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
