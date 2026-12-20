# MoEngine platformer motion provenance

The `moui-mbt/mo_creative/motion` package ports the deterministic character
motion semantics from the owner's MoEngine repository:

- Source: <https://github.com/wzzc-dev/MoEngine>
- Files studied: `examples/platformer_demo/app/game.mbt` and
  `examples/platformer_demo/app/game_wbtest.mbt`
- Commit: `fc1e0b294` (`fc1e0b294d30fa3accb700aa1e45d26b5f99ec30`)
- Migration authorization: the repository owner authorized migration of these
  motion semantics into Mo Creative.

The source repository does not include a LICENSE file. This port therefore does
not copy its prose, comments, level data, assets, Python generators, `mo_engine`,
`.pak` files, or `vendor/MoUI`. The implementation in `motion/` was rewritten in
Mo Creative's own API and style and is limited to generic platformer motion.

## Ported behavior

- Fixed-tick gravity with terminal fall speed.
- Axis-by-axis pixel-stepped AABB movement against caller-provided solid tiles.
- Fractional velocity accumulators (`acc_x`, `acc_y`) so sub-pixel motion is
  retained across ticks.
- Coyote time after leaving a ledge.
- A decaying jump buffer that can fire on landing but not in mid-air.
- Variable jump height through extra gravity when jump is released while
  rising.
- Feet-center body coordinates and the source's 20x28 hitbox, 32-pixel tile
  size, 120 Hz motion tuning, 7-tick coyote window, and 7-tick jump buffer as
  constructor defaults.

The port adds fail-closed numeric guards around the ported behavior. Non-finite
tuning values fall back to the constructor defaults, non-finite body state
resets to `0.0`, a single-axis sweep above 1,024 pixels in one tick is rejected
without moving the body, a hitbox spanning more than 4,096 tiles is treated as
blocked, tile ranges outside `Int32` coordinates report no collision, and
`camera_clamp_x` normalizes non-finite arguments to `0.0`. Default tuning and
ordinary finite motion keep the ported behavior unchanged.

The public API uses a generic `solid_at(tile_x, tile_y) -> Bool` predicate. It
does not include MoEngine's game-specific coins, spikes, goals, rendering,
input adapters, audio requests, respawning, levels, assets, or packaging.

## Verification

The new package is tested independently under native and wasm-gc targets with a
synthetic tile map. The tests cover settling, jump arcs, coyote jumps, jump
buffering, fast-wall collision, sub-pixel accumulation, negative-coordinate
flooring, deterministic replay, camera clamping, non-finite config and body
state, oversized sweeps and hitboxes, and out-of-range tile bounds.

## Demo wiring

`examples/platformer_lab/` is the first consumer. It owns the authored level,
coins, goal, falling respawn, fixed 120 Hz clock, and p5 presentation; the
`motion/` package receives only a `solid_at` predicate and a per-tick input
snapshot. The example has game and sketch tests on native and wasm-gc, and its
standalone Toy is packaged through the shared relative-path Toy pipeline.
