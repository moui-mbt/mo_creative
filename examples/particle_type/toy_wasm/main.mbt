///|
let surface : @canvas.ToyCanvasSurface = @canvas.ToyCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let particles : @particle.ParticleType = @particle.ParticleType::new(
  seed=0x7E97,
)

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
    particles.set_pointer(s.mouse_x, s.mouse_y, true)
    particles.update(s.delta_time / 1000.0)
    particles.draw(s)
  })
  draw_frame(0.0)
}

///|
#export_name("toy_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}

///|
#export_name("toy_pointer_move")
pub fn pointer_move(x : Double, y : Double) -> Unit {
  sketch.pointer_move(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("toy_pointer_down")
pub fn pointer_down(x : Double, y : Double) -> Unit {
  sketch.pointer_down(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("toy_pointer_up")
pub fn pointer_up(x : Double, y : Double) -> Unit {
  sketch.pointer_up(x, y)
  particles.set_pointer(x, y, true)
}

///|
#export_name("toy_pointer_leave")
pub fn pointer_leave() -> Unit {
  particles.set_pointer(0.0, 0.0, false)
}
