# Roadmap

This is a planning snapshot, not a promise of a schedule. Priorities and scope
can change after owner review, user feedback, platform constraints, or new
MoonBit capabilities. No dates are promised.

## Completed

### P0.1: Creative product surface

- Two non-game creative sketches: Generative Orbit and Particle Type.
- p5 unit tests, including color, paths, transforms, lifecycle, and recorder
  behavior.
- Playwright browser smoke coverage for the showcase and all seven entries.
- Cross-platform CI on Ubuntu, macOS, and Windows.
- README screenshots, showcase entries, Toy packaging, and browser evidence.

### P0.2: Generic creative core

- Removed Moon Runner-specific rules from the root package.
- Introduced the generic creative core: geometry, math, camera, fixed step, RNG,
  particles, and portable input events.
- Split Moon Runner into `examples/moon_runner/game/` and
  `examples/moon_runner/sketch/`.
- Reduced `sketch/` to the host-facing fixed-step `FrameClock`.
- Raised the module version to `0.2.0` and added the migration guide.

### P2.1: Host frames, real image pixels, and export

- Replaced the placeholder `Image` handle with a CPU-backed RGBA8 pixel
  container: validated construction, pixel reads/writes, independent copies,
  and real `Surface.draw_image` content.
- Added `examples/frame_player`, where the browser host generates every frame
  and MoonBit draws it through `p5.Image`; there is no built-in decoder.
- Added reusable browser PNG snapshot and WebM recording helpers, with explicit
  capability detection and unsupported-browser messaging.
- Added the seventh showcase entry, manifest category, native/wasm-gc tests,
  browser smoke coverage, screenshots, and [`video.md`](video.md).

### P2.2: Performance and accessibility quality gates

- Added the Playwright performance smoke for all seven entries, with frame
  interval statistics and 600-frame sustained runs for Particle Type and Host
  Frame Player.
- Added forced-GC heap sampling where Chromium exposes it, plus explicit
  unavailable-memory reporting instead of fabricated measurements.
- Added deterministic particle, image-boundary, and recorder soak coverage in
  the root package and `p5/`, run under native and wasm-gc.
- Added landmarks, one page heading, skip links, canvas names and descriptions,
  keyboard paths, visible focus styles, and reduced-motion handling across the
  seven showcase pages.
- Added the axe serious/critical gate and structural accessibility assertions,
  with `artifacts/a11y-smoke.json` uploaded by CI.
- Documented the methodology and limits in [`performance.md`](performance.md)
  and [`accessibility.md`](accessibility.md).

### P3.1: Browser `<video>` decode and export

- Added `examples/video_player`: a hidden, muted, inline, looping `<video>`
  element decodes a committed VP9 WebM while MoonBit receives only RGBA frames
  through the existing `p5.Image` + `Surface.draw_image` path.
- Added play/pause, seek, loop, autoplay-blocked, reduced-motion, codec/load
  failure, PNG snapshot, and WebM recording behavior, with no MoonBit decoder or
  file access.
- Added a self-generated 480×270 VP9 WebM asset, a reproducible FFmpeg generator,
  and explicit provenance/codec/hosting documentation in
  [`video.md`](video.md).
- Added the eighth showcase entry under `_site/demos/video-player/` without
  changing the existing seven URLs; manifest, Toy packaging, screenshots, and
  README gallery now cover all eight entries.
- Browser smoke, performance, and accessibility checks read the dynamic manifest,
  assert the eight-entry URL contract, and cover the video source, playback,
  seek, loop, controls, focus, export, and reduced-motion behavior.

## Next

### P1: Publish 0.2.0 — owner action pending

The release-readiness work includes the changelog, release runbook, manual
release workflow for draft assets, install guidance, compatibility policy, and
community files. The remaining actions require the owner:

- create and push the annotated `v0.2.0` tag;
- create the draft GitHub release and run the manual asset workflow;
- review and publish the GitHub release;
- confirm mooncakes namespace access, run the publish dry run, and publish;
- upload the Bilibili Toy and publish its video if that channel is still in
  scope.

Until those actions happen, `0.2.0` remains unreleased and is not available on
mooncakes.

## Later

These items are candidates, not commitments. Their order is indicative.

### Remaining host work

- Add host image file loading (`loadImage`) and a native export design, with a
  clear contract, fixtures, and tests.
- Add image filters, text metrics, and a host resource-loading contract.
- Add native export design and dedicated H.264/other-container fixtures only if
  owner review decides the asset-size and browser-support tradeoff is worth it.
- Keep video decoding optional and outside the root simulation API; MoonBit
  still has no built-in decoder, player, audio, or native encoder.

### Audio and assets

- Define host-provided audio and resource loading contracts.
- Add deterministic asset fixtures and browser/native test coverage.
- Keep audio optional so the kit remains renderer-neutral.

### Community growth

- Maintain the issue and pull-request templates, contributing guide, code of
  conduct, compatibility policy, and release notes.
- Add focused good-first-issue work once the project has maintainers available
  to review it.
- Grow documentation around reusable sketches and host integration.

## How priorities are decided

Owner decisions, contributor interest, platform constraints, and testability
determine what moves next. A roadmap item is not a compatibility promise and
does not reserve an API shape. Breaking changes still follow
[`docs/compatibility.md`](compatibility.md).
