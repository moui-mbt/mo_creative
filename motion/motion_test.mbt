///|
using @motion {
  type Body,
  type Motion,
  type MotionConfig,
  type MotionInput,
  camera_clamp_x,
}

///|
struct TestMap {
  width : Int32
  height : Int32
  solid : Array[Bool]
}

///|
fn TestMap::new(width : Int32, height : Int32) -> TestMap {
  let solid : Array[Bool] = []
  for _ in 0..<(width * height) {
    solid.push(false)
  }
  { width, height, solid, }
}

///|
fn TestMap::set(self : TestMap, x : Int32, y : Int32) -> Unit {
  if x >= 0 && y >= 0 && x < self.width && y < self.height {
    self.solid[y * self.width + x] = true
  }
}

///|
fn TestMap::solid_at(self : TestMap, x : Int32, y : Int32) -> Bool {
  if x >= 0 && y >= 0 && x < self.width && y < self.height {
    self.solid[y * self.width + x]
  } else {
    false
  }
}

///|
fn TestMap::fill_row(
  self : TestMap,
  y : Int32,
  from : Int32,
  to : Int32,
) -> Unit {
  for x in from..<to {
    self.set(x, y)
  }
}

///|
fn close(left : Double, right : Double) -> Bool {
  (left - right).abs() <= 1.0e-9
}

///|
fn test_ground() -> TestMap {
  let map = TestMap::new(32, 16)
  map.fill_row(10, 0, 32)
  map
}

///|
fn step(
  config : MotionConfig,
  body : Body,
  map : TestMap,
  input : MotionInput,
) -> Unit {
  Motion::step(config, body, input, fn(x, y) { map.solid_at(x, y) })
}

///|
test "body settles and stays put" {
  let config = MotionConfig::new()
  let map = test_ground()
  let body = Body::new(160.0, 320.0)
  for _ in 0..<3 {
    step(config, body, map, MotionInput::none())
  }
  assert_true(body.on_ground)
  assert_eq(body.x, 160)
  assert_eq(body.y, 320)
  assert_eq(body.vy, 0.0)
  assert_eq(body.acc_y, 0.0)
  let settled_x = body.fx
  let settled_y = body.fy
  for _ in 0..<30 {
    step(config, body, map, MotionInput::none())
  }
  assert_eq(body.fx, settled_x)
  assert_eq(body.fy, settled_y)
  assert_true(body.on_ground)
}

///|
test "jump arcs and lands at the original height" {
  let config = MotionConfig::new()
  let map = test_ground()
  let body = Body::new(160.0, 320.0)
  for _ in 0..<3 {
    step(config, body, map, MotionInput::none())
  }
  let ground_y = body.fy
  let mut apex = body.fy
  step(config, body, map, MotionInput::new(jump_pressed=true, jump_held=true))
  assert_true(body.vy < 0.0)
  for _ in 0..<60 {
    step(config, body, map, MotionInput::new(jump_held=true))
    apex = apex.min(body.fy)
  }
  assert_true(apex < ground_y - 32.0)
  assert_true(body.on_ground)
  assert_eq(body.fy, ground_y)
}

///|
test "coyote time allows a jump after walking off a ledge" {
  let config = MotionConfig::new()
  let map = TestMap::new(32, 16)
  map.fill_row(10, 0, 5)
  let body = Body::new(48.0, 320.0)
  for _ in 0..<3 {
    step(config, body, map, MotionInput::none())
  }
  let mut walked_off = false
  let mut ticks = 0
  while ticks < 120 && !walked_off {
    step(config, body, map, MotionInput::new(right_held=true))
    if !body.on_ground {
      walked_off = true
      step(
        config,
        body,
        map,
        MotionInput::new(right_held=true, jump_pressed=true, jump_held=true),
      )
      assert_true(body.vy < 0.0)
    }
    ticks = ticks + 1
  }
  assert_true(walked_off)
}

///|
test "buffered jump latches and does not fire mid-air" {
  let config = MotionConfig::new()
  let map = test_ground()
  let body = Body::new(160.0, 320.0)
  for _ in 0..<3 {
    step(config, body, map, MotionInput::none())
  }
  step(config, body, map, MotionInput::new(jump_pressed=true, jump_held=true))
  for _ in 0..<12 {
    step(config, body, map, MotionInput::none())
  }
  assert_true(!body.on_ground)
  step(config, body, map, MotionInput::new(jump_pressed=true))
  assert_eq(body.buffer, config.jump_buffer_ticks)
  for _ in 0..<config.jump_buffer_ticks {
    step(config, body, map, MotionInput::none())
  }
  assert_eq(body.buffer, 0)
  assert_true(!body.on_ground)
  for _ in 0..<40 {
    step(config, body, map, MotionInput::none())
  }
  assert_true(body.on_ground)
}

///|
test "max-speed run cannot tunnel through a one-tile wall" {
  let config = MotionConfig::new(run_acceleration=40.0, run_speed=40.0)
  let map = test_ground()
  map.set(8, 8)
  map.set(8, 9)
  let body = Body::new(48.0, 320.0)
  for _ in 0..<20 {
    step(config, body, map, MotionInput::new(right_held=true))
  }
  assert_eq(body.fx, 246.0)
  assert_eq(body.vx, 0.0)
  Motion::step(config, body, MotionInput::none(), fn(x, y) {
    map.solid_at(x, y)
  })
  assert_eq(body.x, 246)
  assert_true(body.fx + 10.0 <= 8.0 * 32.0)
}

///|
test "sub-pixel motion accumulates instead of truncating" {
  let config = MotionConfig::new(
    gravity=0.0,
    run_acceleration=0.25,
    run_speed=10.0,
  )
  let map = TestMap::new(32, 16)
  let body = Body::new(16.0, 64.0)
  for _ in 0..<2 {
    step(config, body, map, MotionInput::new(right_held=true))
  }
  assert_eq(body.fx, 16.0)
  assert_true(close(body.acc_x, 0.75))
  step(config, body, map, MotionInput::new(right_held=true))
  assert_eq(body.fx, 17.0)
  assert_true(close(body.acc_x, 0.5))
}

///|
test "negative tile coordinates use floor division" {
  let config = MotionConfig::new(gravity=0.0)
  let map = TestMap::new(8, 8)
  let body = Body::new(10.0, 64.0)
  let solid = fn(x : Int32, y : Int32) -> Bool {
    (x == -1 && y == 1) || map.solid_at(x, y)
  }
  for _ in 0..<10 {
    Motion::step(config, body, MotionInput::new(left_held=true), solid)
  }
  assert_eq(body.fx, 10.0)
  assert_eq(body.vx, 0.0)
}

///|
test "deterministic replay produces the same body state" {
  let config = MotionConfig::new()
  let map = TestMap::new(48, 16)
  map.fill_row(10, 0, 48)
  map.fill_row(9, 16, 20)
  map.fill_row(8, 30, 34)
  let left = Body::new(80.0, 320.0)
  let right = Body::new(80.0, 320.0)
  for tick in 0..<240 {
    let phase = tick % 48
    let input = MotionInput::new(
      left_held=phase >= 34,
      right_held=phase < 26,
      jump_pressed=tick % 19 == 0,
      jump_held=tick % 19 < 9,
    )
    Motion::step(config, left, input, fn(x, y) { map.solid_at(x, y) })
    Motion::step(config, right, input, fn(x, y) { map.solid_at(x, y) })
  }
  assert_eq(left, right)
}

///|
test "camera clamp keeps the view inside the level" {
  assert_eq(camera_clamp_x(-20.0, 320.0, 960.0), 0.0)
  assert_eq(camera_clamp_x(400.0, 320.0, 960.0), 400.0)
  assert_eq(camera_clamp_x(900.0, 320.0, 960.0), 640.0)
  assert_eq(camera_clamp_x(10.0, 320.0, 200.0), 0.0)
}
