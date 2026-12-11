///|
let surface : @canvas.ToyCanvasSurface = @canvas.ToyCanvasSurface::new()

///|
let sketch : @p5.Sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)

///|
let orbit : @orbit.GenerativeOrbit = @orbit.GenerativeOrbit::new(seed=0x0B17)

///|
fn draw_frame(now_ms : Double) -> Unit {
  surface.begin_frame()
  ignore(sketch.frame(now_ms))
  surface.end_frame()
}

///|
#export_name("_start")
pub fn start() -> Unit {
  sketch.setup(fn(s) { orbit.setup(s) })
  sketch.draw(fn(s) {
    orbit.update(s.delta_time / 1000.0)
    orbit.draw(s)
  })
  draw_frame(0.0)
}

///|
#export_name("toy_tick")
pub fn tick(now_ms : Double) -> Unit {
  draw_frame(now_ms)
}
