# Contributing to Mo Creative

Thanks for helping improve Mo Creative. This project is a MoonBit creative
coding kit with a p5-style drawing layer, eight non-game examples (including
host audio, frame, image, and text demos), five playable examples, and Bilibili
Toy packaging. Contributions that keep those layers clear and testable are
welcome.

By participating, you agree to follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- Mo Creative is pre-1.0. Minor releases may contain breaking changes under the
  policy in [`docs/compatibility.md`](docs/compatibility.md).
- Tagging, GitHub releases, mooncakes publication, and Bilibili uploads are
  owner-only release actions. Do not perform them from a contribution branch.
- For a bug or feature proposal, use the GitHub issue templates. For a
  security-sensitive report, ask a maintainer for a private channel instead of
  posting exploit details publicly.

## Requirements

- MoonBit CLI with `moonc` at least `1.0.0-rc3`; the repository pins
  `1.0.0-rc3+59b6157b9` in `.moonbit-toolchain`. Check it with
  `moon version --all`.
- Node.js 22.12 or newer. CI uses Node 22.
- Python 3 for serving a built static site locally. It is not needed to build
  or test the MoonBit packages.
- Git and a GitHub account for pull requests.

## Setup

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
git switch -c your-name/short-topic
npm ci
moon version --all
moon check
```

`npm ci` installs only the repository tooling: `fflate` for Toy zip creation and
Playwright for browser smoke. It does not affect MoonBit consumers.

## Repository layout

| Path | Purpose |
|---|---|
| root `*.mbt` | Generic creative core: math, geometry, camera, fixed step, RNG, particles, input |
| `p5/` | In-repository p5-style color, math, path, transform, surface, text, `Sketch`, and `Recorder` |
| `sketch/` | Host-facing fixed-step `FrameClock` only |
| `examples/creative_canvas/` | Shared browser export helpers and `loadImageRgba` |
| `examples/generative_orbit/` | Generative Orbit sketch core, Toy host, and packager |
| `examples/particle_type/` | Particle Type sketch core, Toy host, and packager |
| `examples/frame_player/` | Procedural host-frame player, export UI, and packager |
| `examples/video_player/` | Browser `<video>` decode demo, WebM asset, and packager |
| `examples/image_playground/` | Browser PNG decode + MoonBit filter demo, PNG asset, and packager |
| `examples/typography_playground/` | Browser text metrics + MoonBit layout demo and packager |
| `examples/audio_reactive/` | Web Audio feature ABI demo, sketch core, Toy host, and packager |
| `motion/` | Generic fixed-tick platformer motion kernel; no level, pickup, goal, or renderer |
| `examples/browser_canvas/` | Shared Canvas2D surface and browser runtime for every Toy |
| `examples/moon_runner/` | Moon Runner `game/`, `sketch/`, `toy_wasm/`, and Toy source |
| `examples/star_merge/`, `examples/meteor_break/`, `examples/moon_snake/` | Independent game rules and Toys |
| `examples/platformer_lab/` | `motion/` consumer with level, coins, goal, respawn, and p5 drawing |
| `showcase/` | GitHub Pages landing page and showcase entries |
| `scripts/` | Toy packaging, showcase build, browser smoke, screenshots |
| `docs/` | API, install, compatibility, migration, release, roadmap, and submission notes |

The dependency direction is intentional: the root core imports only MoonBit
core; `p5/` does not import the root; `sketch/` may import the root; `motion/`
imports the root; examples may import the root, `p5/`, `sketch/`, and
`motion/`. The root must never import `examples/`, `p5/`, `sketch/`, or
`motion/`.

## Local checks

Run the smallest relevant test while developing, then the full gate before
opening a pull request.

### Format, check, and docs

```sh
moon fmt --check
moon check
moon doc
```

Run `moon fmt` (without `--check`) to apply formatting. `moon doc` is a
read-only documentation generation check; it writes only to the ignored
`_build/` directory and does not publish a site.

### MoonBit tests

```sh
moon test --target native
moon test --target wasm-gc

for pkg in \
  sketch p5 \
  examples/moon_runner/game \
  examples/moon_runner/sketch \
  examples/star_merge/game \
  examples/meteor_break/game \
  examples/moon_snake/game \
  examples/generative_orbit/sketch \
  examples/particle_type/sketch \
  examples/frame_player/sketch \
  examples/video_player/sketch \
  examples/image_playground/sketch \
  examples/typography_playground/sketch \
  examples/audio_reactive/sketch \
  examples/platformer_lab/game \
  examples/platformer_lab/sketch \
  examples/p5_playground/sketch
do
  moon test "$pkg" --target native
  moon test "$pkg" --target wasm-gc
done
```

When a public API changes, run `moon info` and commit the resulting
`pkg.generated.mbti` changes. Those files are generated; do not edit them by
hand.

### Packaging and browser checks

```sh
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npx playwright install chromium
npm run smoke
```

`npm run smoke:screenshots` also refreshes the committed `docs/images/*.png`
files. Use it when a visual change should update the
README gallery; otherwise run `npm run smoke` without screenshots. The
screenshot pass loads and decodes every deferred poster and waits for the live
hero demo before capturing the full-page showcase, so unloaded placeholders do
not end up in `docs/images/showcase.png`.

For video changes, `npm run serve` serves the built `_site/` with HTTP byte
ranges, which are needed for reliable WebM seeking. CI packages the committed
asset; it does not download media or require FFmpeg.

For image-asset changes, regenerate the committed sample explicitly:

```sh
npx playwright install chromium
node scripts/generate-image-asset.mjs
```

CI does not run this generator and never downloads external images. Record the
asset's license and SHA-256 in the example's `assets/README.md`.

Generated `.zip`, `_site/`, and `_build/` content must not be committed.

## Adding a creative sketch

Start from `examples/generative_orbit/` or `examples/particle_type/`.

1. Add the sketch core under `examples/<name>/sketch/` with a `moon.pkg` that
   supports `native`, `wasm-gc`, and `wasm`.
2. Keep game rules out of the sketch. A sketch should use `p5` and the generic
   root capabilities, not Moon Runner or another example's game package.
3. Add native and wasm-gc tests for deterministic setup, update, draw, or
   `Recorder` output, as appropriate.
4. Add a Toy host in `examples/<name>/toy_wasm/` as a `foreign_library` and
   stage the host files in `toy_source/`. Follow the relative-path and
   no-external-runtime rules in `scripts/package-toy-lib.mjs`.
5. Add `examples/<name>/package-toy.mjs`, then register the example in
   `scripts/package-all-toys.mjs`, `scripts/build-showcase.mjs`, and
   `scripts/browser-smoke.mjs`.
6. Add a short `examples/<name>/README.md` and update the root README and
   `docs/api.md` if the sketch has a user-facing entry.
7. Generate its screenshot with `npm run smoke:screenshots`; do not hand-place
   a marketing image.

## Adding a playable example

Start from one of the five game directories.

1. Put deterministic rules, state transitions, scoring, and semantic input
   mapping in `examples/<name>/game/`.
2. Put p5 drawing code in a separate package such as
   `examples/<name>/sketch/`, or keep rendering in the Toy host if simpler.
   Rules must not depend on a concrete renderer.
3. Reuse the generic root core and shared Canvas2D host. Do not add game rules,
   levels, or Moon Runner concepts to the root package.
4. Add native and wasm-gc tests for restart, scoring, collision, input mapping,
   and any deterministic seed behavior.
5. Add the wasm-gc Toy composition root, Toy source files, packager, showcase
   registration, and browser smoke entry as described above.

## Toy package rules

Every Toy must remain a self-contained runtime package:

- `index.html` is at the zip root;
- every asset path is relative and exists;
- no iframe, source map, `.git`, `node_modules`, external runtime URL, or
  non-whitelisted file extension;
- the runtime payload is exactly `index.html`, `style.css`, `toy.js`,
  `runtime.js`, `favicon.svg`, and `app.wasm` unless the packager declares
  additional source files;
- `index.html` stays under 1 MiB and the unpacked or zipped package stays under
  50 MiB;
- the package report and SHA-256 are generated by the packager, not typed by
  hand.

Run `node scripts/package-all-toys.mjs` after any Toy change. A local package
is not evidence of a Bilibili upload or review.

## Documentation requirements

- User-visible changes need an entry in [`CHANGELOG.md`](CHANGELOG.md) under
  `Unreleased` or the appropriate unreleased version section.
- A breaking change needs a migration note, a compatibility-policy update if
  the policy changes, and updated examples.
- Update [`docs/api.md`](docs/api.md) when a public package or entry point
  changes.
- Update [`docs/install.md`](docs/install.md) only when the installation story
  actually changes. Do not describe mooncakes as available before the owner
  has published the version.
- Check every relative link you add. Do not add a badge or release link for a
  tag or release that does not exist.

## Pull requests

- Target `main` and keep the pull request focused on one problem.
- Rebase or merge `main` when needed; resolve conflicts instead of dropping
  unrelated fixes.
- Fill in the pull request template, including the exact test commands and
  platforms you ran.
- Include a screenshot or short recording for visible showcase or Toy changes.
- State whether the change is breaking and link the migration documentation.
- Do not edit unrelated code, generated build output, or committed screenshots
  that your change does not affect.
- Do not create tags, publish GitHub releases, run the release workflow, or
  publish to mooncakes from a contribution branch.

Maintainers may ask for a smaller change, additional tests, or a migration note
before merging.

## Questions

Open an issue with the appropriate template. For API usage, include the
package, import path, MoonBit version, and a minimal reproducible example.
