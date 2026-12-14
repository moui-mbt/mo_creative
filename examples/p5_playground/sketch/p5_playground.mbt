///|
/// Four p5-style sketches behind one Toy entry.
///
/// Every demo is a normal `@p5.Sketch` drawing into the host-provided
/// `Surface`. The package has no MoUI, TEA, native-host, HTTP, or codec
/// dependency, so it runs in native tests with `Recorder` and in the browser
/// Toy with `BrowserCanvasSurface`.
pub struct P5Playground {
  priv shapes : @p5.Sketch
  priv flow : @p5.Sketch
  priv balls : @p5.Sketch
  priv intro : @p5.Sketch
  priv shapes_state : ShapesState
  priv flow_state : FlowState
  priv ball_state : BallState
  priv width : Double
  priv height : Double
  mut demo : Int32
}

///|
pub fn P5Playground::new(
  surface : &@p5.Surface,
  width : Double,
  height : Double,
) -> P5Playground {
  let shapes = @p5.Sketch::new(surface, width, height)
  let flow = @p5.Sketch::new(surface, width, height)
  let balls = @p5.Sketch::new(surface, width, height)
  let intro = @p5.Sketch::new(surface, width, height)
  let shapes_state = ShapesState::new()
  let flow_state = FlowState::new()
  let ball_state = BallState::new()
  configure_shapes(shapes, shapes_state, width, height)
  configure_flow(flow, flow_state, width, height)
  configure_balls(balls, ball_state, width, height)
  configure_intro(intro, IntroState::new(), width, height)
  {
    shapes,
    flow,
    balls,
    intro,
    shapes_state,
    flow_state,
    ball_state,
    width,
    height,
    demo: 0,
  }
}

///|
pub fn P5Playground::demo(self : P5Playground) -> Int32 {
  self.demo
}

///|
pub fn P5Playground::set_demo(self : P5Playground, demo : Int32) -> Unit {
  self.demo = demo.max(0).min(3)
  self.request_redraw()
}

///|
pub fn P5Playground::next_demo(self : P5Playground) -> Unit {
  self.set_demo((self.demo + 1) % 4)
}

///|
pub fn P5Playground::frame(self : P5Playground, now_ms : Double) -> Bool {
  match self.demo {
    1 => self.flow.frame(now_ms)
    2 => self.balls.frame(now_ms)
    3 => self.intro.frame(now_ms)
    _ => self.shapes.frame(now_ms)
  }
}

///|
pub fn P5Playground::request_redraw(self : P5Playground) -> Unit {
  self.active().request_redraw(frames=1)
}

///|
pub fn P5Playground::reset(self : P5Playground) -> Unit {
  let sketch = self.active()
  match self.demo {
    1 => self.flow_state.reset(sketch, self.width, self.height)
    2 => self.ball_state.reset(sketch, self.width, self.height)
    3 => ()
    _ => self.shapes_state.trail.clear()
  }
  sketch.reset_sketch()
  sketch.request_redraw(frames=1)
}

///|
pub fn P5Playground::pointer_down(
  self : P5Playground,
  x : Double,
  y : Double,
) -> Unit {
  self.active().pointer_down(x, y)
}

///|
pub fn P5Playground::pointer_move(
  self : P5Playground,
  x : Double,
  y : Double,
) -> Unit {
  self.active().pointer_move(x, y)
}

///|
pub fn P5Playground::pointer_up(
  self : P5Playground,
  x : Double,
  y : Double,
) -> Unit {
  self.active().pointer_up(x, y)
}

///|
pub fn P5Playground::pointer_leave(self : P5Playground) -> Unit {
  let sketch = self.active()
  if sketch.mouse_is_pressed {
    sketch.pointer_up(sketch.mouse_x, sketch.mouse_y)
  }
}

///|
pub fn P5Playground::pointer_wheel(self : P5Playground, delta : Double) -> Unit {
  self.active().pointer_wheel(delta)
}

///|
pub fn P5Playground::key_down(self : P5Playground, key : String) -> Unit {
  self.active().key_down(key)
}

///|
pub fn P5Playground::key_up(self : P5Playground, key : String) -> Unit {
  self.active().key_up(key)
}

///|
fn P5Playground::active(self : P5Playground) -> @p5.Sketch {
  match self.demo {
    1 => self.flow
    2 => self.balls
    3 => self.intro
    _ => self.shapes
  }
}
