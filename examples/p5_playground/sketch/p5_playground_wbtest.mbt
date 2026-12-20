///|
test "p5 playground draws all four demos and keeps image/graphics badges" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  assert_true(playground.frame(0.0))
  let shapes = recorder.take().join("\n")
  assert_true(shapes.contains("p5 playground"))
  assert_true(shapes.contains("image 24x24"))
  assert_true(shapes.contains("rrect rgb(255,170,60)"))
  assert_true(shapes.contains("outlined"))

  playground.set_demo(1)
  assert_eq(playground.demo(), 1)
  assert_true(playground.frame(1000.0))
  let flow = recorder.take().join("\n")
  assert_true(flow.contains("flow field"))
  assert_true(flow.contains("300 particles"))

  playground.set_demo(2)
  assert_true(playground.frame(2000.0))
  let balls = recorder.take().join("\n")
  assert_true(balls.contains("bouncing balls"))

  playground.set_demo(3)
  ignore(playground.frame(3000.0))
  ignore(recorder.take())
  assert_true(playground.frame(6000.0))
  let intro = recorder.take().join("\n")
  assert_true(intro.contains("Mo Creative"))
  assert_true(intro.contains("MoonBit creative coding kit"))
  assert_true(intro.contains("host-decoded media"))
}

///|
test "p5 playground switching clamps and wraps demo index" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  playground.set_demo(-10)
  assert_eq(playground.demo(), 0)
  playground.set_demo(99)
  assert_eq(playground.demo(), 3)
  playground.next_demo()
  assert_eq(playground.demo(), 0)
  playground.next_demo()
  assert_eq(playground.demo(), 1)
}

///|
test "shapes pointer trail, n burst, and r reset are observable" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  ignore(playground.frame(0.0))
  ignore(recorder.take())
  assert_eq(playground.shapes_state.trail.length(), 0)
  playground.pointer_down(120.0, 140.0)
  playground.pointer_move(160.0, 180.0)
  assert_true(playground.frame(1000.0))
  assert_eq(playground.shapes_state.trail.length(), 1)
  ignore(recorder.take())
  playground.pointer_up(160.0, 180.0)
  playground.key_down("n")
  assert_true(playground.frame(2000.0))
  assert_eq(playground.shapes_state.trail.length(), 19)
  let log = recorder.take().join("\n")
  assert_true(log.contains("drag to paint"))
  playground.key_down("r")
  assert_true(playground.frame(3000.0))
  assert_eq(playground.shapes_state.trail.length(), 0)
}

///|
test "bouncing balls add on space and react to pointer repulsion" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  playground.set_demo(2)
  ignore(playground.frame(0.0))
  ignore(recorder.take())
  assert_eq(playground.ball_state.balls.length(), 18)
  playground.key_down(" ")
  ignore(playground.frame(1000.0))
  assert_eq(playground.ball_state.balls.length(), 19)
  let ball = playground.ball_state.balls[0]
  ball.x = 480.0
  ball.y = 260.0
  ball.vx = 0.0
  ball.vy = 0.0
  playground.pointer_down(480.0, 340.0)
  ignore(playground.frame(2000.0))
  assert_true(ball.vy < 0.0)
  assert_true(ball.vx.abs() < 0.001)
  let log = recorder.take().join("\n")
  assert_true(log.contains("gravity"))
  assert_true(log.contains("pointer repulsion"))
}

///|
test "flow wheel changes speed within bounds and reset reseeds" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  playground.set_demo(1)
  ignore(playground.frame(0.0))
  ignore(recorder.take())
  assert_eq(playground.flow_state.speed, 1.0)
  playground.pointer_wheel(-1000.0)
  assert_eq(playground.flow_state.speed, 0.2)
  playground.pointer_wheel(500.0)
  assert_eq(playground.flow_state.speed, 1.2)
  playground.pointer_wheel(10000.0)
  assert_eq(playground.flow_state.speed, 4.0)
  playground.reset()
  assert_eq(playground.flow_state.particles.length(), 300)
  for particle in playground.flow_state.particles {
    assert_true(particle.x >= 0.0 && particle.x <= 960.0)
    assert_true(particle.y >= 0.0 && particle.y <= 540.0)
  }
}

///|
test "reset is harmless on the self-playing introduction" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  playground.set_demo(3)
  ignore(playground.frame(0.0))
  playground.reset()
  ignore(playground.frame(0.0))
  ignore(playground.frame(3000.0))
  let log = recorder.take().join("\n")
  assert_true(
    log.contains("Three ideas, one kit") || log.contains("Mo Creative"),
  )
}

///|
test "reset clears held pointer and key state before the next frame" {
  let recorder = @p5.Recorder::new()
  let playground = P5Playground::new(recorder as &@p5.Surface, 960.0, 540.0)
  ignore(playground.frame(0.0))
  ignore(recorder.take())
  playground.pointer_down(120.0, 140.0)
  playground.key_down("n")
  assert_true(playground.shapes.mouse_is_pressed)
  assert_true(playground.shapes.key_is_down("n"))
  ignore(playground.frame(1000.0))
  assert_true(playground.shapes_state.trail.length() > 0)
  playground.reset()
  assert_false(playground.shapes.mouse_is_pressed)
  assert_false(playground.shapes.key_is_down("n"))
  ignore(recorder.take())
  assert_true(playground.frame(1000.0))
  assert_eq(playground.shapes_state.trail.length(), 0)
}
