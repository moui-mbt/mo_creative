# Deterministic platformer motion

`moui-mbt/mo_creative/motion` is a pure fixed-tick motion kernel for a
platformer-style character. It owns gravity, terminal fall speed, swept
axis-by-axis tile collision, sub-pixel accumulators, coyote time, jump
buffering, and variable jump height. It has no renderer, random source, wall
clock, input backend, level format, hazard, pickup, goal, or respawn logic.

The caller provides a solid-tile predicate and decides what happens outside the
level:

```moonbit nocheck
import {
  "moui-mbt/mo_creative/motion" @motion,
}

let config = @motion.MotionConfig::new()
let body = @motion.Body::new(96.0, 320.0)
let input = @motion.MotionInput::new(
  right_held=true,
  jump_pressed=space_pressed_this_tick,
  jump_held=space_down,
)
@motion.Motion::step(config, body, input, fn(tile_x, tile_y) {
  solid_tile(tile_x, tile_y)
})
```

## Contract

- One call to `Motion::step` advances exactly one fixed tick. Callers choose a
  fixed rate; the defaults mirror a 120 Hz platformer.
- `Body.fx`/`Body.fy` are exact feet-center coordinates. `Body.x`/`Body.y` are
  their floored versions. The body hitbox is
  `(fx - body_width / 2, fy - body_height)` with the configured width and
  height.
- Horizontal motion runs before vertical motion. Each axis advances one whole
  pixel at a time, so a fast body cannot tunnel through a one-tile wall.
- `acc_x` and `acc_y` retain fractional movement between ticks. Fractional
  speed is not rounded away at frame boundaries.
- `MotionInput.jump_pressed` is the caller-owned press edge for this tick.
  `jump_held` controls variable jump height.
- `solid_at(tile_x, tile_y)` reports only whether a tile is solid. It is called
  with floored tile coordinates, including negative coordinates. Out-of-bounds
  policy belongs to the caller.
- The simulation is deterministic: the same config, body, input sequence, and
  solid predicate produce the same body state.
- Non-finite config fields fall back to the documented constructor defaults and
  non-finite body coordinates, velocities, or accumulators reset to `0.0`
  before simulation. A sweep above 1,024 pixels on one axis in a single tick is
  rejected fail-closed (velocity and accumulator reset, position unchanged), a
  hitbox spanning more than 4,096 tiles is treated as blocked, and tile ranges
  outside `Int32` coordinates report no collision.

`MotionConfig::new` provides named optional tuning parameters:
`body_width`, `body_height`, `tile_size`, `gravity`, `jump_velocity`,
`max_fall_speed`, `run_acceleration`, `run_speed`, `ground_friction`,
`air_friction`, `friction_threshold`, `coyote_ticks`, `jump_buffer_ticks`, and
`variable_jump_gravity_multiplier`.

`camera_clamp_x(target_x, view_width, level_width)` is an optional pure helper
that clamps a camera's left edge to the level. It normalizes non-finite
arguments to `0.0` and is independent of body state.

The motion defaults and semantics were reimplemented from the owner-authorized
MoEngine platformer demo; see
[`../docs/moengine-motion.md`](../docs/moengine-motion.md) for provenance.
