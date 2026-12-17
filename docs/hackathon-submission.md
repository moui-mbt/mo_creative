# MoonBit Hackathon 2026 submission map

This page maps Mo Creative's public evidence to the nine completion-support
criteria published for the [MoonBit Hackathon 2026](https://moonbitlang.github.io/Hackathon2026/).
It is a preparation and review aid, not an official acceptance result. The
event rules and the Feishu charter remain authoritative.

## Project summary

Mo Creative is a MoonBit creative-coding kit with a reusable creative core, a
p5-style drawing layer, a host `FrameClock`, an optional platformer motion
kernel, and thirteen browser examples. MoonBit implements the simulation,
layout, state, input semantics, and drawing commands. JavaScript is limited to
browser-host duties such as Canvas2D, Web Audio, `<video>`, image decoding, and
file export.

- Repository: <https://github.com/moui-mbt/mo_creative>
- Showcase: <https://moui-mbt.github.io/mo_creative/>
- License: Apache-2.0
- Public API guide: [`api.md`](api.md)
- Compatibility policy: [`compatibility.md`](compatibility.md)
- Release runbook: [`release.md`](release.md)

## Nine criteria

| # | Criterion | Evidence | Status |
|---|---|---|---|
| 1 | MoonBit is the main implementation language | Root core, `p5/`, `sketch/`, `motion/`, examples, and tests are MoonBit. Browser JavaScript is an explicit host layer. | Met |
| 2 | Public GitHub repository with clear commits | Public repository; incremental PRs and commits; `CHANGELOG.md`; `main` CI run [49835631003](https://github.com/moui-mbt/mo_creative/actions/runs/49835631003). | Met |
| 3 | Clear source structure that implements the declared functions | [`README.md`](../README.md) architecture, [`api.md`](api.md) package map, generated `.mbti` files, and thirteen working entries. | Met |
| 4 | README covers goal, installation, usage, examples, and reproducibility | Root README, [`README.mbt.md`](../README.mbt.md), [`install.md`](install.md), [`api.md`](api.md), and the reproducible full gate in [`release.md`](release.md). | Met; registry caveat below |
| 5 | CI covers check, build, and test | `.github/workflows/ci.yml`: quality/build, workflow YAML lint, browser smoke, Ubuntu/macOS matrix, and Windows check/packaging. `main` is green. | Met |
| 6 | At least one runnable example or minimal usage sample | Thirteen showcase entries, including eight non-game sketches and five games; Playwright smoke reads the manifest and loads all thirteen. | Met |
| 7 | Complete tests covering core paths | The 2026-12-17 release check ran 389 native and 389 wasm-gc tests across the root, `p5`, `sketch`, `motion`, and example packages, plus deterministic soak tests, Playwright browser smoke, performance smoke, and axe accessibility smoke. | Met |
| 8 | Published on mooncakes.io | `moui-mbt/mo_creative@0.1.3` is visible in the registry. The repository is preparing `0.1.4`; its publication is an owner action. | Met for `0.1.3`; `0.1.4` pending |
| 9 | OSI-approved license and source attribution | Apache-2.0 in [`LICENSE`](../LICENSE); p5 lineage and license are recorded in [`p5/THIRD_PARTY.md`](../p5/THIRD_PARTY.md). | Met |

## The registry caveat

`0.1.3` satisfies criterion 8 at the literal registry level, but it is an
earlier Audio Reactive Visualizer snapshot with eleven entries and the old
`toy_*` Toy ABI. It does not contain `motion/`, Platformer Lab, P5 Playground,
`docs/p5.md`, the unified `runtime_*` host, or the Typography input-safety fix.
Reviewers should see the repository's `0.1.4` release on mooncakes so the
registry matches the documented thirteen-entry project.

The owner should publish `0.1.4` only after the release PR is green and the
version checks in [`release.md`](release.md) pass. Do not describe `0.1.4` as
published before `moon view moui-mbt/mo_creative` reports it.

## AI use statement

AI agents were used as implementation and review assistants: repository audits,
candidate prioritization, tests, documentation edits, and measured performance
work. The human owner set the product goal, public-API and host boundaries,
compatibility constraints, and release decisions, and reviewed and merged the
changes. The kit does not call an LLM at runtime; its examples are deterministic
MoonBit programs, and Moon Runner's attract mode is a procedural demo rather
than a model.

This division is deliberate: AI accelerated repetitive engineering and
evidence collection, while human review remained the authority for scope,
compatibility, and publication.

## Reproduce the evidence

Run the full gate from a clean checkout:

```sh
npm ci
moon fmt --check
moon check
moon doc
moon test --target native
moon test --target wasm-gc
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
npm run perf
npm run a11y
```

The browser commands write JSON reports under `artifacts/`. CI uploads the
reports for the smoke, performance, and accessibility jobs. `main` also deploys
the showcase through `.github/workflows/pages.yml`.

## Before submitting

- Merge the `0.1.4` release-consistency PR and keep `main` CI/Pages green.
- Owner publishes `0.1.4` to mooncakes, then verifies a clean `moon add` probe.
- Complete the Feishu registration with the public repository and project
  description.
- Register and sign in to MoonBit365 with the GitHub account used in the Feishu
  registration.
- Join the event group and set the nickname to the GitHub ID.
- Confirm the deadline and required submission fields against the official
  event page; repository documents are not a substitute for the event form.

Bilibili Toy upload and review are separate from the MoonBit Hackathon
submission. A successful Hackathon submission does not prove that the Bilibili
Toy has been uploaded or approved.
