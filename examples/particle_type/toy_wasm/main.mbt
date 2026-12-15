///|
let surface : @canvas.BrowserCanvasSurface = @canvas.BrowserCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let particles : @particle.ParticleType = @particle.ParticleType::new(
  seed=0x7E97,
)

///|
priv struct PointerState {
  mut x : Double
  mut y : Double
  mut visible : Bool
}

///|
let pointer : PointerState = { x: 480.0, y: 270.0, visible: true, }

///|
fn draw_frame(now_ms : Double) -> Unit {
  surface.begin_frame()
  ignore(sketch.frame(now_ms))
  surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  sketch.setup(fn(s) { particles.setup(s) })
  sketch.draw(fn(s) {
    particles.set_pointer(pointer.x, pointer.y, pointer.visible)
    particles.update(s.delta_time / 1000.0)
    particles.draw(s)
  })
  draw_frame(0.0)
}

///|
#export_name("runtime_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}

///|
#export_name("runtime_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  pointer.x = x
  pointer.y = y
  pointer.visible = true
  sketch.pointer_move(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("runtime_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  pointer.x = x
  pointer.y = y
  pointer.visible = true
  sketch.pointer_down(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("runtime_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  pointer.x = x
  pointer.y = y
  pointer.visible = true
  sketch.pointer_up(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("runtime_pointer_cancel")
pub fn pointer_cancel() -> Unit {
  pointer.visible = false
  particles.set_pointer(0.0, 0.0, false)
}

///|
#export_name("runtime_key")
pub fn key(code : Int32, modifiers : Int32, down : Int32) -> Int32 {
  let _ = modifiers
  if down == 0 {
    return 0
  }
  let (dx, dy) = match code {
    37 | 65 => (-24.0, 0.0)
    39 | 68 => (24.0, 0.0)
    38 | 87 => (0.0, -24.0)
    40 | 83 => (0.0, 24.0)
    _ => return 0
  }
  pointer.x = (pointer.x + dx).max(0.0).min(960.0)
  pointer.y = (pointer.y + dy).max(0.0).min(540.0)
  pointer.visible = true
  sketch.pointer_move(pointer.x, pointer.y)
  particles.set_pointer(pointer.x, pointer.y, true)
  1
}

///|
#export_name("runtime_blur")
pub fn blur() -> Unit {
  pointer_cancel()
}
