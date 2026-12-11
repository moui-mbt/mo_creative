# Roadmap

This is a planning snapshot, not a promise of a schedule. Priorities and scope
can change after owner review, user feedback, platform constraints, or new
MoonBit capabilities. No dates are promised.

## Completed

### P0.1: Creative product surface

- Two non-game creative sketches: Generative Orbit and Particle Type.
- p5 unit tests, including color, paths, transforms, lifecycle, and recorder
  behavior.
- Playwright browser smoke coverage for the showcase and all six entries.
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

### P2: Host frame, video, and export

- Define a host-side frame source for video-like input.
- Support frame upload or `draw_image`-style presentation without putting a
  video decoder in the core.
- Explore deterministic frame capture and export, including browser-hosted
  export.
- Keep any video pipeline opt-in and outside the root simulation API.

### Image loading and pixel API

- Move beyond the current `Image` handle (`new`, `copy`, `width`, `height`).
- Add image loading at the host boundary and a pixel-access design that works
  across native and browser targets.
- Add filter behavior only when there is a clear API, tests, and a host
  contract.

### Audio and assets

- Define host-provided audio and resource loading contracts.
- Add deterministic asset fixtures and browser/native test coverage.
- Keep audio optional so the kit remains renderer-neutral.

### Performance and soak

- Add repeatable long-run tests for particle systems, cameras, and game loops.
- Measure allocation and frame-pacing behavior on supported targets.
- Publish evidence rather than claiming a performance budget without tests.

### Accessibility

- Audit showcase keyboard navigation, focus order, contrast, reduced-motion
  behavior, and mobile touch affordances.
- Document accessible Toy controls and test the useful subset in browser smoke.
- Avoid claiming full accessibility compliance without a real audit.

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
