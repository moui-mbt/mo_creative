///|
/// Tuning for one fixed-tick platformer motion kernel.
///
/// Distances are in pixels and velocities are in pixels per tick. The defaults
/// mirror the 120 Hz MoEngine platformer demo.
#derive(Eq, Debug)
pub(all) struct MotionConfig {
  body_width : Int32
  body_height : Int32
  tile_size : Int32
  gravity : Double
  jump_velocity : Double
  max_fall_speed : Double
  run_acceleration : Double
  run_speed : Double
  ground_friction : Double
  air_friction : Double
  friction_threshold : Double
  coyote_ticks : Int32
  jump_buffer_ticks : Int32
  variable_jump_gravity_multiplier : Double
}

///|
pub fn MotionConfig::new(
  body_width~ : Int32 = 20,
  body_height~ : Int32 = 28,
  tile_size~ : Int32 = 32,
  gravity~ : Double = 0.42,
  jump_velocity~ : Double = -9.5,
  max_fall_speed~ : Double = 11.0,
  run_acceleration~ : Double = 0.4,
  run_speed~ : Double = 3.4,
  ground_friction~ : Double = 0.72,
  air_friction~ : Double = 0.94,
  friction_threshold~ : Double = 0.05,
  coyote_ticks~ : Int32 = 7,
  jump_buffer_ticks~ : Int32 = 7,
  variable_jump_gravity_multiplier~ : Double = 1.4,
) -> MotionConfig {
  {
    body_width: body_width.max(1),
    body_height: body_height.max(1),
    tile_size: tile_size.max(1),
    gravity: gravity.max(0.0),
    jump_velocity,
    max_fall_speed: max_fall_speed.max(0.0),
    run_acceleration: run_acceleration.max(0.0),
    run_speed: run_speed.max(0.0),
    ground_friction: ground_friction.max(0.0).min(1.0),
    air_friction: air_friction.max(0.0).min(1.0),
    friction_threshold: friction_threshold.max(0.0),
    coyote_ticks: coyote_ticks.max(0),
    jump_buffer_ticks: jump_buffer_ticks.max(0),
    variable_jump_gravity_multiplier: variable_jump_gravity_multiplier.max(0.0),
  }
}

///|
/// Portable input snapshot for one tick.
///
/// `jump_pressed` is an edge owned by the caller; `jump_held` is the current
/// key state used for variable jump height.
#derive(Eq, Debug)
pub(all) struct MotionInput {
  left_held : Bool
  right_held : Bool
  jump_pressed : Bool
  jump_held : Bool
}

///|
pub fn MotionInput::new(
  left_held~ : Bool = false,
  right_held~ : Bool = false,
  jump_pressed~ : Bool = false,
  jump_held~ : Bool = false,
) -> MotionInput {
  { left_held, right_held, jump_pressed, jump_held, }
}

///|
pub fn MotionInput::none() -> MotionInput {
  MotionInput::new()
}

///|
/// Character state in feet-center coordinates.
///
/// `fx` and `fy` are the exact foot position: horizontal center and bottom
/// edge. `x` and `y` are their floored tile-space counterparts. Sub-pixel
/// remainders live in `acc_x` and `acc_y`.
#derive(Eq, Debug)
pub(all) struct Body {
  mut fx : Double
  mut fy : Double
  mut x : Int32
  mut y : Int32
  mut vx : Double
  mut vy : Double
  mut on_ground : Bool
  mut coyote : Int32
  mut buffer : Int32
  mut facing : Int32
  mut acc_x : Double
  mut acc_y : Double
}

///|
pub fn Body::new(x : Double, y : Double) -> Body {
  {
    fx: x,
    fy: y,
    x: x.floor().to_int(),
    y: y.floor().to_int(),
    vx: 0.0,
    vy: 0.0,
    on_ground: false,
    coyote: 0,
    buffer: 0,
    facing: 1,
    acc_x: 0.0,
    acc_y: 0.0,
  }
}

///|
/// Namespace for the pure motion kernel.
pub enum Motion {
  Kernel
}

///|
pub fn Motion::new() -> Motion {
  Motion::Kernel
}

///|
/// Advances one fixed tick.
///
/// The body moves horizontally, then vertically, one whole pixel at a time.
/// `solid_at` defines tile occupancy only; the caller owns level bounds,
/// hazards, pickups, goals, and respawning.
pub fn Motion::step(
  config : MotionConfig,
  body : Body,
  input : MotionInput,
  solid_at : (Int32, Int32) -> Bool,
) -> Unit {
  let direction : Double = if input.left_held && !input.right_held {
    -1.0
  } else if input.right_held && !input.left_held {
    1.0
  } else {
    0.0
  }
  if direction != 0.0 {
    body.facing = direction.to_int()
    body.vx = body.vx + direction * config.run_acceleration
    body.vx = body.vx.max(-config.run_speed).min(config.run_speed)
  } else {
    let friction = if body.on_ground {
      config.ground_friction
    } else {
      config.air_friction
    }
    body.vx = body.vx * friction
    if body.vx.abs() < config.friction_threshold {
      body.vx = 0.0
    }
  }
  if body.on_ground {
    body.coyote = config.coyote_ticks
  } else if body.coyote > 0 {
    body.coyote = body.coyote - 1
  }
  if input.jump_pressed {
    body.buffer = config.jump_buffer_ticks
  } else if body.buffer > 0 {
    body.buffer = body.buffer - 1
  }
  if body.buffer > 0 && body.coyote > 0 {
    body.vy = config.jump_velocity
    body.buffer = 0
    body.coyote = 0
    body.on_ground = false
  }
  if body.vy < 0.0 && !input.jump_held {
    body.vy = body.vy + config.gravity * config.variable_jump_gravity_multiplier
  }
  body.vy = body.vy + config.gravity
  if body.vy > config.max_fall_speed {
    body.vy = config.max_fall_speed
  }
  move_x(config, body, body.vx, solid_at)
  move_y(config, body, body.vy, solid_at)
  body.on_ground = body_hits_solid(config, body.fx, body.fy + 1.0, solid_at)
  if body.on_ground && body.vy > 0.0 {
    body.vy = 0.0
    body.acc_y = 0.0
  }
}

///|
fn body_hits_solid(
  config : MotionConfig,
  fx : Double,
  fy : Double,
  solid_at : (Int32, Int32) -> Bool,
) -> Bool {
  let width = config.body_width.to_double()
  let height = config.body_height.to_double()
  let body = @core.Aabb::new(fx - width / 2.0, fy - height, width, height)
  let size = config.tile_size.to_double()
  let first_x = (body.x / size).floor().to_int()
  let last_x = (body.right() / size).ceil().to_int() - 1
  let first_y = (body.y / size).floor().to_int()
  let last_y = (body.bottom() / size).ceil().to_int() - 1
  if last_x < first_x || last_y < first_y {
    return false
  }
  let mut ty = first_y
  while ty <= last_y {
    let mut tx = first_x
    while tx <= last_x {
      if solid_at(tx, ty) {
        let tile = @core.Aabb::new(
          tx.to_double() * size,
          ty.to_double() * size,
          size,
          size,
        )
        if body.overlaps(tile) {
          return true
        }
      }
      tx = tx + 1
    }
    ty = ty + 1
  }
  false
}

///|
fn move_x(
  config : MotionConfig,
  body : Body,
  dx : Double,
  solid_at : (Int32, Int32) -> Bool,
) -> Unit {
  if dx != 0.0 {
    let accumulated = body.acc_x + dx
    let whole = accumulated.to_int()
    let step = if dx > 0.0 { 1 } else { -1 }
    let mut remaining = if whole < 0 { -whole } else { whole }
    let mut blocked = false
    while remaining > 0 {
      let next_x = body.fx + step.to_double()
      if body_hits_solid(config, next_x, body.fy, solid_at) {
        body.vx = 0.0
        blocked = true
        break
      }
      body.fx = next_x
      remaining = remaining - 1
    }
    if blocked {
      body.acc_x = 0.0
    } else {
      body.acc_x = accumulated - whole.to_double()
    }
  }
  body.x = body.fx.floor().to_int()
}

///|
fn move_y(
  config : MotionConfig,
  body : Body,
  dy : Double,
  solid_at : (Int32, Int32) -> Bool,
) -> Unit {
  if dy != 0.0 {
    let accumulated = body.acc_y + dy
    let whole = accumulated.to_int()
    let step = if dy > 0.0 { 1 } else { -1 }
    let mut remaining = if whole < 0 { -whole } else { whole }
    let mut blocked = false
    while remaining > 0 {
      let next_y = body.fy + step.to_double()
      if body_hits_solid(config, body.fx, next_y, solid_at) {
        body.vy = 0.0
        if dy > 0.0 {
          body.on_ground = true
        }
        blocked = true
        break
      }
      body.fy = next_y
      remaining = remaining - 1
    }
    if blocked {
      body.acc_y = 0.0
    } else {
      body.acc_y = accumulated - whole.to_double()
    }
  }
  body.y = body.fy.floor().to_int()
}

///|
/// Clamps a camera's left edge so a view stays inside a level.
pub fn camera_clamp_x(
  target_x : Double,
  view_width : Double,
  level_width : Double,
) -> Double {
  let limit = (level_width - view_width).max(0.0)
  target_x.max(0.0).min(limit)
}
