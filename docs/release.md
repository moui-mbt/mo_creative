# Release runbook: Mo Creative 0.1.4

This runbook documents the owner-only procedure that produced the `0.1.4`
release and remains the reference for verification, failure handling, and
rollback. The release is complete: the annotated `v0.1.4` tag, the public
GitHub Release, and the mooncakes version all exist as recorded below.
Release actions are owner-approved and owner-only.

## Current state

- `0.1.2` has an annotated `v0.1.2` tag and a public GitHub Release. That
  release carries ten Toy zips plus `SHA256SUMS`; `0.1.2` is not on mooncakes.
- `0.1.3` is a mooncakes-only snapshot published on 2026-12-12. It contains
  eleven entries, the Audio Reactive Visualizer, and the pre-unification
  `toy_*` Toy ABI. It has no `v0.1.3` tag or GitHub Release and is superseded
  by `0.1.4`.
- `0.1.4` was released on 2026-12-18. The annotated `v0.1.4` tag points at
  `0909edb`; the
  [GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
  is public with the thirteen Toy zips and `SHA256SUMS`; and
  [mooncakes](https://mooncakes.io/moui-mbt/mo_creative) lists `0.1.4` as the
  latest version with a successful build. A clean temporary project verified
  `moon add moui-mbt/mo_creative@0.1.4` with `moon check`.
- Bilibili Toy upload, preview, review, and video publication remain separate
  owner actions. A GitHub release says nothing about Bilibili status.

## Ownership and prerequisites

Only the owner may:

- approve the release and freeze the version;
- create and push the annotated tag;
- create the draft GitHub release;
- run the release workflow;
- promote the draft release to public;
- publish to mooncakes;
- upload or publish the Bilibili Toy and video.

The `0.1.4` release met the conditions below before tagging. They are recorded
here for verification and for any future patch release; the repository items
still hold, and the parenthetical notes record the pre-release state.

Before starting, confirm:

- the release PR is merged into `main`;
- `main` CI and Pages are passing;
- `moon.mod` has `version = "0.1.4"`;
- `package.json` and the root entry in `package-lock.json` have version
  `0.1.4`;
- `CHANGELOG.md` records `0.1.4` and the historical `0.1.3` registry snapshot;
- `moon view moui-mbt/mo_creative` does not already list the version being
  released (it listed only `0.1.3` before `0.1.4`);
- `git ls-remote --tags origin` does not already list the release tag (it did
  not list `v0.1.4` before the tag was pushed);
- the owner account may publish under the `moui-mbt` mooncakes namespace;
- the release notes and Bilibili submission note are current.

### Check the repository state

```sh
git fetch origin --prune
git switch main
git pull --ff-only
git rev-parse HEAD
git rev-parse origin/main

git ls-remote --tags origin
gh release view v0.1.4 --repo moui-mbt/mo_creative
moon whoami
moon view moui-mbt/mo_creative
```

Before the `0.1.4` release, `gh release view` and `moon view` reported that
`0.1.4` was absent, and `moon view` listed only `0.1.3`, the earlier audio
snapshot. Both now report `0.1.4`.

## Tag and version rules

- The release tag is `v0.1.4`, with a leading `v`.
- The module version is `0.1.4`, without the leading `v`.
- Use an annotated tag, not a lightweight tag.
- The tag must point at the reviewed commit on `main`.
- Do not reuse or move a tag after it has been published.
- The release workflow rejects a tag/version mismatch, a lightweight tag, and
  a checked-out commit that is not the tag target.

```sh
git tag -a v0.1.4 -m "Mo Creative 0.1.4"
git push origin v0.1.4
```

These commands are owner actions and are not part of the pull request. Do not
run them while preparing or reviewing the release-readiness PR.

## Preflight verification

Run the full local gate from a clean checkout at the exact release commit:

```sh
moon fmt --check
moon check
moon doc

moon test --target native
moon test --target wasm-gc

for pkg in \
  sketch p5 motion \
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
  examples/p5_playground/sketch \
  examples/platformer_lab/game \
  examples/platformer_lab/sketch
do
  [ -f "$pkg/moon.pkg" ] || continue
  moon test "$pkg" --target native
  moon test "$pkg" --target wasm-gc
done

npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npx playwright install chromium
npm run smoke
npm run perf
npm run a11y
npm run links
```

Also verify the manual release workflow statically. The workflow must not be
run by a release PR:

```sh
docker run --rm -v "$PWD:$PWD" -w "$PWD" rhysd/actionlint:1.7.12 -color
```

If Docker is unavailable, use a pinned actionlint binary or a YAML parser and
record which check was used. Do not claim the release workflow ran if only a
static check was performed.

## Toy assets

`node scripts/package-all-toys.mjs` builds and validates thirteen packages:

| Toy | Zip |
|---|---|
| Moon Runner | `artifacts/moon-runner-toy.zip` |
| Star Merge | `artifacts/star-merge-toy.zip` |
| Meteor Break | `artifacts/meteor-break-toy.zip` |
| Moon Snake | `artifacts/moon-snake-toy.zip` |
| Generative Orbit | `artifacts/generative-orbit-toy.zip` |
| Particle Type | `artifacts/particle-type-toy.zip` |
| Host Frame Player | `artifacts/frame-player-toy.zip` |
| Video Player | `artifacts/video-player-toy.zip` |
| Image Playground | `artifacts/image-playground-toy.zip` |
| Typography Playground | `artifacts/typography-playground-toy.zip` |
| Audio Reactive Visualizer | `artifacts/audio-reactive-visualizer-toy.zip` |
| P5 Playground | `artifacts/p5-playground-toy.zip` |
| Platformer Lab | `artifacts/platformer-lab-toy.zip` |

Each package must contain `index.html` at the zip root and use relative paths.
The packagers reject external runtime dependencies, iframes, source maps,
forbidden files, non-whitelisted extensions, an entry over 1 MiB, or a package
over 50 MiB. The only external runtime allowlist entry is the official
Bilibili Toy SDK used by the typography input-safety guard; every other
external URL is rejected. The JSON reports in `artifacts/*-package.json` include
the size and SHA-256 for each zip.

Toy zip entries use a fixed `1980-01-01 00:00:00` DOS timestamp, and packaging
compares every decompressed entry with the staged file.
`scripts/package-all-toys.mjs` runs two packaging passes and fails if any zip
bytes or report text differ; unchanged sources therefore reproduce identical
zip SHA-256 values, `_site/games.json` `toySha256` entries, and `SHA256SUMS`.

The release workflow regenerates a `SHA256SUMS` file for the thirteen zips. Do
not hand-edit it.

## Showcase and Pages verification

Build and smoke the static site from the release commit:

```sh
node scripts/build-showcase.mjs
npm run smoke
npm run perf
npm run a11y
```

The build stages the thirteen entries under `_site/sketches/`, `_site/demos/`,
and `_site/games/`, writes `_site/games.json`, and validates relative assets.
The smoke test reads the manifest and checks the index, all thirteen entries,
canvas dimensions, non-blank pixels, page errors, and failed requests. It also
checks the first-load contract: at most one live iframe initially, five primary
nav links, nine poster runners, modifier-click behavior, and mobile canvas
visibility. Responsive checks at 1440, 1280, 1100, 1000, 960, 760, and 390 px
reject horizontal overflow, half-row gallery gaps, horizontal mobile
navigation, and poster/copy overlap. The home check also verifies the
share-image metadata.

Then verify the production Pages deployment:

```sh
curl -fsSI https://moui-mbt.github.io/mo_creative/
```

Open the live showcase in a browser and check the thirteen entries and the
README gallery. Pages reflects the latest successful `main` deployment, not a
tag. A green local build and a successful Pages workflow do not prove Bilibili
upload or review.

Do not run `npm run smoke:screenshots` during release verification unless the
release intentionally updates the committed images. It rewrites
`docs/images/*.png`.

## Create the draft GitHub release

Create the release as a draft after the tag exists. `--verify-tag` prevents the
command from creating a tag automatically.

```sh
gh release create v0.1.4 \
  --repo moui-mbt/mo_creative \
  --draft \
  --verify-tag \
  --title "Mo Creative 0.1.4" \
  --notes-file /tmp/mo-creative-0.1.4-notes.md
```

Prepare the notes file from `CHANGELOG.md`. Keep the release notes accurate
about the `0.1.3` mooncakes-only snapshot and the first-load, runtime, input,
and performance changes in `0.1.4`. The owner reviews the draft before
publishing.

## Run the asset workflow

The workflow is `.github/workflows/release.yml`. It is `workflow_dispatch` only
and expects:

- `tag`: `v0.1.4`
- `version`: `0.1.4`

The workflow:

1. checks out the exact annotated tag;
2. checks that the tag, `moon.mod`, `package.json`, and `package-lock.json`
   versions agree;
3. runs formatting, checks, tests, `moon doc`, Toy packaging, showcase build,
   and browser smoke;
4. uploads the thirteen Toy zips, package reports, and `SHA256SUMS` as a
   workflow artifact;
5. verifies that the GitHub release for the tag exists and is still a draft;
6. uploads the assets to that draft with `gh release upload`.

Dispatch it from the GitHub Actions UI or with:

```sh
gh workflow run release.yml \
  --repo moui-mbt/mo_creative \
  --ref main \
  -f tag=v0.1.4 \
  -f version=0.1.4
```

Watch the run and read its job summary:

```sh
gh run list --repo moui-mbt/mo_creative --workflow release.yml --limit 3
gh run watch <run-id> --repo moui-mbt/mo_creative
```

The workflow requires a draft release to already exist. If it reports
`No draft release found`, create the draft first; do not change the workflow to
create a release or tag automatically.

## Verify the draft assets

```sh
gh release view v0.1.4 \
  --repo moui-mbt/mo_creative \
  --json isDraft,tagName,url,assets
```

Confirm:

- `isDraft` is `true`;
- `tagName` is `v0.1.4`;
- all thirteen Toy zips are attached;
- `SHA256SUMS` is attached;
- the package reports match the workflow artifact and local files.

The package reports are uploaded as workflow evidence, not necessarily as
public release assets. The release asset set is the thirteen zips plus
`SHA256SUMS`.

## Publish the GitHub release

The owner reviews the draft in the GitHub UI. If it is correct, use the
**Publish release** action. This is the human confirmation step; the workflow
never publishes the release.

After publishing:

- confirm the release is public and points to `v0.1.4`;
- download one asset from the release and verify its SHA-256 against
  `SHA256SUMS`;
- confirm the tag and release are the only `0.1.4` GitHub artifacts.

## Publish to mooncakes

mooncakes publication is separate from the GitHub release and is never done by
the release workflow. `0.1.3` is the earlier snapshot; do not confuse it with
the current `0.1.4` entry.

### Prerequisites

- the authenticated mooncakes account may publish under
  `moui-mbt/mo_creative`;
- `moon.mod` contains the correct `name`, `version`, `readme`, `license`,
  `repository`, and description metadata;
- the version being published is not already in the registry (`0.1.4` is now
  published and must not be republished);
- the dry run packages and checks the module successfully.

Check the account and registry state:

```sh
moon whoami
moon view moui-mbt/mo_creative
```

If the account does not match the `moui-mbt` namespace, stop. Resolve the
ownership or naming decision with the owner; do not rename or republish the
module as an improvised workaround.

### Dry run and publication

```sh
moon publish --dry-run
moon publish
```

`moon publish --dry-run` validates the publication without creating a registry
version. Inspect the packaged zip under `_build/publish/` and the command
output. If it reports a warning that blocks a clean release, fix the metadata or
documentation before publishing.

Only the owner runs `moon publish`. Do not run it from a pull request, CI job,
or the release workflow. After publication, verify the registry entry:

```sh
moon view moui-mbt/mo_creative
```

Then verify installation from a clean temporary project:

```sh
moon new /tmp/mo-creative-release-probe
cd /tmp/mo-creative-release-probe
moon add moui-mbt/mo_creative@0.1.4
moon check
unzip -l "$HOME/.moon/registry/cache/moui-mbt/mo_creative/0.1.4.zip" \
  | grep -E 'motion/|examples/platformer_lab|examples/p5_playground|docs/p5.md|bilibili-toy-input-safety'
```

Confirm that the downloaded package contains `motion/`, Platformer Lab, P5
Playground, `docs/p5.md`, the unified `runtime_*` host, and the input-safety
fix. Do not republish the same version. If the release must change, use a new
patch version and restart the preflight process.

## Failure, retry, and rollback

### Asset build or upload failed

The draft release can be retried. Re-run the workflow with the same tag and
version after fixing the cause. `gh release upload --clobber` updates existing
draft assets; it does not create a second release. Re-check `isDraft` before
uploading.

### Wrong tag or commit before publication

If the tag has never been published and the owner approves the correction, the
owner may delete the draft release and tag, fix the commit, and recreate both.
These are destructive owner actions; do not perform them automatically.

```sh
gh release delete v0.1.4 --repo moui-mbt/mo_creative --yes
git push origin :refs/tags/v0.1.4
```

Do not move a tag after a public release exists. Use a new patch version for
corrections instead.

### Registry duplicate or failed publication

Registry versions are immutable. `0.1.4` is already published; do not overwrite
or republish it. Use a new patch version, update the changelog and migration
notes as needed, and run the full preflight again. If authentication or
ownership fails, stop and escalate to the owner; do not publish under a
different account.

### Published release is wrong

Do not silently delete or recreate a public release. The owner decides whether
to edit the release notes, publish a corrected patch release, or mark something
as withdrawn, while preserving the original tag history.

## Post-release updates

These updates were applied after publication:

- `CHANGELOG.md` records the `0.1.4` release date as 2026-12-18;
- release-status wording distinguishes the current `0.1.4` registry version from
  the historical `0.1.3` snapshot;
- the GitHub Release link is included where appropriate;
- the tag, release, and registry versions remain immutable.

Bilibili remains separate:

- upload the required Toy zips using
  [`bilibili-s2-submission.md`](bilibili-s2-submission.md);
- open the Bilibili preview and verify controls and mobile layout;
- record the preview URL, upload time, and SHA-256;
- publish the video only after the owner confirms exclusivity requirements.

Do not claim Bilibili upload, review, or video publication from this
repository's CI or GitHub release evidence.

## Release checklist

Evidence for the completed release: [CI run
50217361623](https://github.com/moui-mbt/mo_creative/actions/runs/50217361623)
and [Pages run
50217361681](https://github.com/moui-mbt/mo_creative/actions/runs/50217361681)
passed on `0909edb`, the [Release draft assets run
50217845113](https://github.com/moui-mbt/mo_creative/actions/runs/50217845113)
succeeded on the same commit, [GitHub
Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4) is public,
and `moon view` reports `0.1.4`.

- [x] Owner approved the release and version.
- [x] `main` CI and Pages are green.
- [x] `moon.mod`, `package.json`, and `package-lock.json` are `0.1.4`.
- [x] `0.1.3` is documented as a mooncakes-only snapshot, not a tag/release.
- [x] No conflicting `v0.1.4` tag, GitHub release, or registry version existed.
- [x] Full local gate passed, including `moon doc`, browser smoke, perf, and a11y.
- [x] Release workflow linted with pinned actionlint.
- [x] Annotated tag created and pushed by the owner.
- [x] Draft GitHub release created with `--verify-tag`.
- [x] Release workflow run and all thirteen assets/checksums verified.
- [x] Owner published the GitHub release.
- [x] Owner published `0.1.4` to mooncakes after separate approval.
- [x] Clean `moon add` probe verified the registry contents.
- [ ] Bilibili Toy upload and video remain explicitly owner decisions.
