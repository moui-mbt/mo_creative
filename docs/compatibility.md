# Compatibility and deprecation policy

Mo Creative is pre-1.0. This document describes the 0.x policy; it does not
promise that every future idea will be implemented.

## Versioning

- Versions follow Semantic Versioning 2.0.0: `MAJOR.MINOR.PATCH`.
- While the major version is `0`, a minor release may contain a breaking
  change. `0.1.2` is the first public release and includes the generic-core
  refactor that had been developed on an internal pre-release line: the root
  package changed from a Moon Runner-specific game engine to a generic
  creative core.
- `0.1.3` is a mooncakes-only snapshot published on 2026-12-12. It added the
  Audio Reactive Visualizer as its eleventh showcase entry and the old `toy_*`
  Toy ABI. It has no `v0.1.3` tag or GitHub Release.
- `0.1.4` is the current release. It adds the generic p5 image/graphics
  migration, P5 Playground, the reusable `motion/` platformer kernel,
  Platformer Lab, the unified `runtime_*` browser host, and hardening fixes.
  It does not add an audio decoder or audio pipeline to the root package. The
  root package interface is unchanged from the earlier public lines, and `p5`
  only adds symbols; no existing public symbol is removed or renamed.
- `0.1.4` was published on 2026-12-18 with the annotated `v0.1.4` tag, a public
  GitHub Release, and a mooncakes version. Registry versions are immutable;
  check `moon view` for the current registry state.
- Patch releases should not intentionally break the public API, but 0.x
  releases are not a stability guarantee. Fixes that require a breaking
  change should use a new minor version.
- There is no long-term-support or fixed support-window promise before 1.0.
  Support decisions are made by the maintainers.

The canonical public surface is the generated `.mbti` interface for each
package, linked from [`docs/api.md`](api.md). README examples and prose are
guides; the generated interface and compiled tests are authoritative.

## What is covered

The root package `moui-mbt/mo_creative`, `moui-mbt/mo_creative/p5`,
`moui-mbt/mo_creative/sketch`, and `moui-mbt/mo_creative/motion` are the library
API covered by the module version. Examples and Toy composition packages are
maintained reference implementations: they are tested and kept buildable, but
their internal package structure may change as demos evolve. If an example
package is intentionally published as a reusable API, document that decision
here and in [`docs/api.md`](api.md).

The in-repository p5 layer is a deliberately smaller subset of p5. Its missing
features are not compatibility bugs. Current limitations include no built-in
video, image, or audio decoding, no MoonBit audio pipeline, and no asset loader.
Hosts may supply RGBA frames to `p5.Image` and normalized audio features to an
example-level Toy ABI; PNG/WebM export and Web Audio analysis are browser-host
features, not part of the MoonBit package API.

Current workspace work adds the fourteenth showcase example, Yiren Autochess,
and the additive browser-host capabilities used by its 1280×720 page. These are
not part of the published `0.1.4` snapshot:

- `BrowserCanvasSurface::new_sized(width, height)` is additive;
  `BrowserCanvasSurface::new()` still returns 960×540 and `begin_frame` now uses
  the instance size.
- `publish_state`, `announce`, `prefers_reduced_motion`, `play_sound`,
  `storage_int`, and `set_storage_int` are additive host helpers. Toys that do
  not call them keep the lifecycle-only state and their previous behavior.
- The runtime recognizes optional `data-logical-width`, `data-logical-height`,
  `data-max-dpr`, and `data-game-state-key` attributes. Missing attributes
  default to 960×540, DPR 2, and the historical lifecycle/game-state keys.
- The runtime's optional `data-fullscreen-toggle` binding only acts on pages
  that include the attribute; other entries keep their previous page chrome.
- The runtime's optional `[data-command-deck]` toolbar dispatches
  `button[data-command]` clicks to an exported `runtime_command` and filters
  buttons through `data-screens`; entries without the toolbar keep their
  previous behavior.
- The Yiren game state adds `shopLocked`; it is an example-level state key, not
  a change to the shared lifecycle or host API.
- The Yiren game state also adds the example-level `pendingContract` and
  nullable `contractId` fields and the `contract` screen value for the
  between-round 异人委托 events. These are additive state keys, not host API
  changes.
- The Yiren game state additionally publishes the additive example-level
  `scout` screen value while the planning-only enemy-scouting overlay is open;
  it adds no state keys and does not change host behavior.
- The Yiren example adds wonder augment ids 30–37 plus the example-level
  `is_wonder_augment`, `refresh_cost`, and `has_free_reroll` helpers. These are
  not changes to the shared host boundary, versioned library API, or showcase
  state keys.
- Artifact refinement uses example-level ids base + 100 and the
  `refined_item_id`/`is_refined_item`/`base_item_id` helpers. The published
  `itemIds` rail still contains base ids only; no host or state-key contract
  changes.
- Difficulty tiers are an example-level rule: the selected tier is stored in
  additive `localStorage` slot 4 and published through the additive
  `difficulty`/`difficultyId`/`maxHp` state keys. The enemy multiplier is
  applied inside the game's `create_combat`; the host ABI, shared runtime, and
  existing state keys are unchanged.
- Per-tier career records and achievements are additive example-level state:
  tier records use `localStorage` slots 5–16, the achievement mask uses slot 17,
  and the game state gains `tierBestRound`/`tierBestHp`/`tierRuns`/`tierWins`/
  `achievements`/`achievementCount`. Legacy slots 0–3 stay readable/writable
  and are inherited into the 修行 tier once. No host ABI or shared runtime
  behavior changes.
- The existing thirteen showcase URLs, ids, titles, lifecycle keys, and default
  behavior are unchanged. Yiren Autochess is a new `yiren-autochess` entry under
  `_site/games/`.

No root or `p5/` public symbol is removed or renamed by this work. The game
rules live in `examples/yiren_autochess/game`, and the paint layer lives in
`examples/yiren_autochess/paint`; neither is part of the versioned library API.

The `0.1.4` fixed-step and particle hardening changes only undefined or invalid
runtime behavior: non-finite configuration and deltas no longer poison the
accumulator or particle pool. Function names, signatures, finite-input pixel
behavior, the Toy ABI, and showcase URLs are unchanged. Hosts do not need to
migrate.

## Breaking changes

A change is breaking when it removes or renames a public symbol, changes a
public function signature or required behavior, changes a supported target, or
forces existing users to rewrite working code.

For a breaking change:

1. Record it under `Breaking changes` in [`CHANGELOG.md`](../CHANGELOG.md).
2. Add or update a migration guide with the old-to-new mapping.
3. Update examples, tests, and documentation so the new path is exercised.
4. Keep the old path only if it can be implemented honestly and without
   preserving a misleading API.

`0.1.2` does not provide compatibility aliases for the pre-release root
game-engine API. `Game`, `Player`, `LevelGenerator`, `ScoreState`,
`GameConfig`, `GamePhase`, `Obstacle`, `Crystal`, `Chunk`, `ObstacleKind`,
`InputCode`, and `InputAction` are absent from the root package. Moon Runner
symbols live in `examples/moon_runner/game`; see
[`docs/migration-0.1.2.md`](migration-0.1.2.md).

Adding compatibility aliases is an owner decision. If requested later, aliases
would need a separate design, tests, and migration documentation; they must not
be invented as part of an unrelated change.

## Deprecation process

When a replacement exists and keeping the old entry point is practical:

1. Document the replacement and the reason for deprecation.
2. Add a deprecation notice in the API documentation and changelog.
3. Keep the old entry point for at least one minor release where feasible and
   mark it clearly in the generated interface.
4. Remove it in a later minor release and link the migration notes.

The 0.x policy means a deprecation window is a courtesy, not an unconditional
guarantee. Security, correctness, and platform constraints may require a
faster removal; that must be called out in the changelog.

## Reporting a compatibility problem

Open an issue with the package or import path, the version or commit, a
minimal reproduction, and the target (`native`, `wasm-gc`, `wasm`, browser, or
CI tooling). Do not describe a version as released unless the relevant channel
exists: a tag and GitHub Release for GitHub, or a visible registry version on
mooncakes.
