# Moon Runner

Moon Runner is the playable Bilibili S2 Toy demo for Mo Creative. It is a
one-thumb endless runner on the moon: auto-run, jump, air-dash, collect
crystals, build a combo, and restart after a crash.

This directory is a package inside the repository's root `moui-mbt/mo_creative`
module:

| Path | Role |
|---|---|
| `game/` | Moon Runner rules, levels, scoring, semantic input, fixed-step `Runner` |
| `sketch/` | Moon Runner p5 paint layer |
| `toy_wasm/` | wasm-gc composition root and minimal Canvas2D `Surface` |
| `toy_source/` | `index.html`, CSS, Toy controller, favicon |
| `package-toy.mjs` | build + stage + zip + package validation |

The repository root `moui-mbt/mo_creative` is now a generic creative core:
math, geometry, fixed step, seeded RNG, particles, camera, and portable input
events. Moon Runner's `Game`, `Player`, `LevelGenerator`, `ScoreState`,
`GameConfig`, `GamePhase`, `Obstacle`, `Crystal`, and `RunnerAction` live in
`game/`, while `sketch/` owns only the p5 paint layer and Toy composition imports
both packages plus the in-repo `mo_creative/p5`. There is no backend, WebGPU,
server, network API, or external runtime dependency.

## Controls

| Input | Action |
|---|---|
| tap/click, `Space`, `ArrowUp`, `W` | jump; first press starts the run |
| second tap while airborne | air dash |
| hold primary for 0.16 s | hold dash |
| `D`, `Shift`, `ArrowDown` | dash |
| `P`, `Escape` | pause/resume |
| `R` | restart after a crash |

The logical canvas is `960 x 540` (16:9). The page scales to phone and desktop
viewports and caps device pixel ratio at 2.

## Build and serve

Build the wasm and stage the exact upload files:

```sh
node examples/moon_runner/package-toy.mjs
cd artifacts/moon-runner-toy
python3 -m http.server 8080
```

Open `http://127.0.0.1:8080/`. The package script also writes
`artifacts/moon-runner-toy.zip` and
`artifacts/moon-runner-toy-package.json`; generated artifacts stay out of git.

For a direct source build without the packager:

```sh
moon build examples/moon_runner/toy_wasm --target wasm-gc --release
mkdir -p /tmp/moon-runner
cp examples/moon_runner/toy_source/{index.html,style.css,toy.js,favicon.svg} /tmp/moon-runner/
cp "$(find _build/wasm-gc/release/build -name toy_wasm.wasm -print -quit)" /tmp/moon-runner/app.wasm
python3 -m http.server 8080 --directory /tmp/moon-runner
```

The page must be served over HTTP; opening `index.html` through `file://`
usually blocks the wasm fetch.

## Package validation

`node examples/moon_runner/package-toy.mjs` checks:

- `index.html` at the zip root;
- relative asset paths and existing referenced files;
- no absolute paths, external URLs, iframes, source maps, `.git`, or
  `node_modules`;
- whitelisted extensions only;
- `index.html` at most 1 MiB;
- unpacked and zipped package at most 50 MiB;
- exact five-file runtime payload: `index.html`, `style.css`, `toy.js`,
  `favicon.svg`, `app.wasm`.

The exact sizes and SHA-256 for the current build are written to
`artifacts/moon-runner-toy-package.json`.

## Browser smoke

The committed `scripts/browser-smoke.mjs` loads the built Showcase in headless
Chromium and checks every game and creative sketch:

- `window.__moonRunnerState === "running"`;
- Canvas2D backing store is 16:9 and reasonably sized;
- sampled pixels are non-blank;
- no uncaught page errors or failed requests.

CI runs `npm ci`, installs Chromium, and executes `npm run smoke` against the
downloaded `_site` artifact. `npm run smoke:screenshots` also regenerates the
repository screenshots. This verifies the browser build only; it does **not**
verify a Bilibili Toy upload. Upload and preview in the B站 activity console
remain owner steps; see `../../docs/bilibili-s2-submission.md`.

## Tests

```sh
moon check examples/moon_runner/toy_wasm --target wasm-gc
moon test examples/moon_runner/game --target native
moon test examples/moon_runner/game --target wasm-gc
moon test examples/moon_runner/sketch --target native
moon test examples/moon_runner/sketch --target wasm-gc
```

`game/` covers seeded level generation, scoring/combo behavior, game phases,
input mapping, restart/pause, and the fixed-step `Runner`. `sketch/` covers the
headless paint smoke and deterministic replay. `toy_wasm` is a
`foreign_library` composition package, so it has no separate wasm test harness.

## Submission

Use `package-toy.mjs` output for the zip, then follow
`docs/bilibili-s2-submission.md` for the title, hashtags, 1-minute storyboard,
upload steps, and exclusivity checklist. Do not claim the Toy was accepted
until the owner has uploaded it and tested the preview.
