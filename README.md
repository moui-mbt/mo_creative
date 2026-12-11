# MoonBit Game Kit

A small, renderer-neutral 2D game kit written in MoonBit, plus **Moon Runner**:
a one-thumb endless runner on the moon that runs in a browser as a Bilibili Toy.

The repository is an independent MoonBit project. The root package is the game
kit engine, `sketch/` is its p5 presentation adapter, and
`examples/moon_runner/` is the playable composition demo.

## Showcase

Live showcase: **https://moui-mbt.github.io/moui_game/**

The showcase embeds Moon Runner as a responsive 16:9 playable frame, links to
the source and Bilibili submission notes, and reserves a three-card roadmap for
Star Merge, Meteor Break, and Moon Snake in Stage 2.

Build the deployable static site locally:

```sh
node scripts/build-showcase.mjs
python3 -m http.server 8080 --directory _site
```

Open `http://127.0.0.1:8080/`. `_site/` is generated and gitignored. The Pages
workflow rebuilds and deploys it from `main`.

Each example remains independently packageable as a Bilibili Toy. The showcase
page itself is a web demo, not a Toy submission, and the current repository does
not claim a Bilibili upload has been verified.

## Engine boundary

The engine owns simulation, not platform hosting:

- fixed-step and delta game loop helpers, plus `Attract`/`Playing`/`Paused`/
  `GameOver` transitions;
- scene entities, transforms, camera and parallax math;
- AABB and circle collision;
- host-neutral pointer/touch/keyboard input mapping;
- seeded level generation, score/combo, and particles;
- a headless p5 `Recorder` path for tests.

The engine root imports only MoonBit core math. Only `sketch/` and the Toy
composition root import `wzzc-dev/moui_p5@0.10.7`, the sole external
MoUI-family dependency. There is no ECS, editor, audio pipeline, backend,
WebGPU requirement, network API, or platform package in this repository.

## Moon Runner controls

| Input | Action |
|---|---|
| tap/click, `Space`, `ArrowUp`, `W` | jump; first press starts the run |
| second tap while airborne | air dash |
| hold primary for 0.16 s | hold dash |
| `D`, `Shift`, `ArrowDown` | dash |
| `P`, `Escape` | pause/resume |
| `R` | restart after a crash |

The logical canvas is `960 x 540` (16:9) and scales from phone to desktop sizes.
Runs use the default seed `0xB11B`; pass another seed to `GameConfig` for a
different repeatable run. Attract mode uses a procedural autopilot so a demo
can be recorded without input.

## Quickstart

```moonbit nocheck
import {
  "moui-mbt/moui_game" @game,
}

let game = @game.Game::new(config=@game.GameConfig::new(seed=0xB11B))
game.handle(@game.Press)
for _ in 0..<240 {
  game.update(1.0 / 60.0)
}
println(game.score().score())
```

See `README.mbt.md` for the API reference: fixed step, collision, input,
seeded levels, score/combo, particles, camera, and the p5 paint layer.

## Test and build

```sh
moon check
moon test --target native
moon test --target wasm-gc
moon check sketch --target native
moon test sketch --target native
moon check examples/moon_runner/toy_wasm --target wasm-gc
```

The Toy composition package is a `foreign_library`, so game logic is tested in
the root and `sketch/` packages; there is no separate wasm test harness.

## Package the Toy

```sh
node examples/moon_runner/package-toy.mjs
cd artifacts/moon-runner-toy
python3 -m http.server 8080
```

Open `http://127.0.0.1:8080/`. The packager builds the wasm-gc Toy, stages
`index.html`, `style.css`, `toy.js`, `favicon.svg`, and `app.wasm`, validates
relative paths and size limits, then writes `artifacts/moon-runner-toy.zip` and
`artifacts/moon-runner-toy-package.json`.

The generated package is a local build artifact. Uploading it to Bilibili and
recording the submission video remain owner steps; see
[`docs/bilibili-s2-submission.md`](docs/bilibili-s2-submission.md) for the
product note, video storyboard, upload checklist, and exclusivity rules.

## License

Apache-2.0. See `LICENSE`.
