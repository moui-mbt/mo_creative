# MoonBit Hackathon 2026 submission map

This page maps Mo Creative's public evidence to the six acceptance criteria
currently published for the
[MoonBit Hackathon 2026](https://moonbitlang.github.io/Hackathon2026/). The
map was checked against the public event page on 2026-12-18. It is a
preparation and review aid, not an official acceptance result; the event rules
and the Feishu charter remain authoritative.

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

## Six acceptance criteria

| # | Criterion | Evidence | Status |
|---|---|---|---|
| 1 | MoonBit is the main implementation language | Root core, `p5/`, `sketch/`, `motion/`, examples, and tests are MoonBit. The repository has about 21,900 MoonBit lines versus about 3,600 source JavaScript lines in `examples/`, `showcase/`, and `scripts/`; JavaScript implements browser-host duties only. | Met |
| 2 | Public repository with traceable development | Public repository; the 0.1.4 release-prep commit `95a78e97` has merged PRs #16-#21 covering the December work; `CHANGELOG.md` records the changes; CI run [50208333162](https://github.com/moui-mbt/mo_creative/actions/runs/50208333162) passed all six jobs on that commit and Pages run [50208333120](https://github.com/moui-mbt/mo_creative/actions/runs/50208333120) succeeded. | Met |
| 3 | Runnable output with README, examples, and tests | [`README.md`](../README.md), [`README.mbt.md`](../README.mbt.md), [`install.md`](install.md), and [`api.md`](api.md) document the build and API. Thirteen showcase entries run from the built manifest; the 2026-12-17 gate recorded 389 native and 389 wasm-gc tests, thirteen Toy packages, 13/13 browser smoke, 13/13 performance smoke, and 13/13 accessibility smoke. | Met |
| 4 | Existing projects contain meaningful new work from this round | December PRs #16-#21 add fixed-step/particle hardening, image-upload and hot-path performance work, Bilibili input-safety integration, a unified browser runtime, MoonBit input semantics, the lazy-poster showcase, and the 0.1.4 release alignment. The work changes code, tests, packaging, and documentation rather than only metadata. | Met |
| 5 | Open-source compliance and source attribution | Apache-2.0 is recorded in [`LICENSE`](../LICENSE); p5 lineage and licensing are recorded in [`p5/THIRD_PARTY.md`](../p5/THIRD_PARTY.md); the generic motion source and boundary are documented in [`moengine-motion.md`](moengine-motion.md). | Met |
| 6 | AI use is explainable | The AI-use statement below records how AI assisted implementation and review while the owner controlled scope, compatibility, and publication. The kit does not call an LLM at runtime; examples are deterministic MoonBit programs. | Met |

## Release and registry status

The repository version is `0.1.4`, but `moon.mod` is not a publication claim.
The annotated tag, GitHub Release, and mooncakes publication are separate
owner-approved actions. Check the live state rather than inferring it from the
repository version:

```sh
gh release view v0.1.4 --repo moui-mbt/mo_creative
moon view moui-mbt/mo_creative
```

The latest GitHub tag/Release is `v0.1.2`. The latest mooncakes entry is
`0.1.3`, an early Audio Reactive Visualizer snapshot with eleven entries and
the old `toy_*` Toy ABI. It does not contain `motion/`, Platformer Lab, P5
Playground, `docs/p5.md`, the unified `runtime_*` host, or the Typography
input-safety fix. Reviewers should use the repository for the current
thirteen-entry line and should only treat `0.1.4` as published after both the
GitHub release and `moon view` report it.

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

CI also runs the per-package native and wasm-gc test matrix documented in
[`release.md`](release.md). The browser commands write JSON reports under
`artifacts/`; CI uploads the smoke, performance, and accessibility evidence.
`main` deploys the showcase through `.github/workflows/pages.yml`.

## Before submitting

- Keep `main` CI and Pages green and confirm the evidence links still resolve.
- Treat `0.1.4` as published only after the owner completes the tag, GitHub
  Release, and mooncakes steps and `moon view` reports the version.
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
