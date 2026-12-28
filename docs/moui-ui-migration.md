# MoUI UI migration checkpoint

> **Status: blocked checkpoint, not Phase 1 completion.** This branch pins the
> MoUI runtime packages under the rc3 toolchain, adds an example-side
> `p5.Surface` adapter, and verifies WebGPU and Canvas2D provider composition.
> It does **not** replace `examples/p5_playground`'s HTML/CSS/JS UI, package a
> MoUI Toy, or provide MoUI app perf/a11y/smoke/ZIP results.

The migration stopped at the smallest verified checkpoint because
`wzzc-dev/moui@0.11.4` and `wzzc-dev/moui_web_renderer@0.11.4` cannot preserve
the p5 `Surface` contract or the entry semantics without upstream changes.
Those gaps are listed below with source locations. Shipping the vertical slice
with diagnostics in place would silently change the Shapes text, clipping,
stroke, image timing, smoothing, blend, focus, and semantic DOM contracts.

## Dependency and toolchain checkpoint

Direct `moon.mod` dependency diff:

```diff
 description = "..."
+
+import {
+  "wzzc-dev/moui@0.11.4",
+  "wzzc-dev/moui_web_renderer@0.11.4",
+}
```

Both pins are exact versions. The full resolved dependency closure is:

```text
moui-mbt/mo_creative@0.1.4
├─ wzzc-dev/moui@0.11.4
│  ├─ Milky2018/moon_accesskit@0.4.2 -> moonbitlang/x@0.5.6
│  ├─ Milky2018/moon_zeno@0.1.5
│  ├─ Milky2018/svg@0.6.0 -> Milky2018/css@0.6.0, Milky2018/xml@0.6.0
│  ├─ moonbitlang/async@0.22.5
│  ├─ moonbitlang/x@0.5.6
│  └─ wzzc-dev/window@0.5.4-0.2.13 -> wzzc-dev/windowing@0.1.2
└─ wzzc-dev/moui_web_renderer@0.11.4 -> wzzc-dev/moui@0.11.4
```

`moon_accesskit@0.4.2` requests `moonbitlang/x@0.5.5`; the workspace resolves
it to `moonbitlang/x@0.5.6`, which is also a direct MoUI dependency.

Validation used `/tmp/moon-latest/bin`:

- `moon 0.1.20261218 (6ec65ea 2026-12-18)`
- `moonc v1.0.0-rc3+59b6157b9 (2026-12-22)`
- `moonrun 0.1.20261218 (6ec65ea 2026-12-18)`

Root `package.json` removes `"type": "module"` so the rc3 native prebuild can
execute the upstream CommonJS script
`.mooncakes/wzzc-dev/window/build.js` (`require("fs")` at line 1). With a root
`"type": "module"`, Node classifies that `.js` dependency script as ESM.
Removing the field makes repository scripts without `"type": "module"` typeless;
Node emits `MODULE_TYPELESS_PACKAGE_JSON` while reparsing
`examples/creative_canvas/asset-loader.js` as ESM during showcase builds. The
build passes, but this tooling behavior is a compatibility-relevant change.

## Example-side `p5.Surface` adapter

`examples/moui_host` is a reusable example-side package, not a change to `p5/`.
The p5 core remains renderer-neutral and draw-only; no p5 import or public
symbol changed.

- `examples/moui_host/moui_surface.mbt:451-789` implements all 17 methods of
  `p5/surface.mbt:10-53`: `set_transform`, `save`, `restore`, `fill_path`,
  `stroke_path`, `fill_rect`, `fill_rounded_rect`, `stroke_rounded_rect`,
  `clear_rect`, `draw_image`, `clip_path`, `clip_end`, `fill_text`,
  `measure_width`, `text_metrics`, `set_blend_mode`, and `set_smoothing`.
- The host API is `MoUISurface::new`, `bind_frame(@common.PaintContext)`,
  `bind_text_system(@core.TextSystem)`, `set_frame_bounds`, `commands`,
  `command_count`, `diagnostics`, and `clear_diagnostics`.
- `emit_paint` wraps non-identity transforms in `PushTransform`/`PopTransform`,
  wraps non-default blends in an offscreen `PushLayer`/`PopLayer`, and records
  every draw as `@core.DrawCommand` data. It does not rasterize or touch p5
  state.
- `save`/`restore` preserve transform, blend, smoothing, and clip depth.
  `restore` emits balancing `PopClip` commands for clips opened after the save.
- Paths map all `p5.PathCmd` verbs to `@core.PathVerb`. Stroke cap/join values
  are forwarded, but current MoUI tessellation ignores them, so the adapter
  emits explicit diagnostics rather than claiming equivalence.
- Rounded rectangles sanitize finite geometry, clamp radius and width to
  non-negative values, and map colors from p5's 0–255 channels to MoUI 0–1.
- `clear_rect` always emits MoUI's whole-frame `Clear`; a scoped clear emits
  `clear_rect_scoped_web_limitation`. This is a real adapter limitation, not
  equivalent partial clearing.
- `draw_image` applies p5 tint to a copy, clamps opacity, and passes a PNG data
  URL (`@core.RgbaBuffer::to_png_bytes` + base64) to `DrawImage`. Invalid
  buffers emit `image_buffer_rejected`; accepted images emit
  `image_source_async_loading` because browser providers load via `Image()`.
- `clip_path` transforms the path's bounding rectangle and passes `PushClip`;
  it emits `clip_path_web_bounds_only` because WebGPU and Canvas2D do not
  execute arbitrary path clips.
- `fill_text` measures width and `"Mg"` metrics through the bound
  `TextSystem`, maps horizontal alignment and vertical anchor values, and
  emits `text_stroke_ignored_by_moui_web` whenever outline text is requested.
  Its current baseline frame conversion uses
  `max((height + size * 0.72) / 2, size)`; this heuristic needs browser
  validation and must not be documented as glyph-exact layout.
- `measure_width` and `text_metrics` call the bound MoUI/WebGPU `TextSystem`.
  If none is bound, they explicitly fall back to `TextSystem::fallback()` and
  record `measure_width_fallback` / `text_metrics_fallback`. The fallback is
  never silent. A real app must bind the provider's `TextSystem`
  (`WebGpuWasmRenderer::text_system` or `Canvas2DRenderer::text_system`);
  upstream host measurement exists at
  `moui_web_renderer/adapter.mbt:220`, `adapter_text_image_host.mbt:2-45`,
  `pkg.generated.mbti:152`, and `canvas2d_runtime.js:933`.
- `set_blend_mode` maps all 13 p5 modes. Multiply, Screen, Overlay, Darken, and
  Lighten have special WebGPU handling; Add, Difference, Exclusion, HardLight,
  SoftLight, Dodge, and Burn record
  `blend_mode_webgpu_alpha_fallback`.
- `set_smoothing` records state but emits
  `smoothing_unsupported_by_moui_draw_commands`; MoUI draw commands have no
  smoothing field and Canvas2D hard-codes smoothing on/high quality.

`examples/moui_host/moui_surface_test.mbt` contains 13 tests. Together they
exercise every trait method, transform/blend/clip save-restore, path verbs,
stroke sanitization and diagnostics, full-frame versus scoped clears, PNG data
URLs with baked tint/opacity, clipped bounds and balanced pops, custom and
fallback text metrics, all blend modes/diagnostics, smoothing diagnostics,
non-finite input sanitization, and frame-context reset. The package passes
13/13 on native and wasm-gc.

## Provider composition evidence

`examples/_moui_probe` is a separate 960×540 wasm-gc TEA composition probe. It
draws one solid `(0.1, 0.2, 0.3)` rectangle and exports the standard web event
bridge. It is provider evidence only; it is not the p5 app or a perf result.
Wasm artifact:

- `_build/wasm-gc/release/build/examples/_moui_probe/_moui_probe.wasm`
- 735,020 B, SHA-256
  `b0ba0017416c92f7e42be52347a3ea0e1ec012561bfc1524fdfbde36efe1a491`
- exports `_start`, `web_dispatch_event`, `web_dispatch_pointer_input`,
  `web_dispatch_route`, and `web_dispatch_semantics_action`

Recorded browser probe evidence:

| Case | Launch/provider | Observed result |
|---|---|---|
| Forced Canvas2D (`canvas.json`) | `--no-sandbox`, `?provider=canvas` | Status reaches `MoonBit app started.`; canvas `moonbit-window-web-1`, 960×540, 2D context; pixel `[26,51,77,255]`; screenshot 2,672 B SHA-256 `cf849d703abdb1079c13d1a64b80d772d79e287904d61b8c3ba3794661e4888b`; no console/page errors |
| Automatic fallback (`auto-fallback.json`) | `--no-sandbox` | `WebGPU initialization failed: No WebGPU adapter available.`, then `WebGPU unavailable; switching to Canvas2D renderer.`; 2D pixel `[26,51,77,255]`; one `No available adapters.` console warning; no page errors |
| WebGPU standard (`webgpu-standard.json`) | `--no-sandbox --enable-unsafe-webgpu --enable-features=Vulkan --use-angle=swiftshader` | `WebGPU ready.`, `MoonBit app started.`, `present_frame frame=1`; 960×540 WebGPU canvas, 2D context absent; no errors. Headless screenshot is transparent `[0,0,0,0]` (2,668 B SHA-256 `92a3448f208eaaff4f5cdbf08c4d597f02fe376c1c176bbc539146b21d448690`) |
| WebGPU readback (`webgpu-readback.json`) | Same Vulkan/SwiftShader launch with temporary `COPY_SRC` usage instrumentation (`usage=21`) | `canvasTextureCaptured=true`, `queueSubmitHooked=true`; center/top-left/bottom-right readback all `[26,51,76,255]`; `present_frame frame=1`; no console/page errors |
| Raw WebGPU control (`raw-webgpu.json`) | Same Vulkan/SwiftShader launch | Offscreen/canvas texture pixels `[26,51,77,255]`, no uncaptured errors or lost device |

The WebGPU screenshot is transparent under headless SwiftShader, so rendering
proof comes from the instrumented canvas-texture readback and raw WebGPU
control, not from the screenshot. A launch with only `--enable-unsafe-webgpu`
and no Vulkan/SwiftShader flags failed device creation and is not stable
WebGPU evidence. Browser provider selection remains WebGPU-primary with
Canvas2D fallback; no MoUI app perf numbers have been measured.

## Upstream and adapter blockers

Source paths below refer to the exact registry packages unpacked under
`.mooncakes/wzzc-dev/` on 2026-12-28.

1. **Text stroke is dropped by the web provider.**
   `moui/core/paint.mbt:641-651` defines `TextRun::stroke_color` and
   `stroke_width`, but `moui_web_renderer/adapter_host_calls.mbt:165-186` omits
   both from `host_draw_text`, and
   `moui_web_renderer/adapter_host_imports.mbt:297-315` has no stroke inputs.
   `examples/p5_playground/sketch/shapes.mbt:170-175` requires stroke-only
   orange `"outlined"` text; Shapes and Introduction also use stroked text.
   Migrating without a provider fix would visibly lose outlined copy.
2. **Path clips collapse to bounding rectangles.**
   `moui_web_renderer/adapter_host_calls.mbt:26` maps `PushPathClip` to
   `PushClip(webgpu_path_clip_bounds(spec))`; lines 365-372 state WebGPU has no
   path-clip primitive. `canvas2d_runtime.js:1379-1399` only applies a
   rectangle clip. Non-rectangular clips would become rectangular bounds.
3. **Stroke cap/join fields are not consumed.**
   `moui/core/paint.mbt:279-304,809-818` accepts cap/join, but
   `moui/render/common/advanced_execution.mbt:171-176,250-330,437-460` tessellates
   with butt-style line geometry and never reads cap/join. The p5 adapter can
   forward values, but rendered outlines are not equivalent.
4. **Image resources load asynchronously with a placeholder first frame.**
   `moui_web_renderer/runtime.js:1965-2058,2184-2222,2865-2907` creates
   `new Image()` and emits `image_placeholder_frame` until ready;
   `canvas2d_runtime.js:686-734` has the same asynchronous pattern. PNG/data
   URLs are supported, but an equivalent p5 draw is not guaranteed on the
   first frame. The p5 badge must wait for readiness or use a synchronous
   upload path.
5. **Smoothing cannot be represented.**
   `moui/core/paint.mbt:317-346` has no `DrawCommand` smoothing field, while
   `canvas2d_runtime.js:974-975,1473-1474,1534` sets
   `imageSmoothingEnabled=true` and quality `high`. `set_smoothing(false)` cannot
   preserve p5 behavior.
6. **WebGPU blend modes fall back silently to source-over.**
   `moui_web_renderer/runtime.js:946-1002` special-cases only Multiply,
   Screen, Darken, and Lighten; other modes reach `default: alphaBlend()`.
   Overlay has a separate shader pipeline, while Add/Difference/Exclusion/
   HardLight/SoftLight/Dodge/Burn do not preserve p5 blend semantics on
   WebGPU. Canvas2D parity is also untested.
7. **Required entry semantics are not automatically representable.**
   `moui/core/semantics.mbt:434-448` has `SemanticsState.pressed`, but
   `moui/backend/web/accessibility.mbt:3-37,70-108` omits it from `AriaNode`
   and `semantics_to_aria`; `browser_runtime.js:375-430` never sets
   `aria-pressed` or `aria-keyshortcuts`. Status/live regions are available
   (`accessibility.mbt:431`, `browser_runtime.js:415-418`), but the old
   `#demo-status` role/status node, `#main-content` skip-link target,
   `header`/`main`/`footer`, and `.no-break` spans do not appear automatically.
   MoUI creates canvas ids as `moonbit-window-web-N` with `tabIndex=0`
   (`browser_runtime.js:1184-1194`) and uses a separate absolute
   `.moui-semantics-layer` (`:240-274`); semantic updates do not steal focus
   (`:469-470`). Therefore focus order, skip-link behavior, selected state,
   keyshortcuts, and accessible DOM probes require explicit reconstruction and
   verification.
8. **Showcase inline iframe chrome is unavailable on the MoUI web host.**
   `moui/backend/capability_summary.mbt:43-45,80-82` defaults
   `web_view_available=false`; `backend/web/web_host.mbt:91-116` does not
   enable WebView; and `showcase/showcase.js:350-379` creates an inline
   `<iframe>` runner. MoUI Web has no iframe/platform-view overlay plugin, so
   the showcase runner cannot be migrated unchanged.
9. **Minimum runtime payload leaves no realistic whole-entry 1 MiB headroom.**
   The three required registry JS assets total 293,290 B; adding the
   735,020 B probe wasm gives 1,028,310 B, only 20,266 B below 1048576 B even
   before the formal app wasm, HTML/CSS, license notice, and host bridge.
   However, `scripts/build-showcase.mjs:33-34,411-429` applies the 1 MiB limit
   only to `index.html` and applies 50 MiB to the whole entry. Whether “1 MiB
   entry budget” means HTML or whole entry needs an owner decision; no formal
   MoUI entry bundle was produced here.

Adapter-side limitations also require resolution before claiming equivalence:
scoped `clear_rect` collapses to a full-frame clear, and `fill_text`'s baseline
frame mapping currently uses the heuristic documented above.

## Runtime assets, attribution, and packaging status

The smallest complete browser JS asset set needed by `bootMouiWasmGcApp` is:

| Registry path | Bytes | SHA-256 |
|---|---:|---|
| `moui_web_renderer/runtime.js` | 141,752 | `1a5166279b61accf300364cd6dc0cf32b9e6dbb2b7bc25dc008dffccd3fc85ee` |
| `moui_web_renderer/canvas2d_runtime.js` | 67,907 | `2940aad5ae4061b56c4659793af424699735172e90e4f2e91f65f38cbc38b049` |
| `moui/backend/web/browser_runtime.js` | 83,631 | `b7d376e422ba626250d1d6c093c6131f79c18655496cea9c8b552a8d5d3f241c` |

Total JS: **293,290 B**. The asset layout cannot be flattened without rewriting
imports:

- `runtime.js:4-8` imports `../moui/backend/web/browser_runtime.js`.
- `runtime.js:3292` and `runtime.js:3449` dynamically import
  `./canvas2d_runtime.js`.
- `bootMouiWasmGcApp` (`runtime.js:3788-3832`) requires `wasmUrl` and composes
  window/web, provider, MoonBit runtime imports, instantiation, and `_start`.

License attribution source:

- `wzzc-dev/moui@0.11.4` (`moon.mod:18-20`): repository
  `https://github.com/wzzc-dev/MoUI.git`, license `Apache-2.0`.
- `wzzc-dev/moui_web_renderer@0.11.4` (`moon.mod:15-17`): repository
  `https://github.com/wzzc-dev/MoUI.git`, license `Apache-2.0`.
- The registry archives and unpacked `.mooncakes/wzzc-dev/` packages contain no
  standalone `LICENSE` or `NOTICE` file. A future deterministic bundle must
  carry an explicit upstream repository/version/Apache-2.0 attribution notice.

No deterministic MoUI runtime bundle, license notice, updated
`examples/p5_playground/package-toy.mjs`, updated
`scripts/build-showcase.mjs`, MoUI `app.wasm`, `_site` entry, or Toy ZIP was
created. Those remain pending owner decisions and upstream fixes.

## Baseline browser evidence boundary

All browser numbers below come from the existing HTML/CSS/JS entry and shared
Canvas2D host after the dependency/tooling checkpoint. They are **not MoUI
app evidence** and do not satisfy Phase 1's MoUI vertical-slice gates.

- Node/npm: `v26.13.0` / `11.20.0`; `npm ci` passes.
- `node scripts/build-showcase.mjs` passes with the typeless warning:
  `_site` has 129 files and 5,269,479 B; showcase index is 44,224 B.
- `_site/sketches/p5-playground/` is 158,221 B: `index.html` 4,484 B
  (0.428% of the 1 MiB HTML cap), `style.css` 10,424 B, `toy.js` 4,797 B,
  `runtime.js` 61,410 B, `favicon.svg` 303 B, `app.wasm` 76,803 B
  (SHA-256 `bbe124bb832439a716f9fb25b7c7d37420cf3b4f24dcc97b147394a38d091381`).
  If 1 MiB were interpreted as a whole-entry cap, this baseline would be
  15.09% with 890,355 B headroom; the official contract currently limits HTML
  to 1 MiB and the package to 50 MiB.
- `npm run package:toys` twice produced identical sizes/hashes for all 13 ZIPs.
  Baseline `p5-playground-toy.zip` is 52,735 B, SHA-256
  `f9a2508832478e5149b3057bab8f262802d43dbe4543fea4d362e4cd60698c9c`.
  There is no MoUI P5 ZIP.
- `npm run smoke` passes all 13 baseline entries. P5 measured 960×540 logical
  canvas, 900×505.375 CSS pixels, 407 distinct colors, six controls,
  `ready=true`, `demo=0`, `demoCount=4`, selected demo button states correct,
  and state hashes `3863527161 / 1666949799 / 3797661816`. Coarse-pointer and
  mobile overflow gates pass, reduced-motion recovery passes, and page errors
  are empty. This provider is the old shared Canvas2D runtime, not MoUI.
- `npm run perf` passes: P5 averages 60 fps, mean frame 16.666 ms, p50/p95
  16.7 ms, max 16.8 ms across 120 samples; GC heap growth 6,212 B; wasm linear
  memory growth 0 B. Home initial payload is 90,705 B; scrolled posters are
  128,694 B.
- `npm run a11y` passes: P5 axe has 0 violations, no serious/critical, 41
  passes and 1 incomplete; reduced motion is paused with 0 ticks, resumes to
  18 ticks, and pause tick delta is 0; skip link text is `跳到主要内容` targeting
  `#main-content`; focus order is skip link, `#game`, four demos, reset, and
  motion toggle with visible focus.
- `npm run links` passes with 14 pages, 13 local links, 14 GitHub README
  pictures, 14 Mooncakes README images, and 27 poster candidates; no issues.
- `npm run memory` passes after the adapter was updated to rc3 method syntax.
  Native soak peaks are 2,621,440 B, 2,883,584 B, 69,992,448 B, and
  3,932,160 B. Wasm audit covers 13/13 modules, 13 declared and exported
  memories, 0 imported memories, and all one-page-unbounded memories.

An interim `npm run memory` failed because an earlier adapter helper used
legacy `fn helper(self...)` syntax rejected by rc1. Moving helpers to rc3
`fn MoUISurface::helper` syntax fixed the compile failure; the rerun above
passed.

## Contract impacts

- **New external registry dependencies need owner approval before merge.** The
  two direct pins add 9 transitive registry entries and version resolution
  described above. They also require exact rc3-compatible builds and can affect
  future Mooncakes publication/release dependency checks.
- **`package.json` module typing changed.** Removing `"type": "module"` is
  required for rc3 native prebuilding of `wzzc-dev/window/build.js`; repository
  Node tools now get the typeless package warning while ESM `.mjs` entry points
  still pass.
- **Browser provider contract changes if migrated.** WebGPU is primary and
  Canvas2D is the automatic fallback. Results depend on GPU availability and
  browser capability; fallback must be reported explicitly, and WebGPU parity
  for blend modes/text strokes/smoothing is currently incomplete. Probe
  screenshots under headless SwiftShader need texture readback rather than
  pixel screenshots as proof.
- **URL/state/demo/Toy contracts stay unchanged on the branch because the P5
  app was not migrated.** `_site/sketches/p5-playground/`,
  `__p5PlaygroundRunState`, demos 01–04, `1`–`4`/`R`/`N`/Space/wheel,
  click/tap/add-ball, drag/reset/motion, protected copy, and Toy validity
  remain the old baseline. A future MoUI slice must recreate all of them; JS
  may remain a host-only boot/runtime/diagnostics bridge, not DOM control logic.
- **Accessible DOM/semantics change under MoUI.** Canvas id/tabIndex becomes
  `moonbit-window-web-N`/0, and semantics live in a separate overlay with
  `moui-a11y-*` nodes. `aria-pressed`, `aria-keyshortcuts`, skip-link anchor,
  header/main/footer structure, `.no-break` spans, live status text, and focus
  behavior are not drop-in equivalents. The current accessibility smoke cannot
  be reused unchanged; equivalent semantics must be specified and tested.
- **Showcase chrome cannot migrate unchanged.** The inline iframe runner uses
  browser DOM and MoUI Web lacks WebView/iframe overlay availability. Phase 1
  may build the P5 entry behind the same URL, but full showcase UI ownership
  requires an owner-approved WebView/platform-view or retained-DOM-shell
  strategy.
- **Payload budget needs a decision.** Runtime JS alone is 293,290 B, and the
  probe wasm already brings the proven minimum composition to 1,028,310 B.
  Formal P5 assets cannot realistically fit a whole-entry 1 MiB cap, while the
  current script only caps `index.html`. Owner approval is required before
  packaging or changing showcase limits.

## Remaining phases

1. **Unblock provider parity.** Add text-stroke forwarding, real path clipping
   (or mask-based fallback), cap/join tessellation, synchronous/ready-gated
   image upload, smoothing control, complete WebGPU blend semantics, and
   semantics support for pressed state/keyshortcuts/focus/skip-link behavior.
2. **Resolve adapter and packaging contracts.** Fix or document partial clear
   and text baseline mapping, bind provider `TextSystem`, decide the chrome
   WebView/iframe strategy, approve external dependencies and payload limits,
   and define explicit Apache-2.0 attribution for the unchanged relative asset
   layout.
3. **Complete the P5 Playground vertical slice.** Build MoUI TEA header/brand/
   title/copy, 01–04 switcher, reset/motion controls, status/hints, canvas
   description, footer, loading/failure/skip/live/focus semantics, and all four
   sketches through the adapter. Preserve the URL, state key, input behavior,
   protected phrases, image badges, and Toy ABI; add native/wasm-gc model and
   adapter tests.
4. **Complete deterministic packaging and gates.** Bundle the minimal
   attributed JS+wasm assets without committing artifacts, update only P5
   packaging/showcase specifics, prove repeatable ZIP bytes/hashes and entry
   sizes, then update P5 smoke/accessibility probes while retaining perf/link/
   memory coverage and recording the rendered provider.
5. **Migrate the remaining twelve entries and showcase chrome.** Extract
   reusable MoUI view/input/host patterns after P5 proves parity, then migrate
   entries incrementally under unchanged URLs/state contracts. Showcase chrome
   follows only after the WebView/iframe strategy is approved.

## Validation record

Under the rc3 toolchain, all of these passed:

- `moon fmt`, `moon fmt --check`.
- `moon check`: 54 warnings, 0 errors.
- `moon doc`: 27 warnings, 0 errors.
- `moon build --target native --release`: 1 warning, 0 errors.
- `moon build --target wasm-gc --release`: 28 warnings, 0 errors, including
  the P5 baseline Toy wasm and the MoUI probe wasm.
- Root full-module tests: 283/283 native and 289/289 wasm-gc.

The package test matrix passed on native and wasm-gc:

- `p5` 123/123; `sketch` 3/3; `motion` 13/13; `moui_host` 13/13.
- `browser_canvas` 6/6 wasm-gc (the package is wasm-gc-only).
- Example packages on both targets: Moon Runner game 11/11 and sketch 2/2;
  Star Merge 11/11; Meteor Break 13/13; Moon Snake 11/11; Generative Orbit
  4/4; Particle Type 4/4; Frame Player 4/4; Video Player 4/4; Image Playground
  7/7; Typography Playground 6/6; Audio Reactive 6/6; Platformer Lab game 12/12
  and sketch 2/2; P5 Playground sketch 8/8.
- `examples/_moui_probe` is an executable composition probe with no test entry
  (0/0); its browser evidence is separate from MoonBit tests.

No MoUI app test, MoUI vertical-slice build, MoUI browser smoke, MoUI perf,
MoUI accessibility audit, MoUI payload/ZIP determinism, or CI result is claimed
at this checkpoint.
