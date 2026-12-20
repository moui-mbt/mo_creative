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

///|
test "motion config and body sanitize non-finite inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let config = MotionConfig::new(
    gravity=infinity,
    jump_velocity=nan,
    max_fall_speed=infinity,
    run_acceleration=nan,
    run_speed=infinity,
    ground_friction=nan,
    air_friction=infinity,
    friction_threshold=nan,
    variable_jump_gravity_multiplier=infinity,
  )
  assert_eq(config.gravity, 0.42)
  assert_eq(config.jump_velocity, -9.5)
  assert_eq(config.max_fall_speed, 11.0)
  assert_eq(config.run_acceleration, 0.4)
  assert_eq(config.run_speed, 3.4)
  assert_eq(config.ground_friction, 0.72)
  assert_eq(config.air_friction, 0.94)
  assert_eq(config.friction_threshold, 0.05)
  assert_eq(config.variable_jump_gravity_multiplier, 1.4)

  let raw : MotionConfig = {
    body_width: 0,
    body_height: -3,
    tile_size: 0,
    gravity: nan,
    jump_velocity: infinity,
    max_fall_speed: nan,
    run_acceleration: infinity,
    run_speed: nan,
    ground_friction: infinity,
    air_friction: nan,
    friction_threshold: infinity,
    coyote_ticks: -2,
    jump_buffer_ticks: -1,
    variable_jump_gravity_multiplier: nan,
  }
  let map = TestMap::new(8, 8)
  let body = Body::new(nan, infinity)
  assert_eq(body.fx, 0.0)
  assert_eq(body.fy, 0.0)
  assert_eq(body.x, 0)
  assert_eq(body.y, 0)
  body.vx = infinity
  body.vy = nan
  body.acc_x = infinity
  body.acc_y = nan
  step(
    raw,
    body,
    map,
    MotionInput::new(right_held=true, jump_pressed=true, jump_held=true),
  )
  assert_true(body.fx.is_finite())
  assert_true(body.fy.is_finite())
  assert_true(body.vx.is_finite())
  assert_true(body.vy.is_finite())
  assert_true(body.acc_x.is_finite())
  assert_true(body.acc_y.is_finite())
  assert_eq(body.x, 0)
  assert_eq(body.y, 0)
  assert_false(body.on_ground)
}

///|
test "motion step bounds extreme speeds and oversized hitboxes" {
  let config = MotionConfig::new(
    body_width=2147483647,
    body_height=2147483647,
    tile_size=1,
    gravity=1.0e308,
    jump_velocity=-1.0e308,
    max_fall_speed=1.0e308,
    run_acceleration=1.0e308,
    run_speed=1.0e308,
    variable_jump_gravity_multiplier=1.0e308,
  )
  let map = TestMap::new(4, 4)
  let body = Body::new(10.0, 10.0)
  step(config, body, map, MotionInput::new(right_held=true))
  assert_eq(body.fx, 10.0)
  assert_eq(body.fy, 10.0)
  assert_eq(body.x, 10)
  assert_eq(body.y, 10)
  assert_eq(body.vx, 0.0)
  assert_eq(body.vy, 0.0)
  assert_eq(body.acc_x, 0.0)
  assert_eq(body.acc_y, 0.0)
  assert_true(body.on_ground)
}

///|
test "motion step tolerates out-of-range tile coordinates" {
  let config = MotionConfig::new(gravity=0.0)
  let map = TestMap::new(4, 4)
  let body = Body::new(-1.0e300, -1.0e300)
  body.vx = 10.0
  step(config, body, map, MotionInput::new(right_held=true))
  assert_true(body.fx.is_finite())
  assert_true(body.fy.is_finite())
  assert_true(body.vx.is_finite())
  assert_true(body.vy.is_finite())
  assert_eq(body.x, -2147483648)
  assert_eq(body.y, -2147483648)
}

///|
test "camera clamp normalizes non-finite arguments" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  assert_eq(camera_clamp_x(nan, 320.0, 960.0), 0.0)
  assert_eq(camera_clamp_x(infinity, 320.0, 960.0), 0.0)
  assert_eq(camera_clamp_x(400.0, infinity, 960.0), 400.0)
  assert_eq(camera_clamp_x(400.0, 320.0, infinity), 0.0)
  assert_eq(camera_clamp_x(400.0, nan, 960.0), 400.0)
}
