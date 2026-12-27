# MoonBit Hackathon 2026 acceptance map

This page maps Mo Creative's public repository snapshot to the nine operational
checks in the December 2026 monthly acceptance guide received on 2026-12-27.
The public [MoonBit Hackathon 2026](https://moonbitlang.github.io/Hackathon2026/)
page groups its public summary into six themes: MoonBit as the primary language,
a public repository, a runnable project, effective work, open-source
compliance, and explainable AI use. The nine checks below are the operational
repository checks used for this preparation snapshot; they are not an official
acceptance result. The event rules, monthly acceptance guide, and Feishu charter
remain authoritative.

Audit date: 2026-12-27. Repository snapshot deadline: 2026-12-31 23:59.

## Nine-check map

| # | December 2026 operational check | Snapshot evidence |
|---|---|---|
| 1 | MoonBit is the primary implementation language and `moonc` is at least `1.0.0-rc3` | Root core, `p5/`, `sketch/`, `motion/`, examples, and tests are MoonBit; `moon version --all` reports `moonc v1.0.0-rc3+59b6157b9`; `.moonbit-toolchain` pins `1.0.0-rc3+59b6157b9` and CI reads it. |
| 2 | The GitHub repository is public and its commit history is clear | `gh` verifies public visibility, `main` at `22d4e1a`, merged pull-request history through #118, and `CHANGELOG.md` on main. |
| 3 | Source structure is clear and supports the declared core features | Root creative core, `p5/`, `sketch/`, `motion/`, examples, shared browser host, showcase, and API/compatibility docs have explicit boundaries. |
| 4 | README explains the goal, installation, usage, examples, and reproducibility | `README.md`, `README.mbt.md`, `docs/install.md`, `docs/api.md`, quickstart commands, gallery, and reproducible checks cover those paths. |
| 5 | CI covers check, build, and test flows | CI explicitly runs formatting/check/docs, native and wasm-gc release builds, root and package tests, browser gates, platform coverage, Windows check/package, release validation/builds, and workflow lint. |
| 6 | At least one runnable example or minimal usage sample is available | The live Pages showcase has thirteen entries; `README.md` includes a headless minimal sample; Playwright smoke covers all thirteen entries. |
| 7 | Tests cover core functional paths | rc3 root totals are 270/270 native and 276/276 wasm-gc; the package matrix, 38 `*_test.mbt` files, and browser quality gates cover core and host paths. |
| 8 | Published to mooncakes.io | The mooncakes API reports `0.1.4` as `latest_version` with `build_status: "success"` and `yanked: false`. |
| 9 | Uses an OSI-approved license and respects third-party licenses and attribution | Apache-2.0 is recorded in `LICENSE` and the GitHub license API; p5 and MoEngine provenance and boundaries are documented. |

## Detailed evidence

### 1. MoonBit primary language and rc3 toolchain

MoonBit implements the reusable root core, `p5/` drawing layer, host-side
`FrameClock`, `motion/` platformer kernel, example state/input/drawing logic,
and tests. JavaScript is limited to browser-host duties such as Canvas2D, Web
Audio, `<video>`, image decoding, local asset loading, and file export.

- `.moonbit-toolchain` pins `"moonc": "1.0.0-rc3+59b6157b9"`; the READMEs,
  [`docs/install.md`](install.md), and [`CONTRIBUTING.md`](../CONTRIBUTING.md)
  state the `moonc` floor of `1.0.0-rc3` and the exact pin.
- Running `moon version --all` with `MOON_HOME=/tmp/moon-latest` reported:
  `moon 0.1.20261218`, `moonc v1.0.0-rc3+59b6157b9`, and
  `moonrun 0.1.20261218`.
- Unix CI installs the `moonc` value parsed from `.moonbit-toolchain`. Windows
  CI parses the same file with `ConvertFrom-Json`, fails clearly if `moonc` is
  absent, assigns it to `$env:MOONBIT_INSTALL_VERSION`, and logs
  `moon version --all`.
- No MoonBit package API or signature changed. The rc3-generated
  `pkg.generated.mbti` diffs in 19 files only replace the first header comment
  (`// Generated using ...` to `// Generated file, DON'T EDIT IT`); all
  signatures and remaining lines are unchanged. No `moon info` symbol changes
  are included.

### 2. Public repository and clear history

Verified with `gh` on 2026-12-27 against the audit baseline:

- `gh api repos/moui-mbt/mo_creative` reports `visibility: "public"` and default
  branch `main` for <https://github.com/moui-mbt/mo_creative>.
- `gh pr list --repo moui-mbt/mo_creative --state merged` reports 105 merged
  pull requests spanning #1–#118. The recent merged history includes #112
  (`fix(browser): suspend ambient score across page lifecycle`), #113
  (`perf(image): streamline typed-word chunk uploads`), #114
  (`perf(image-playground): redraw on demand instead of idle loop`), #115
  (`perf(host-frames): redraw Frame and Video Player on upload`), #116
  (`fix(showcase): keep copy phrases intact and unclip readable controls`), #117
  (`fix(showcase): side-by-side sticky panels in compact landscape`), and #118
  (`feat(browser): synthesize cue id 11 for skill casts`).
- `gh pr view 118` reports #118 merged at `2026-12-24T02:30:36Z` with merge
  commit `22d4e1a23f84d730d8400a2138590fd02d66f360`. `gh api
  repos/moui-mbt/mo_creative/commits/main` returned that same commit with the
  #118 message.
- `gh api 'repos/moui-mbt/mo_creative/contents/CHANGELOG.md?ref=22d4e1a23f84d730d8400a2138590fd02d66f360'`
  confirmed `CHANGELOG.md` exists on the audit-baseline main commit; it records
  unreleased work and earlier release history.

This is a public, merge-based history through #118 with conventional
pull-request titles and changelog coverage. The audit baseline is historical
evidence for this snapshot rather than a claim that no later PR can merge.

### 3. Source structure and declared core capabilities

- **Root package `moui-mbt/mo_creative`**: game-independent math, geometry,
  camera, fixed-step timing, deterministic RNG, particle systems, and portable
  input events/normalization. It deliberately contains no game rules.
- **`p5/`**: p5-style color, math, paths, transforms, surfaces, text layout,
  RGBA image handling, offscreen graphics, sketch lifecycle, and headless
  recorder.
- **`sketch/`**: generic host-facing fixed-step `FrameClock`, without game or
  paint logic.
- **`motion/`**: fixed-tick platformer motion kernel for gravity, swept AABB
  movement, coyote time, jump buffering, and variable jump height. It takes a
  caller-provided tile predicate and excludes levels, items, goals, rendering,
  and input backends.
- **`examples/`**: thirteen entries (three creative sketches, five host demos,
  and five playable examples), each with example tests and a wasm-gc Toy host;
  `examples/browser_canvas` is the shared Canvas2D runtime/host boundary.
- **`showcase/`**: GitHub Pages landing page and thirteen-entry manifest.
- **Docs**: [`docs/api.md`](api.md) documents the package map and public entry
  points; [`docs/compatibility.md`](compatibility.md) documents versioning,
  covered APIs, breaking-change and deprecation rules.

The dependency direction is explicit in the READMEs and
[`CONTRIBUTING.md`](../CONTRIBUTING.md): the root core is independent; `p5/`
does not depend on the root; `sketch/` and `motion/` may depend on the root;
examples may compose those packages, and the root never imports examples.

### 4. README, installation, usage, examples, and reproducibility

[`README.md`](../README.md), [`README.mbt.md`](../README.mbt.md),
[`docs/install.md`](install.md), and [`docs/api.md`](api.md) cover the goal and
layers, current release and registry state, the toolchain floor/pin, installation
from the repository or mooncakes.io, quickstart commands, examples, supported
targets, API entry points, limitations, and reproducible checks.

The quickstart begins with `npm ci`, `moon version --all`, and `moon check`; the
English README also presents a headless minimal sketch using the root core,
`p5`, `Recorder`, `FixedStep`, `Rng`, and `Camera`. The reproduce section below
lists the full local and CI-equivalent commands, including explicit native and
wasm-gc release builds.

### 5. CI check, build, and test flows

`.github/workflows/ci.yml` keeps the existing job structure:

- **`quality`**: installs MoonBit from `.moonbit-toolchain`, runs `npm ci`,
  `moon fmt --check`, `moon check`, `moon doc`, explicit
  `Build native release packages` (`moon build --target native --release`) and
  `Build wasm-gc release packages` (`moon build --target wasm-gc --release`),
  root native/wasm-gc tests, per-package tests including `motion` and
  `examples/browser_canvas` (wasm-gc only), Toy packaging, showcase build, and
  memory smoke. It retains the Toys, showcase, and memory evidence artifacts.
- **`workflow-lint`**: runs actionlint over workflow YAML.
- **`browser-smoke`**: depends on `quality`, installs Chromium, downloads the
  showcase artifact, and runs smoke, performance, accessibility, and local-link
  gates for all thirteen entries.
- **`platform-matrix`**: Ubuntu and macOS run `moon check`, root native tests,
  the native package matrix including `motion`, Toy packaging, and macOS-only
  native memory smoke.
- **`windows`**: parses the rc3 pin, logs `moon version --all`, runs `moon check`,
  and compiles/packages all thirteen wasm-gc Toys.

`.github/workflows/release.yml` adds the same two explicit release build steps
after `moon doc`, includes `motion` in native and wasm-gc package tests, and
includes `examples/browser_canvas` in the guarded wasm-gc loop. The native loop
does not include `examples/browser_canvas`. Existing release jobs, gates, and
assets remain in place. This document does not hardcode a future CI run ID.

### 6. Runnable example and minimal usage sample

At audit time, <https://moui-mbt.github.io/mo_creative/> returned HTTP 200 and
the live manifest listed thirteen entries: three sketches (`generative-orbit`,
`particle-type`, `p5-playground`), five host demos (`frame-player`,
`video-player`, `image-playground`, `typography-playground`,
`audio-reactive-visualizer`), and five games (`moon-runner`, `star-merge`,
`meteor-break`, `moon-snake`, `platformer-lab`).

[`README.md`](../README.md) provides the headless minimal creative sketch, and
Playwright smoke covers all thirteen live entries, including host lifecycle,
Canvas/audio/image/text contracts, controls, and Toy runtime behavior.

### 7. Tests and browser gates

Observed rc3 command output on 2026-12-27:

| Target | Root `moon test` result |
|---|---:|
| `native` | 270/270 passed, 0 failed |
| `wasm-gc` | 276/276 passed, 0 failed |

Per-package `moon test <pkg> --target <target>` results:

| Package | native | wasm-gc |
|---|---:|---:|
| `sketch` | 3/3 | 3/3 |
| `p5` | 123/123 | 123/123 |
| `motion` | 13/13 | 13/13 |
| `examples/browser_canvas` | — | 6/6 |
| `examples/audio_reactive/sketch` | 6/6 | 6/6 |
| `examples/frame_player/sketch` | 4/4 | 4/4 |
| `examples/generative_orbit/sketch` | 4/4 | 4/4 |
| `examples/image_playground/sketch` | 7/7 | 7/7 |
| `examples/meteor_break/game` | 13/13 | 13/13 |
| `examples/moon_runner/game` | 11/11 | 11/11 |
| `examples/moon_runner/sketch` | 2/2 | 2/2 |
| `examples/moon_snake/game` | 11/11 | 11/11 |
| `examples/p5_playground/sketch` | 8/8 | 8/8 |
| `examples/particle_type/sketch` | 4/4 | 4/4 |
| `examples/platformer_lab/game` | 12/12 | 12/12 |
| `examples/platformer_lab/sketch` | 2/2 | 2/2 |
| `examples/star_merge/game` | 11/11 | 11/11 |
| `examples/typography_playground/sketch` | 6/6 | 6/6 |
| `examples/video_player/sketch` | 4/4 | 4/4 |

The repository contains 38 MoonBit `*_test.mbt` files. Browser quality gate
results were:

- `npm run smoke`: passed for 13 entries.
- `npm run perf`: passed for 13 entries; the home initial payload was 90,705 B
  across 3 requests and scrolled poster payload was 128,694 B across 9 640w
  WebP candidates.
- `npm run a11y`: passed for the showcase home (desktop, mobile, landscape) and
  all 13 entries, with axe serious/critical findings at 0.
- `npm run links`: passed for 14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, and 27 responsive poster candidates.
- `npm run memory`: passed native soak peaks of 2.50/2.75/66.75/3.75 MiB and
  reported 13/13 wasm modules with declared exported memory and 0 imported
  memories.

`scripts/memory-smoke.mjs` validates native test result records from combined
stdout/stderr because rc3 writes the records to stderr; the soak RSS budgets
and result-record checks remain enforced.

### 8. Published to mooncakes.io

On 2026-12-27,
`curl -fsSL https://mooncakes.io/api/v0/modules/moui-mbt/mo_creative` returned:

- `latest_version` and `version`: `0.1.4`;
- `build_status`: `"success"`;
- `yanked`: `false`;
- available registry versions `0.1.4` and `0.1.3`;
- metadata license `Apache-2.0`, repository
  `https://github.com/moui-mbt/mo_creative`, and readme `README.mbt.md`.

The published module page is
<https://mooncakes.io/moui-mbt/mo_creative>.

### 9. Open-source license and third-party compliance

- [`LICENSE`](../LICENSE) contains the Apache License, Version 2.0; the GitHub
  license API reports `spdx_id: "Apache-2.0"` and path `LICENSE`.
- [`p5/THIRD_PARTY.md`](../p5/THIRD_PARTY.md) attributes the p5-style subset to
  `wzzc-dev/moui_p5@0.10.7` and `https://github.com/wzzc-dev/MoUI`, under
  Apache-2.0, and documents the limited vendored subset.
- [`docs/moengine-motion.md`](moengine-motion.md) records the MoEngine source URL,
  studied files, exact commit, and owner migration authorization. It explicitly
  notes that the source repository has no LICENSE file and that `motion/` rewrote
  only generic motion semantics into Mo Creative's own API, excluding the
  source's prose, assets, level data, rendering, and game-specific files.

## Release and registry status

Live checks on 2026-12-27:

- The GitHub tag API lists `v0.1.4` and `v0.1.2`. `v0.1.4` resolves to commit
  `0909edba8a8cbfd847f4f7ae7d63ebdb3406930d`.
- `gh release view v0.1.4 --repo moui-mbt/mo_creative` reports a public,
  non-draft, non-prerelease release published at `2026-12-18T03:43:42Z` with
  thirteen Toy zips and `SHA256SUMS`:
  <https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4>.
- The mooncakes API reports `0.1.4` as the latest version with a successful
  build; `0.1.3` is also listed in the registry versions but has no tag in the
  GitHub tags API.
- The audit baseline for `main` is #118 merge commit `22d4e1a`, after the
  `0.1.4` release.

Verify live state with:

```sh
curl -fsSL https://mooncakes.io/api/v0/modules/moui-mbt/mo_creative
gh release view v0.1.4 --repo moui-mbt/mo_creative
gh api repos/moui-mbt/mo_creative/tags --jq '[.[].name]'
```

## AI use statement

AI agents were used as implementation and review assistants: repository audits,
candidate prioritization, tests, documentation edits, and measured performance
work. The human owner set the product goal, public-API and host boundaries,
compatibility constraints, and release decisions, and reviewed and merged the
changes. The kit does not call an LLM at runtime; its examples are deterministic
MoonBit programs, and Moon Runner's attract mode is a procedural demo rather
than a model.

This division supports the public Hackathon page's explainable-AI theme without
adding a runtime LLM dependency or obscuring technical choices.

## Reproduce the evidence

Run the full gate from a clean checkout with rc3:

```sh
export MOON_HOME=/tmp/moon-latest
export PATH=/tmp/moon-latest/bin:$PATH
moon version --all
npm ci
moon fmt --check
moon check
moon doc
moon build --target native --release
moon build --target wasm-gc --release
moon test --target native
moon test --target wasm-gc
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npx playwright install chromium
npm run smoke
npm run perf
npm run a11y
npm run links
npm run memory
```

CI also runs the per-package native and wasm-gc matrix shown above and documented
in [`release.md`](release.md), including `motion` and wasm-gc-only
`examples/browser_canvas`. The browser commands write JSON reports under
`artifacts/`; CI uploads the browser, memory, Toy, and showcase evidence.
`main` deploys the showcase through `.github/workflows/pages.yml`.

## Acceptance snapshot checklist

- Approved participants do not need an extra registration form for this snapshot.
- Keep development uploaded to the public GitHub repository.
- Keep `main` CI and the Pages deployment green.
- Reconfirm the live mooncakes `0.1.4`, `build_status: "success"`, and
  `yanked: false` facts before citing them.
- Remember the 2026-12-31 23:59 repository snapshot deadline.
- Treat this document as preparation evidence, not an official acceptance
  result. Tags, GitHub Releases, mooncakes publications, and Bilibili uploads
  remain separate release/owner actions.
