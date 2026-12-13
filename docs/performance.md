# Performance and soak quality gates

This page documents the repeatable performance checks for the thirteen showcase
entries and the deterministic native/wasm-gc soak checks for the reusable core.
The checks are regression gates, not a claim that every device or host reaches a
particular frame rate.

## Browser performance smoke

`scripts/perf-smoke.mjs` builds no data of its own: it reads the built
`_site/games.json`, serves `_site/` from a local static server, and opens every
entry in headless Chromium with Playwright at 1280×720, device scale factor 1,
and normal (non-reduced) motion.

For each entry the script:

1. waits for the page's `data-state-key` to become `running`;
2. records `requestAnimationFrame` timestamps for 45 warmup frames, then discards
   them;
3. records 120 measured frame intervals and reports average FPS, p50, p95, and
   the longest interval;
4. for `frame-player` and `particle-type`, runs an additional 600 target frames
   as a short sustained soak;
5. for `image-playground`, cycles Invert, Threshold, Blur, and Grayscale at
   about 120 ms intervals during the measured run, so filter switching and
   redraw are included in the frame statistics;
6. for `typography-playground`, cycles text, font size, alignment, and letter
   spacing at about 120 ms intervals during the measured run, so host
   `measureText`, MoonBit relayout, and redraw are included in the statistics;
7. for `audio-reactive-visualizer`, measures the running synthetic fallback
   animation without opening an `AudioContext`, so the result covers the
   MoonBit update/draw path plus the feature-packet ABI but not sound output;
8. records page errors and failed requests;
9. takes a forced-GC heap sample before and after the sustained run through the
   Chromium DevTools Protocol (`HeapProfiler.collectGarbage` followed by
   `Runtime.getHeapUsage`), and records `performance.memory` when Chromium
   exposes it.

The measured FPS is derived from the observed rAF interval, not from a
wall-clock FPS counter. Intervals are sorted before the nearest-rank p50 and p95
calculation. `maxFrameMs` is the longest observed interval, so it catches a
single visible stall even when the average is acceptable.

## CI floor

The following values are the blocking floor in `scripts/perf-smoke.mjs`. A
violation exits non-zero and fails the browser job. The values are intentionally
looser than a desktop animation target because CI runners are headless,
shared, and occasionally noisy.

| Gate | CI floor |
| --- | ---: |
| Entry loads and has no page errors or failed requests | required |
| Average FPS | ≥ 20 |
| p95 frame interval | ≤ 100 ms |
| Longest frame interval | ≤ 500 ms |
| Sustained JS heap growth (`frame-player`, `particle-type`) | ≤ 24 MiB |

The heap figure is the change in the post-GC JavaScript heap between the start
and end of the 600-frame run. It is not wasm linear memory, native allocation,
GPU memory, or device memory. A browser that does not expose
`performance.memory` is recorded as unavailable rather than being given
invented data; the CDP heap sample remains the primary source.

## Local 60 FPS target

The CI floor is not the product target. On a local 60 Hz desktop, the seven
game/sketch entries should normally run near 60 FPS with p95 interval near one
display interval. A reasonable local regression target is average FPS near 60
and p95 below roughly two display intervals (33.3 ms), but this target is not
used as a pass/fail condition because it is display- and runner-dependent.

`frame-player` intentionally uploads host-generated frames at about 30 FPS
(`FRAME_INTERVAL_MS = 1000 / 30`). `video-player` uploads decoded video frames
from `requestVideoFrameCallback`, with a 30 FPS rAF fallback, so it also follows
the source video cadence. Their local target is that cadence, not 60 FPS for
every rAF callback. `image-playground` has no fixed source cadence; its local
target is normal rAF, but headless Chromium measured about 30 FPS while cycling
filters, so its gate is the same CI floor rather than a 60 FPS target.
`typography-playground` also runs on normal rAF and remained near 60 FPS while
cycling text and font parameters in the reference run. `audio-reactive-visualizer`
runs on normal rAF with the synthetic fallback; enabling Web Audio is a separate
user gesture and is not part of the performance gate.

### Reference baseline

The following is a local reference run on 2026-12-12, not a cross-device
guarantee. The complete machine-readable result is
`artifacts/perf-smoke.json`; CI produces its own artifact on each run.

| Entry | Measured intervals | Average FPS | p50 | p95 | Longest |
| --- | ---: | ---: | ---: | ---: | ---: |
| Moon Runner | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Star Merge | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Meteor Break | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Moon Snake | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Platformer Lab | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Generative Orbit | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| Particle Type (600-frame soak) | 600 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |
| P5 Playground | 120 | 60.00 | 16.7 ms | 16.7 ms | 16.8 ms |
| Host Frame Player (600-frame soak) | 600 | 38.02 | 33.3 ms | 33.4 ms | 33.5 ms |
| Video Player | 120 | 37.31 | 33.3 ms | 33.4 ms | 33.4 ms |
| Image Playground (33 filter switches) | 120 | 28.57 | 33.3 ms | 50.0 ms | 66.7 ms |
| Typography Playground (16 text/size/alignment cycles) | 120 | 60.01 | 16.7 ms | 16.7 ms | 16.8 ms |
| Audio Reactive Visualizer (synthetic fallback) | 120 | 60.00 | 16.7 ms | 16.8 ms | 16.8 ms |

The two sustained entries showed 6,504 B for Particle Type and 80,248 B for
Host Frame Player of JS heap change in that reference run, well below the 24 MiB
CI floor. P5 Playground measured 5,400 B, Video Player 2,728 B, Image Playground
-16,416 B, and Typography Playground 19,352 B over their 120-frame runs; Audio
Reactive Visualizer measured 3,392 B; Platformer Lab measured -5,732 B. Heap
values vary between runs and should be read from the artifact rather than
treated as a fixed benchmark.

### Running it locally

```sh
npm ci
node scripts/build-showcase.mjs
npm run perf
```

The script writes `artifacts/perf-smoke.json`. It exits non-zero for a threshold
failure, a page error, or a failed request. In CI the report is uploaded with
the browser quality evidence.

Common sources of variance include headless Chromium startup, runner CPU
contention, display refresh behavior, forced-GC timing, the 30 FPS host cadence
of `frame-player`, the image filter-cycle timer, and thermal/background
throttling. The typography parameter-cycle timer also contributes input/relayout
work that is not present in a static text frame. Treat the CI artifact as the
authoritative run for the commit that produced it.

## Native and wasm-gc soak

The soak tests are deterministic and avoid wall-clock pass/fail assertions so
they remain useful on slow runners.

| Area | Coverage | Location |
| --- | --- | --- |
| Particle system | 100,000 deterministic updates; repeated emit/death cycles; live count stays bounded; sampled positions remain finite; final long update clears the pool | `soak_test.mbt` |
| Image | 2,000 `from_rgba`/`copy`/`to_rgba`/`set_pixel` churn cycles; copy independence and pixel round trips; 4096×4096 exactly at the 64 MiB limit; 4097×4096 rejected as oversize; exact-limit `from_rgba` length validation | `p5/soak_test.mbt` |
| Recorder | 100,000 recorded commands in ten batches; repeated `take`/reset; no stale snapshot or unbounded batch growth | `p5/soak_test.mbt` |

Run the same checks under both supported test targets:

```sh
moon test --target native
moon test p5 --target native
moon test --target wasm-gc
moon test p5 --target wasm-gc
```

The 64 MiB image boundary case deliberately allocates one full-size image only
once rather than copying it in the churn loop, keeping the package tests within
the normal CI budget. The tests assert behavior and bounds, not elapsed time.

### Hot-path microbenchmarks

Two opt-in `moon bench` suites cover the allocation-sensitive paths used by the
showcase:

```sh
moon bench --target native --release particles_bench_test.mbt
moon bench --target native --release p5/image_bench_test.mbt
```

The particle suite keeps 12 and 128 live particles across 1,000 updates. The
image suite measures RGBA export, deep copy, and 8-pixel box blur at
512×384 and 1024×768. These are developer diagnostics for before/after work,
not CI gates; CI continues to use the deterministic soak tests and the browser
frame/memory thresholds above.

### Not covered

- native allocator/RSS behavior, real-device memory pressure, and long-running
  native process residency;
- wasm linear-memory retention or GC behavior beyond the package tests;
- GPU framebuffer growth, driver behavior, or rendering correctness on real
  devices;
- browser sessions much longer than the 600-frame smoke, multiple tabs, device
  sleep/resume, thermal throttling, and network variability;
- CPU sampling and allocation profiling; the JS heap gate is a coarse
  regression signal, not a leak proof.

Future work can add per-entry budgets, longer opt-in soak runs, allocation
profiling, and native memory instrumentation once the host and device matrix is
stable enough to make them useful gates.
