# Release runbook: Mo Creative 0.2.0

This runbook is for the repository owner. It covers a release that has been
approved but has not happened yet. Do not treat this document as evidence that
`0.2.0` is tagged, released, or published.

## Current state

At the time this runbook was written:

- `0.2.0` is merged on `main`;
- there is no tag and no GitHub release;
- there is no mooncakes listing for `moui-mbt/mo_creative`;
- the Bilibili Toy has not been uploaded or previewed.

The manual release workflow only uploads assets to an **existing draft** GitHub
release. It does not create a tag, publish a release, or publish to mooncakes.

## Ownership and prerequisites

Only the owner may:

- approve the release and freeze the version;
- create and push the annotated tag;
- create the draft GitHub release;
- run the release workflow;
- promote the draft release to public;
- publish to mooncakes;
- upload or publish the Bilibili Toy and video.

Before starting, confirm:

- the release PR is merged into `main`;
- `main` CI and Pages are passing;
- `moon.mod` has `version = "0.2.0"`;
- `package.json` and `package-lock.json` have version `0.2.0`;
- `CHANGELOG.md` still says `0.2.0 - Unreleased`;
- no `v0.2.0` tag or GitHub release exists;
- the owner account has permission to publish under the `moui-mbt` mooncakes
  namespace, or the naming decision has been resolved;
- the Bilibili submission note and Toy upload decision are still current.

### Check the repository state

```sh
git fetch origin --prune
git switch main
git pull --ff-only
git rev-parse HEAD
git rev-parse origin/main

git ls-remote --tags origin
gh release view v0.2.0 --repo moui-mbt/mo_creative
moon whoami
moon view moui-mbt/mo_creative
```

`gh release view` and `moon view` should report that the release or module is not
present before the first publication. A non-zero exit is expected for an absent
release; investigate before continuing if either command returns existing
`0.2.0` data.

## Tag and version rules

- The release tag is `v0.2.0`, with a leading `v`.
- The module version is `0.2.0`, without the leading `v`.
- Use an annotated tag, not a lightweight tag.
- The tag must point at the reviewed commit on `main`.
- Do not reuse or move a tag after it has been published.
- The workflow rejects a tag/version mismatch and a non-annotated tag.

```sh
git tag -a v0.2.0 -m "Mo Creative 0.2.0"
git push origin v0.2.0
```

These commands are owner actions and are not part of the pull request. Do not
run them while preparing or reviewing the release-readiness PR.

## Preflight verification

Run the full local gate from a clean checkout at the exact release commit. The
minimum is:

```sh
moon fmt --check
moon check
moon doc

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
  examples/video_player/sketch
do
  moon test "$pkg" --target native
  moon test "$pkg" --target wasm-gc
done

npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npx playwright install chromium
npm run smoke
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

`node scripts/package-all-toys.mjs` builds and validates ten packages:

| Toy | Zip |
|---|---|
| Generative Orbit | `artifacts/generative-orbit-toy.zip` |
| Particle Type | `artifacts/particle-type-toy.zip` |
| Moon Runner | `artifacts/moon-runner-toy.zip` |
| Star Merge | `artifacts/star-merge-toy.zip` |
| Meteor Break | `artifacts/meteor-break-toy.zip` |
| Moon Snake | `artifacts/moon-snake-toy.zip` |
| Host Frame Player | `artifacts/frame-player-toy.zip` |
| Video Player | `artifacts/video-player-toy.zip` |
| Image Playground | `artifacts/image-playground-toy.zip` |
| Typography Playground | `artifacts/typography-playground-toy.zip` |

Each package must contain `index.html` at the zip root and use relative paths.
The packagers reject external runtime dependencies, iframes, source maps,
forbidden files, non-whitelisted extensions, an entry over 1 MiB, or a package
over 50 MiB. The JSON reports in `artifacts/*-package.json` include the size and
SHA-256 for each zip.

The release workflow regenerates a `SHA256SUMS` file for the ten zips. Do not
hand-edit it.

## Showcase and Pages verification

Build and smoke the static site from the release commit:

```sh
node scripts/build-showcase.mjs
npm run smoke
```

The build stages the ten entries under `_site/sketches/`, `_site/demos/`, and
`_site/games/`, writes `_site/games.json`, and validates relative assets. The
smoke test reads the manifest and checks the index, all ten entries, canvas
dimensions, non-blank pixels, page errors, and failed requests. It also checks
the frame player's host-frame label, playback control, and export capability
detection, plus the video player's `readyState`, playback progress, seek, loop,
and export controls, and the image playground's decoded upload, filter controls,
pixel changes, and PNG export capability. The typography playground check
verifies that host Canvas2D `measureText` metrics reached MoonBit, that text,
font size, and alignment changes alter the canvas, that empty text has an
explicit zero-layout state, and that PNG export is present.

Then verify the production Pages deployment:

```sh
curl -fsSI https://moui-mbt.github.io/mo_creative/
```

Open the live showcase in a browser and check the ten entries and the README
gallery. Pages reflects the latest successful `main` deployment, not a tag. A
green local build and a successful Pages workflow do not prove Bilibili upload
or review.

Do not run `npm run smoke:screenshots` during release verification unless the
release intentionally updates the committed images. It rewrites
`docs/images/*.png`.

## Create the draft GitHub release

Create the release as a draft after the tag exists. `--verify-tag` prevents the
command from creating a tag automatically.

```sh
gh release create v0.2.0 \
  --repo moui-mbt/mo_creative \
  --draft \
  --verify-tag \
  --title "Mo Creative 0.2.0" \
  --notes-file /tmp/mo-creative-0.2.0-notes.md
```

Prepare the notes file from `CHANGELOG.md`; keep the release notes accurate
about the P0.1/P0.2 history and the breaking changes. The owner reviews the
draft before publishing.

## Run the asset workflow

The workflow is `.github/workflows/release.yml`. It is `workflow_dispatch` only
and expects:

- `tag`: `v0.2.0`
- `version`: `0.2.0`

The workflow:

1. checks out the exact annotated tag;
2. checks that the tag, `moon.mod`, `package.json`, and `package-lock.json`
   versions agree;
3. runs formatting, checks, tests, `moon doc`, Toy packaging, showcase build,
   and browser smoke;
4. uploads the ten Toy zips, package reports, and `SHA256SUMS` as a workflow
   artifact;
5. verifies that the GitHub release for the tag exists and is still a draft;
6. uploads the assets to that draft with `gh release upload`.

Dispatch it from the GitHub Actions UI or with:

```sh
gh workflow run release.yml \
  --repo moui-mbt/mo_creative \
  --ref main \
  -f tag=v0.2.0 \
  -f version=0.2.0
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
gh release view v0.2.0 \
  --repo moui-mbt/mo_creative \
  --json isDraft,tagName,url,assets
```

Confirm:

- `isDraft` is `true`;
- `tagName` is `v0.2.0`;
- all ten Toy zips are attached;
- `SHA256SUMS` is attached;
- the package reports match the workflow artifact and local files.

The package reports are uploaded as workflow evidence, not necessarily as
public release assets. The release asset set is the ten zips plus
`SHA256SUMS`.

## Publish the GitHub release

The owner reviews the draft in the GitHub UI. If it is correct, use the
**Publish release** action. This is the human confirmation step; the workflow
never publishes the release.

After publishing:

- confirm the release is public and points to `v0.2.0`;
- download one asset from the release and verify its SHA-256 against
  `SHA256SUMS`;
- confirm the tag and release are still the only `0.2.0` artifacts.

## Publish to mooncakes

mooncakes publication is separate from the GitHub release and is never done by
the release workflow.

### Prerequisites

- The authenticated mooncakes account must be allowed to publish under
  `moui-mbt/mo_creative`.
- `moon.mod` must contain the correct `name`, `version`, `readme`, `license`,
  `repository`, and description metadata.
- `0.2.0` must not already exist in the registry.
- The dry run must package and check the module successfully.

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
release. Inspect the packaged zip under `_build/publish/` and the command
output. If it reports a warning that blocks a clean release, fix the metadata or
documentation before publishing.

Only the owner runs `moon publish`. Do not run it from a pull request, CI job,
or the release workflow. After publication, verify the registry entry and
version:

```sh
moon view moui-mbt/mo_creative
```

Do not republish the same version. If the release must change, use a new patch
version and restart the preflight process.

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
gh release delete v0.2.0 --repo moui-mbt/mo_creative --yes
git push origin :refs/tags/v0.2.0
```

Do not move a tag after a public release exists. Use a new patch version for
corrections instead.

### Registry duplicate or failed publication

Registry versions are immutable. If `0.2.0` already exists, do not overwrite it.
Use a new patch version, update the changelog and migration notes as needed, and
run the full preflight again. If authentication or ownership fails, stop and
escalate to the owner; do not publish under a different account.

### Published release is wrong

Do not silently delete or recreate a public release. The owner decides whether
to edit the release notes, publish a corrected patch release, or mark something
as withdrawn, while preserving the original tag history.

## Post-release updates

Only after the owner has completed the release:

- replace `0.2.0 - Unreleased` in `CHANGELOG.md` with the actual release date;
- update [`install.md`](install.md) and the README release-status note so
  `moon add moui-mbt/mo_creative@0.2.0` is presented as available;
- add the GitHub release link where appropriate;
- leave the tag, release, and registry versions immutable.

Bilibili remains separate:

- upload `artifacts/moon-runner-toy.zip` using
  [`bilibili-s2-submission.md`](bilibili-s2-submission.md);
- open the Bilibili preview and verify controls and mobile layout;
- record the preview URL, upload time, and SHA-256;
- publish the video only after the owner confirms exclusivity requirements.

Do not claim Bilibili upload, review, or video publication from this
repository's CI or GitHub release evidence.

## Release checklist

- [ ] Owner approved the release and version.
- [ ] `main` CI and Pages are green.
- [ ] `moon.mod`, `package.json`, and `package-lock.json` are `0.2.0`.
- [ ] No existing tag, release, or registry version.
- [ ] Full local gate passed, including `moon doc` and browser smoke.
- [ ] Release workflow linted with pinned actionlint.
- [ ] Annotated tag created and pushed by the owner.
- [ ] Draft GitHub release created with `--verify-tag`.
- [ ] Release workflow run and all assets/checksums verified.
- [ ] Owner published the GitHub release.
- [ ] Owner confirmed mooncakes namespace and ran the publish dry run.
- [ ] Owner published to mooncakes, if still in scope.
- [ ] Bilibili Toy upload and video remain explicitly owner decisions.
