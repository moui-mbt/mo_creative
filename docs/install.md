# Installing and using Mo Creative

## Current release status

Mo Creative `0.2.0` is merged on `main`, but it is **not yet tagged, not yet
available as a GitHub release, and not available on mooncakes**. The commands
in this document therefore use a checkout or a local workspace. The
`moon add` command at the end is a post-release instruction, not something that
works today.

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

Before the first release, pin to a reviewed commit or `main`. After the owner
has published the `v0.2.0` tag, a tag checkout is preferable:

```sh
git -C ../mo_creative fetch --tags
git -C ../mo_creative switch --detach v0.2.0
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
  "moui-mbt/mo_creative@0.2.0",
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

The `@0.2.0` part in `moon.mod` is ignored for a workspace member. The checked
out commit is the actual API you are testing, so record that commit in bug
reports.

### Local-path notes

Do not use the legacy `moon.mod.json` `{ path = ... }` dependency form in a new
`moon.mod` project. The current MoonBit format recommends `moon.work` for local
modules, as shown above. A symlink or a Git checkout is still a local checkout;
there is no separate `git = "..."` field to add to `moon.mod`.

## Option 3: after the 0.2.0 publication

This is the intended command only after the owner has confirmed the mooncakes
publication and `moon view moui-mbt/mo_creative` shows `0.2.0`:

```sh
moon add moui-mbt/mo_creative@0.2.0
```

Then import the package paths you need in `moon.pkg`:

```moonbit
import {
  "moui-mbt/mo_creative" @core,
  "moui-mbt/mo_creative/p5" @p5,
  "moui-mbt/mo_creative/sketch" @host,
}
```

Do not treat this section as evidence that the version is published. The
repository currently has no tag, GitHub release, or mooncakes listing for
`0.2.0`.

## Supported targets

| Package group | Targets |
|---|---|
| Root core, `p5/`, `sketch/` | `native`, `wasm-gc`, `wasm` |
| Two creative sketch cores | `native`, `wasm-gc`, `wasm` |
| Moon Runner game/sketch and the other game cores | `native`, `wasm-gc`, `wasm` |
| Toy composition roots | `wasm-gc` |

See the root README for the full target and test matrix. For a host that needs a
browser surface, follow the Toy composition pattern rather than importing a
concrete host into the root package.
