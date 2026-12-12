# Installing and using Mo Creative

## Current release status

Mo Creative `0.1.2` is the first public release. It is available from the
annotated `v0.1.2` tag and the GitHub Release, but **not from mooncakes**:
mooncakes publication is deferred by the owner. The commands in this document
therefore use a checkout or a local workspace. The `moon add` command at the
end is a post-publication instruction, not something that works today.

The repository `main` branch currently targets the unreleased `0.1.3` line,
which adds the Audio Reactive Visualizer and an example-level host audio
contract. No `v0.1.3` tag, GitHub Release, or mooncakes version exists. For a
reproducible public baseline, use the `v0.1.2` tag described below; use `main`
only when you intentionally want the unreleased example and documentation
changes.

## Option 1: work in the repository

This is the route for contributors, running the showcase, and reproducing CI:

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
npm ci
moon version --all
moon check
```

The MoonBit toolchain is pinned by `.moonbit-toolchain`. Node.js 22.12 or newer
is needed only for Toy packaging, showcase construction, Playwright smoke, and
the local showcase server.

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

The current `moon.mod` format does not have a Git-URL dependency field. For an
unpublished module, clone the repository and add the checkout as a member of a
`moon.work` workspace. Workspace members are resolved from local source, so the
declared version is not downloaded from mooncakes.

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

Before the first release, pin to a reviewed commit or `main`. For the public
`0.1.2` release, a tag checkout is preferable. The checkout determines the
actual API; `main` includes unreleased `0.1.3` example work:

```sh
git -C ../mo_creative fetch --tags
git -C ../mo_creative switch --detach v0.1.2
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
  "moui-mbt/mo_creative@0.1.2",
}
```

Import the packages you actually use in `my-project/moon.pkg`:

```moonbit
import {
  "moui-mbt/mo_creative" @core,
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

The `@0.1.2` part in `moon.mod` is ignored for a workspace member. The checked
out commit is the actual API you are testing, so record that commit in bug
reports.

### Local-path notes

Do not use the legacy `moon.mod.json` `{ path = ... }` dependency form in a new
`moon.mod` project. The current MoonBit format recommends `moon.work` for local
modules, as shown above. A symlink or a Git checkout is still a local checkout;
there is no separate `git = "..."` field to add to `moon.mod`.

## Option 3: after a future mooncakes publication

This is the intended command only after the owner has resolved mooncakes
namespace access and `moon view moui-mbt/mo_creative` shows `0.1.2`:

```sh
moon add moui-mbt/mo_creative@0.1.2
```

Then import the package paths you need in `moon.pkg`:

```moonbit
import {
  "moui-mbt/mo_creative" @core,
  "moui-mbt/mo_creative/p5" @p5,
  "moui-mbt/mo_creative/sketch" @host,
}
```

Do not treat this section as evidence that the version is on mooncakes. The
repository has a `v0.1.2` tag and GitHub Release, but mooncakes publication is
deferred, so `moon view` may still report that no registry version is
available.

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
