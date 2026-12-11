# Changelog

All notable changes to Mo Creative are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project follows the 0.x compatibility policy in
[`docs/compatibility.md`](docs/compatibility.md).

## [Unreleased]

`0.2.0` is merged on `main` but has not been tagged or released. No post-0.2.0
changes are recorded yet.

## [0.2.0] - Unreleased

### Added

**P0.1**

- Two non-game creative sketches, Generative Orbit and Particle Type, with
  independent Toy hosts, packaging scripts, and native/wasm-gc tests.
- 40 unit tests for the in-repository p5-style drawing layer.
- Playwright Chromium smoke coverage for the showcase index and all six
  showcase entries.
- Cross-platform CI for Ubuntu, macOS, and Windows, including native/wasm-gc
  tests, Toy packaging, showcase construction, and browser smoke.
- README screenshots and a six-entry showcase for the two creative sketches
  and four playable examples.

**P0.2**

- A generic creative core at the module root: geometry, math helpers, camera,
  fixed-step timing, deterministic RNG, particles, and portable input events.
- Layered Moon Runner packages under `examples/moon_runner/`: game rules in
  `game/`, p5 paint in `sketch/`, and the wasm Toy composition root in
  `toy_wasm/`.
- `docs/migration-0.2.md` with the old-to-new symbol map and migration
  examples.

### Changed

- The root package no longer contains Moon Runner game rules. It is now a
  game-independent creative core.
- `sketch/` now exposes only the host-facing fixed-step `FrameClock`; Moon
  Runner's `Runner` and `paint` moved to the Moon Runner example packages.
- `ParticleKind::Crystal` is now the reusable `ParticleKind::Glow`.
- Root input mapping now uses `InputEvent`, `key_event`, `pointer_event`, and
  `normalize_key`; semantic runner actions live in the Moon Runner example.
- The module and npm tooling versions were raised to `0.2.0`.

### Removed

- `Game`, `Player`, `LevelGenerator`, `ScoreState`, `GameConfig`, `GamePhase`,
  `Obstacle`, `Crystal`, `Chunk`, and `ObstacleKind` from the root public API.
- `InputCode` and `InputAction` from the root public API.

### Breaking changes

- `0.2.0` is a breaking release for users of the 0.1 root game-engine API.
  Existing Moon Runner code must move to
  `examples/moon_runner/game` and `examples/moon_runner/sketch`, as documented
  in [`docs/migration-0.2.md`](docs/migration-0.2.md).
- `0.2.0` does not provide compatibility aliases for the old root symbols.
  The old names fail at compile time instead of silently changing behavior.
- See [`docs/compatibility.md`](docs/compatibility.md) for the 0.x versioning
  and deprecation policy.
