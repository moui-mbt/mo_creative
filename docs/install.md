# Installing and using Mo Creative

## Current release status

Mo Creative has three distinct version states. Do not treat them as
interchangeable:

| Version | GitHub tag / release | mooncakes | Contents |
|---|---|---|---|
| `0.1.2` | annotated `v0.1.2` tag and public GitHub Release | not published | First public generic-core release |
| `0.1.3` | no tag or GitHub Release | published 2026-12-12 | Early Audio Reactive Visualizer snapshot; eleven entries and the old `toy_*` Toy ABI |
| `0.1.4` | annotated `v0.1.4` tag and public GitHub Release | published 2026-12-18 | Published release: thirteen entries, including `motion/`, P5 Playground, and Platformer Lab; current `main` keeps the same thirteen |

`0.1.4` is the current release. The annotated `v0.1.4` tag points at the
release commit, the
[GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
is public with the thirteen Toy zips and `SHA256SUMS`, and
[mooncakes](https://mooncakes.io/moui-mbt/mo_creative) lists `0.1.4` with a
successful build; see [`release.md`](release.md) for the release record. Check
the registry instead of assuming the version you need is present:

```sh
moon view moui-mbt/mo_creative
```

The `0.1.3` registry snapshot does not contain `motion/`, Platformer Lab,
P5 Playground, `docs/p5.md`, the unified `runtime_*` browser host, or the
Typography Playground input-safety fix. Do not use it as the API baseline for
the current repository.

Current `main` stages the same thirteen showcase entries as the published
`0.1.4` snapshot, and the public GitHub Release keeps its thirteen Toy zips.
The 《异人棋局·一人之下》 autochess moved to the separate private repository
`wzzc-dev/yiren-autochess`; it is not part of this public repository build.

## Option 1: work in the repository

This is the route for contributors, running the showcase, and reproducing CI:

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
npm ci
moon version --all
moon check
```

The MoonBit compiler must be at least `1.0.0-rc3`; this repository pins
`1.0.0-rc3+59b6157b9` in `.moonbit-toolchain`. Node.js 22.12 or newer is needed
only for Toy packaging, showcase construction, Playwright smoke, and the local
showcase server.

```sh
moon test --target native
moon test --target wasm-gc
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run serve
```

Open `http://127.0.0.1:8080/`. `app.wasm` must be loaded over HTTP; opening a
Toy's `index.html` through `file://` is not supported. `npm run serve` also
supports HTTP byte ranges, which the video player needs for reliable WebM
seeking; Python's built-in `http.server` does not.

## Option 2: use a checkout from another MoonBit module

The current `moon.mod` format does not have a Git-URL dependency field. To test
this checkout, clone the repository and add it as a member of a `moon.work`
workspace. Workspace members are resolved from local source, so the declared
version is not downloaded from mooncakes.

Start with two sibling directories:

```text
my-project/
  moon.mod
  moon.pkg
  moon.work
  ...
mo_creative/
  moon.mod
  ...
```

Clone the repository, then choose the commit or tag you want to test:

```sh
git clone https://github.com/moui-mbt/mo_creative.git ../mo_creative
git -C ../mo_creative rev-parse HEAD
```

For a reproducible public baseline, use the `v0.1.2` tag. For the current
release, use `v0.1.4`; `main` tracks development after the release:

```sh
git -C ../mo_creative fetch --tags
git -C ../mo_creative switch --detach v0.1.2   # public baseline
# or: git -C ../mo_creative switch --detach v0.1.4   # current release
# or: git -C ../mo_creative switch main              # development after 0.1.4
```

Create `my-project/moon.work`:

```moonbit
members = [
  ".",
  "../mo_creative",
]
```

Declare the module dependency in `my-project/moon.mod`:

```moonbit
name = "your-name/my-project"
import {
  "moui-mbt/mo_creative@0.1.4",
}
```

Import the packages you actually use in `my-project/moon.pkg`:

```moonbit
import {
  "moui-mbt/mo_creative" @mo_creative,
  "moui-mbt/mo_creative/p5" @p5,
  "moui-mbt/mo_creative/sketch" @host,
}

supported_targets = "+native+wasm-gc+wasm"
```

Then check the resolved workspace and build:

```sh
moon tree
moon check
```

For CI, do the same checkout step before `moon check`:

```sh
git clone --depth 1 https://github.com/moui-mbt/mo_creative.git ../mo_creative
```

The `@0.1.4` part in `moon.mod` is ignored for a workspace member. The checked
out commit is the actual API you are testing, so record that commit in bug
reports.

### Local-path notes

Do not use the legacy `moon.mod.json` `{ path = ... }` dependency form in a new
`moon.mod` project. The current MoonBit format recommends `moon.work` for local
modules, as shown above. A symlink or a Git checkout is still a local checkout;
there is no separate `git = "..."` field to add to `moon.mod`.

## Option 3: install from mooncakes

### Current registry snapshot

`0.1.4` is the current registry version:

```sh
moon add moui-mbt/mo_creative@0.1.4
```

The older `0.1.3` entry is the audio-only snapshot described above:

```sh
moon add moui-mbt/mo_creative@0.1.3
```

It can be used for the root core, `p5/`, and `sketch/` APIs that existed in that
snapshot. It cannot provide `motion/`, the P5 Playground, Platformer Lab, or
the current Toy runtime. Prefer `0.1.4` when following the current
documentation.

### Import packages

Import the package paths you need in `moon.pkg`:

```moonbit
import {
  "moui-mbt/mo_creative" @mo_creative,
  "moui-mbt/mo_creative/p5" @p5,
  "moui-mbt/mo_creative/sketch" @host,
  "moui-mbt/mo_creative/motion" @motion,
}
```

`moon view moui-mbt/mo_creative` reports `0.1.4` as the latest version, and the
[GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
carries the thirteen Toy zips and `SHA256SUMS`.

## Supported targets

| Package group | Targets |
|---|---|
| Root core, `p5/`, `sketch/`, `motion/` | `native`, `wasm-gc`, `wasm` |
| Eight non-game example cores (including frame, video, image, typography, audio, and P5 Playground) | `native`, `wasm-gc`, `wasm` |
| Moon Runner and Platformer Lab game/sketch, plus the other three game cores | `native`, `wasm-gc`, `wasm` |
| Toy composition roots | `wasm-gc` |

See the root README for the full target and test matrix. For a host that needs a
browser surface, follow the Toy composition pattern rather than importing a
concrete host into the root package.
