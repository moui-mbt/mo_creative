# Accessibility quality gate

This page describes the accessibility work and automated checks for the thirteen
showcase entries. It is a scoped engineering report, not a claim of complete
WCAG conformance or equivalent gameplay for every input method.

## Scope

The checks cover the built pages for:

- the showcase home page at desktop, mobile, and short-landscape widths;
- five games: Moon Runner, Star Merge, Meteor Break, Moon Snake, and Platformer
  Lab;
- three p5-style creative sketches: Generative Orbit, Particle Type, P5
  Playground;
- the host frame demo: Host Frame Player;
- the browser video demo: Video Player;
- the host image demo: Image Playground;
- the host text-metrics demo: Typography Playground;
- the host audio-feature demo: Audio Reactive Visualizer.

The source pages are under `examples/*/toy_source/`; the browser checks run
against the packaged showcase in `_site/`, so the shipped assets are what CI
tests.

## Automated browser gate

`scripts/a11y-smoke.mjs` uses Playwright Chromium and the pinned package
`@axe-core/playwright@4.14.1`. For the home page it runs axe at 1280×720,
390×844, and 568×320 and checks landmarks, the single `h1`, skip-link target,
five primary nav links, nine poster links with accessible names, and the titled
hero iframe.
Browser smoke also requires the header brand, five primary nav links, hero
secondary action, frame fullscreen/open links, and card `全屏运行`/`源码` links
to stay at least 44 px high at 390 px.
Browser smoke audits the home at 1280×720, 1440–390 responsive widths, 390×844,
320×667, 568×320, and 844×390. Every visible enabled link, button, input,
select, textarea, or tabbable element must measure at least 24×24, and every
visible text node outside `aria-hidden` decorations and `.sr-only` content must
render at 12 px or larger. The desktop frame `全屏试玩` and `在独立标签页打开`
links carry a 24 px minimum height, while 44 px remains the mobile floor; the
2026-12-21 run measured 50 visible home targets with zero undersized targets or
small text at 1280×720 and both frame links at 24 px.

At 360 px and below, the home navigation uses a 13 px label with tighter
spacing, but keeps every link inside the viewport and at least 44 px high.
Browser smoke also checks a 320×667 viewport: all five links must fit in two
rows, the page must not scroll horizontally, at least 64 px of the guarded hero
demo must remain above the fold, and the iframe must stay inert.

Each poster runner keeps one `<img>` with a descriptive `alt` text inside a
`<picture>` element; the WebP `<source>` declares deferred 640w, 960w, and
1280w candidates, and the PNG `src` remains the fallback when WebP is
unavailable. When a poster nears the viewport, the loader assigns a dynamic
`sizes` value and the responsive `srcset`; browser smoke verifies both paths,
deferred loading, the selected WebP candidate at desktop and mobile DPRs, and
that no PNG poster is fetched alongside it. Link smoke checks all 27 candidate
files and their width descriptors.

The five game entries keep their control hint at a 12 px minimum with at least
1.5 line height and normal wrapping. At 390 px, the Star Merge, Meteor Break,
and Moon Snake hints fit on one line; Moon Runner and Platformer Lab wrap to
two lines beside or above the motion toggle. Browser smoke checks each hint's
font size, line height, scroll width, and the page's horizontal width so
readability fixes cannot introduce clipped or overflowing text.

Every one of the thirteen entries is also checked at 320×667. The page must
not scroll horizontally, the game canvas must stay at least 280×160 with at
least 160 px visible above the fold, every visible input, select, and button
must keep the 44×44 touch-target floor, and the five game hints must stay at 12 px
with at least 1.4 line height and no clipped text.

The stacked Typography Playground card scrolls vertically to 1,297 px at
320×667, 1,254 px at 390×844, and 1,204 px at 568×320 without horizontal
overflow.

Browser smoke's deterministic copy-integrity probes run fresh pages or explicit
viewport passes at 1280×800, 390×844, 320×667, and 844×390 for the home and
every page containing `.no-break` spans. They require normalized `textContent`
to equal the pre-change copy for the three homepage headings, six game/sketch
hints, and P5 keyboard/status lines; every visible `.no-break` span must keep
one client rect, positive width, and fit its container, while the affected
element and document have no horizontal overflow. The gradient hero text keeps
its clipped background and transparent protected span. The 2026-12-22 run
recorded hero line groups `["用 MoonBit，","画一个可交互的","宇宙。"]` at
1280/390/320 and `["用 MoonBit，","画一个可交互的宇宙。"]` at 844×390; runner
title groups `["一次点击，跑进月面尘埃。"]` at 1280/844×390 and
`["一次点击，跑进","月面尘埃。"]` at 390/320; sketches groups
`["不是游戏，也能逐帧生成。"]` at 1280/390/844×390 and
`["不是游戏，","也能逐帧生成。"]` at 320. Every protected phrase measured one
rect and every tested document width equaled its viewport width.

Fresh-page P5 Playground probes click all four demo buttons at each viewport and
require the exact normalized status text, at least one single-line `.no-break`
span per dynamic status, single-line protected phrases in the static keyboard
line, no overflow, and zero page errors. `toy.js` builds status content with
text nodes and `<span class="no-break">` elements through `replaceChildren`
instead of `innerHTML`, so accessible text is unchanged while loading and error
messages remain plain text nodes. The audited dynamic phrases are Shapes
`触发一次粒子爆发`, Flow `滚轮调整速度` and `R 重置`, Bouncing Balls
`点击或空格加球` and `指针`, and Introduction `宿主边界`; the static keyboard
line protects `点击重置粒子`, `滚轮调整速度`, `点击或空格加球`, and
`自动循环播放`.

The Typography Playground's default `#text-input` now uses `rows="4"` so its
13 px/1.4 monospace default text is not clipped at 390×844, 320×667, 1280×800,
or 844×390. The textarea clip gate requires `clientHeight > 0`,
`scrollHeight <= clientHeight + 1`, the intact default text, and no horizontal
or document overflow through fill/apply and restore cycles. The 2026-12-22 run
measured `clientHeight=87`, `scrollHeight=87`, and an 88.75 px rendered height
at all four viewports, with saved input-safety and existing
interaction/export/performance gates passing.

Browser smoke also gates the visible entry chrome, readable labels, and control
targets at 1280×720, a height-limited 1280×560 desktop, 390×844, 320×667,
568×320, and 844×390. Desktop fine-pointer views keep a 24×24 target floor,
while mobile widths, compact layouts, short landscape, and coarse pointers
enforce a 44×44 floor; the video loop checkbox keeps its 24×24 native visual
but is measured through its wrapping `.control-loop` label. A separate
1024×768 coarse-pointer context checks `(pointer: coarse)`, horizontal
overflow, and 44×44 targets on every entry.
Every entry must show a header at least 36 px high with a 24 px favicon mark,
`Mo Creative` brand text at 13 px or larger, the `可玩示例` or `创意示例`
  category subtitle at 12 px or larger, and an unclipped `h1` matching the page
  title at 16 px or larger; the footer must name the entry at 12 px or larger
outside short landscape. Header, stage, and footer widths must align, the
document scroll width must not exceed the viewport, and visible host labels,
status lines, hints, buttons, selects, inputs, textareas, and footers must stay
at least 12 px. The sketch hints now join the game hints
in the 12 px / 1.4-line-height / no-clip gate. Six panel-bearing entries place
`.entry-panel` right of the canvas shell at 861 px and wider and below it at
860 px and narrower with zero overlap and all panel bounds inside `.stage`;
compact landscape viewports (`600–960 px` wide and at most `480 px` tall) keep
the shell and a `280–320 px` panel side by side with a `6 px` gap and top
alignment within 1.5 px, while `568×320` remains stacked. In compact landscape
the shell is sticky at `8 px`, both shell and panel bounds stay inside `.stage`,
and the stage width equals shell width plus panel width plus gap within 1 px.
Game and sketch entries must not add `.entry-panel`. Accessibility smoke
records the visible header, brand, title, footer, and label-font geometry in
`structure.chrome` at 1280×720 and fails if landmarks are screen-reader-only,
the `h1` is clipped or below 16 px, the footer is missing or below 12 px,
header/stage/footer widths misalign, or visible labels fall below 12 px. The
2026-12-21 run measured header 48 px at desktop and 42.7–61.2 px across mobile,
compact, landscape, and wide-landscape views, title 25 px desktop / 18 px mobile
/ 17 px landscape, category subtitle 12 px across all views, minimum label
12 px, zero horizontal overflow, and zero panel overlap across all 13 entries.

P5 Playground's `.demo-index` numbers now join `readableSelectors` in both
`scripts/a11y-smoke.mjs` and `scripts/browser-smoke.mjs`; the 2026-12-22 run
recorded 12 px computed size for all four indices at 1280×800, 390×844,
320×667, and 844×390, `minLabelFont=12`, empty `undersizedLabels`, and the
existing 44×44 mobile / 24×24 fine-pointer target gates passing.

Every visible enabled creative control measured at least 44×44 across 390×844,
320×667, 568×320, 600×360, 667×375, 768×360, 844×390, 900×420, 960×430, and
the 1024×768 coarse-pointer context, while desktop fine-pointer controls stayed
at 24–36 px heights. Browser smoke probes the six panel-bearing entries at
600×360, 667×375, 768×360, 844×390, 900×420, and 960×430 from scroll top 0:
the whole canvas must be visible initially, the panel must start at least 4 px
right of the shell and align within 1.5 px with its top, visible interactive and
styled controls must stay inside the panel without horizontal overflow or
pairwise overlap greater than 0.5 px², and Typography's textarea must keep
`rows="4"` with `scrollHeight <= clientHeight + 1` and no horizontal overflow.
The 2026-12-22 run measured shell widths 298 / 365 / 444.4 / 497.8 / 551.1 /
568.9 px, panel widths 280 / 280 / 280 / 303.8 / 320 / 320 px, 6 px gaps,
zero overlap, header/stage width deltas of 0 px, and sticky `8 px` computed
top; controls counted 5–11 per entry with zero out-of-bounds, overflow, or
overlap pairs, and Typography measured `87/87` client/scroll px at every size
with textarea client widths 238 / 238 / 238 / 262 / 278 / 278 px. After
scrolling to the document bottom, the shell stayed fully visible on all six
entries; at 600×360, 667×375, and 768×360 every entry crossed the sticky
threshold and pinned at y ≈ 8 px, Typography pinned at all six sizes, and
scroll was restored to `window.scrollY = 0` before every later probe. The
568×320 view remained stacked with a 373.3 px panel, and 1280×720,
1280×560, 390×844, and 320×667 kept their desktop or stacked layouts.

Short landscape viewports between 480 and 960 px wide and at most 480 px tall
use a compact two-column hero with a single-row navigation. Browser smoke opens
the home with a coarse pointer at 568×320 and 844×390, requires the guarded demo
to stay side by side with the hero copy and keep at least 120 px above the fold,
and checks that the five nav links remain inside the viewport with 44 px
targets. The 2026-12-19 run measured 130 px and 198 px of visible demo,
respectively.

The live hero demo starts behind a scroll-safe activation guard on coarse
pointers and mobile widths, so swipes scroll the page instead of being captured
by the demo canvas. Activating the guard enables iframe interaction and exposes
a `结束互动` control that restores the guard. While guarded, the iframe is
`inert`, so keyboard users cannot focus content hidden under the overlay;
activation clears `inert` and closing restores it. The guarded iframe also has
no `src` until activation, so the hidden demo does not fetch or animate wasm in
the background. A CSS orbit placeholder keeps the frame visually complete, and
the activation control announces `正在载入互动演示…` while the real iframe
loads. A 12-second timer covers both guarded activation and desktop immediate
loads; if it expires, `aria-busy` is removed and an assertive `role="alert"`
overlay reports `互动演示载入超时` with a focused `重试` button labeled
`重试载入互动演示`, while the guarded iframe remains `inert` and neither
`is-hero-loaded` nor `is-interactive` is set. Retrying increments the retry
count, requests the original hero source with `retry=N`, switches the overlay
to a polite `role="status"` reading `正在载入互动演示…`, sets `aria-busy="true"`,
and restarts the timer. Focus moves to the iframe only after its load event;
guarded recovery restores `点按互动` and normal guarded activation, and a
desktop retry also returns focus to the iframe after load. Closing removes the
source again, clears the timer and overlay, returns focus to the guard, and
resets the retry count and label. Resizing between guarded and desktop modes
also clears timer and error/loading state: desktop entry requests the exact
initial source immediately, while guarded entry unloads the iframe and returns
to idle. A `<noscript>` link opens
Generative Orbit when JavaScript is unavailable. Browser smoke verifies the hit
target, inert state, missing source, focus transfer, and restoration at 390 px.
The guard is re-evaluated when the viewport crosses 760 px or the pointer
capability changes, so loading at desktop and later resizing to mobile cannot
leave a trapped iframe or duplicate controls. It dispatches real CDP touch
swipes and requires more than 200 px of page scroll before activation,
near-zero page scroll while the demo intentionally captures touch, and
restored scrolling after the guard returns. The 2026-12-19 run measured
357 / 0 / 352 px, then 335 px after a 390 → 1280 → 390 px resize round trip.
Returning to the guarded state also unloads the iframe again—removing `src`,
the loaded marker, and `aria-busy`—so a hero loaded at desktop width cannot keep
animating wasm behind the inert mobile overlay; smoke asserts that cleanup in
the same resize round trip.

Activated posters also expose a polite `正在载入演示…` status and mark their
stage `aria-busy` until the iframe load event or the close control clears it;
`npm run smoke` covers that transient state. If the iframe does not load within
12 seconds, the overlay becomes an assertive `演示载入超时` alert with a
focusable `重试` control. Retrying re-requests the demo, restores the polite
loading status, and returns focus to the iframe; smoke holds the first request
and advances a simulated clock to cover the timeout and recovery path.

For every entry it:

- runs axe and fails on `serious` or `critical` violations;
- requires `header`, one `main`, and `footer` landmarks;
- requires one non-empty `h1` and a readable skip link that moves focus to
  `main#main-content` (which uses `tabindex="-1"`);
- requires `#game` to have `role="img"`, an accessible name, an accessible
  description through `aria-describedby`, keyboard shortcut metadata, and a
  keyboard-reachable tab index;
- checks that every button has a readable name and that no positive `tabindex`
  disturbs focus order;
- tabs through every focusable element and requires `:focus-visible` plus a
  visible outline or an equivalent inset focus treatment;
- emulates `prefers-reduced-motion: reduce` and requires the page motion state
  to report `reduced: true` and `paused: true`;
- samples the canvas twice 300 ms apart and requires a non-empty static image
  under reduced motion;
- requires a visible paused control on every entry (the five rAF games, three
  p5 sketches, Host Frame Player, Video Player, Image Playground, Typography
  Playground, and Audio Reactive Visualizer), checks its `播放` label and
  `aria-pressed="false"` state, and checks that the loading animation is
  disabled;
- clicks that control on each of those thirteen entries and requires the
  runtime loop to resume (`window.__moCreativeMotion.paused === false`,
  recorded ticks advancing over 300 ms, the button switching to `暂停` with
  `aria-pressed="true"`, and the video source resuming where present), then
  clicks again and requires `paused === true`, a zero tick delta across 300 ms,
  the button returning to `播放`/`aria-pressed="false"`, a static canvas, and
  the video source paused;
- for the video player, requires a hidden non-interactive source video with
  readable metadata, play/pause, seek, loop, and export controls with accessible
  names, and verifies the source pauses under reduced motion and follows the
  visible playback control.
- for the image playground, requires the filter select, strength range, reset
  button, PNG export button, and motion toggle with accessible names.
- for the typography playground, requires the text input, font-size range,
  alignment select, letter-spacing range, line-height range, wrap-width range,
  font-family select, motion toggle, apply-text button, and PNG export button
  with accessible names. The apply control has an explicit live status for
  detection success, rejection, unavailable, rate-limit, and oversized-text
  states.
- for the audio visualizer, requires the audio on/off button, playback button,
  intensity range, palette select, and a non-empty live analysis status with
  accessible names.

Browser smoke additionally requires every visible input, select, and button on
each entry to measure at least 24×24 on desktop fine-pointer views and at least
44×44 on mobile, compact, short-landscape, and coarse-pointer views, measuring
checkbox targets through their wrapping label. Its dedicated `videoReducedMotion`
page probe also checks live reduced-motion changes: pause and frozen uploads/ticks,
explicit resume under reduce, auto-resume only when the preference paused
playback, preservation of a user pause, and hidden preference handoff, with zero
page errors. Its `sharedMotionRecovery` probe covers the other twelve entries
(all except Video Player): no-preference startup runs motion; a live reduce
transition pauses and freezes runtime ticks and Host Frame
Player frames while updating the motion toggle and P5/Image/Typography/Audio
state snapshots; clearing auto-resumes; explicit resume under reduce survives
clear; explicit pause freezes and remains paused across reduce and clear; and
zero uncaught page errors are allowed.

The report is written to `artifacts/a11y-smoke.json` and uploaded by CI with the
performance and browser evidence. Any listed failure exits the command
non-zero.

Run it locally after building the showcase:

```sh
npm ci
node scripts/build-showcase.mjs
npm run a11y
```

## Shared page structure

The showcase home and all thirteen entry pages now provide:

- a skip link to `#main-content` that moves keyboard focus to the main
  landmark instead of only scrolling;
- a visible `header` with the favicon brand mark, `Mo Creative`, the
  `可玩示例`/`创意示例` category line, and the page `h1`, plus one
  `main#main-content` and a visible `footer` (hidden only on short landscape),
  with header, footer, and stage sharing the same width constraint;
- a single `h1` that names the page;
- a focusable canvas with `role="img"`, a concise `aria-label`, and a longer
  `aria-describedby` description that explains what the visual contains;
- visible hint text and a hidden description that gives the keyboard path;
- a 12 px minimum for visible text, including the `可玩示例`/`创意示例` category
  line, controls, host labels, status lines, hints, and footers, with 24×24
  desktop interactive targets and 44×44 touch targets on the home and every
  entry;
- a 3 px high-contrast `:focus-visible` treatment for controls, with an inset
  cyan ring for the canvas;
- no positive `tabindex`;
- a viewport that permits browser zoom instead of disabling user scaling.

The controls use native buttons, range, and select elements. Their accessible
names come from visible text or wrapping labels, and they remain in normal
document order.

## Keyboard paths

The canvas is the primary keyboard target. Every entry exposes a visible
pause/play control: the five rAF games place it beside the game hint, and the
sketches and demos place it with their page controls.

| Entry | Keyboard controls |
| --- | --- |
| Generative Orbit | Focus the canvas, then Space or P pauses/resumes; the visible pause button also toggles motion. |
| Particle Type | Arrow keys move the virtual pointer; Space or P pauses/resumes; the visible pause button also toggles motion. |
| P5 Playground | Keys 1–4 switch sketches; R resets; N adds a Shapes burst; P pauses/resumes via the visible motion button; Space adds a ball in Bouncing Balls; Flow uses pointer and wheel input. |
| Host Frame Player | Space or P while the canvas is focused pauses/resumes; Tab reaches the play button, speed range, pattern select, frame-size select, and export buttons. |
| Video Player | Space or P while the canvas is focused pauses/resumes; Tab reaches the play button, seek range, loop checkbox, and PNG/WebM export buttons. The seek slider supports arrow keys. |
| Image Playground | Space or P while the canvas is focused pauses/resumes redraw; Tab reaches the motion toggle, filter select, strength range, reset button, and PNG export button. Select and range support arrow keys. |
| Typography Playground | Space or P while the canvas is focused pauses/resumes redraw; Tab reaches the motion toggle, text input, font-size, line-height, letter-spacing and wrap-width ranges, alignment/font-family selects, and PNG export button. Ranges and selects support arrow keys. |
| Audio Reactive Visualizer | Space or P while the canvas is focused pauses/resumes redraw; Tab reaches the audio on/off button, playback button, audio-source select, intensity range, and palette select. The range and selects support arrow keys. Enabling sound (and thereby decoding the optional WAV fixture) is an explicit user action. |
| Moon Runner | Space, Up, or W jumps; D, Shift, or Down triggers a dash; P or Escape pauses the game; R restarts at any time; Tab reaches the motion toggle beside the hint, which controls the canvas loop independently of in-game pause. |
| Star Merge | Arrow keys or WASD move the board; Space or Enter performs the primary action; R restarts; Tab reaches the motion toggle beside the hint. |
| Meteor Break | A, D, or Left/Right moves the paddle; Space, Up, or W launches; R restarts; Tab reaches the motion toggle beside the hint. |
| Moon Snake | Arrow keys or WASD turn; Space or Enter performs the primary action; R restarts; Tab reaches the motion toggle beside the hint. |
| Platformer Lab | A, D, or Left/Right moves; Space, Up, or W jumps; R restarts; Tab reaches the motion toggle beside the hint. Touch holds the left/right thirds to move and taps the middle third to jump; after victory, a middle-third tap restarts the run. |

The keyboard paths are descriptions of the existing controls; this work does
not add a new game framework or claim that every game is fully playable with
every assistive technology.

The shared runtime only forwards game keys when focus is on the canvas or the
page body. When focus is on a link, button, input, or select, Enter, Space, and
arrow keys keep their native browser behavior; the accessibility smoke presses
Enter on every skip link and verifies that focus lands on `main#main-content`.

## Reduced motion

All pages query `matchMedia("(prefers-reduced-motion: reduce)")` at startup and
publish the resulting state through `window.__moCreativeMotion`. The shared
runtime also listens for live preference changes: turning reduce on while
motion is running stops its rAF loop and records that the preference caused
the pause, and clearing reduce auto-resumes only that preference-caused pause.
An explicit user pause survives reduce and clear transitions; explicit playback
started under reduce continues when the preference clears. Pages that start
under reduce remain paused after a later clear and resume only from their
visible control. Host Frame Player follows the same contract in MoonBit by
toggling `runtime_is_playing()`, pausing host frame uploads under reduce, and
auto-resuming only preference-paused playback. Video Player additionally
follows live changes for its source `<video>` and frame callback chain: turning
reduce on pauses active playback, cancels callbacks, shows the reduced-motion
gate and limited status, and publishes `motionPaused`/`resumeAfterMotion`;
clearing the preference auto-resumes playback that the preference paused, while
an explicit user pause stays paused and explicit playback under reduced motion
remains allowed. P5 Playground, Image Playground, and Typography Playground
recompute their published reduced-motion state from the live media query; Audio
Reactive Visualizer updates its published pause/reduced state from the shared
runtime. CSS reduced-motion rules remove decorative transitions and
load-spinner animation.

- Generative Orbit, Particle Type, P5 Playground, Host Frame Player, Video
  Player, Image Playground, Typography Playground, and Audio Reactive Visualizer
  start paused. Video Player also pauses the source video and frame callbacks if
  reduce becomes active at runtime, rather than only at startup. Their visible
  controls switch to `播放` with `aria-pressed="false"`, and they can be resumed
  explicitly. Clearing the preference after a reduced-motion startup does not
  auto-resume these pages; use their visible controls. The video player uploads
  the first decoded frame, the image playground uploads and filters the PNG
  once, the typography playground lays out its default text once, and the audio
  visualizer paints its initial silent/synthetic frame without starting an
  `AudioContext`, so their reduced-motion canvas is not blank.
- Moon Runner, Star Merge, Meteor Break, Moon Snake, and Platformer Lab do not
  start their rAF game loop when reduced motion is active, so their initial
  canvas stays static. Each now exposes a visible `播放` button beside the game
  hint that resumes the shared runtime frame loop. On Moon Runner, `P` and
  `Escape` control the game's own pause state instead of the motion loop, so the
  visible button is the reduced-motion resume control. A later preference clear
  preserves the startup pause until that control is used.

The automated check verifies the reported state, the disabled loading animation,
and a non-empty canvas sample that remains unchanged across two reads under
emulated reduced motion. It also requires the visible control on thirteen
entries, checks the `播放`/`aria-pressed="false"` state, clicks the control to
verify the runtime loop resumes with recorded tick advancement and the video
source resumes where present, and clicks again to verify ticks stop and the
resumed canvas returns to a static image. The hash comparison is a smoke check,
not a full animation audit.

The typography playground also publishes whether the host font stack reported a
load failure. A failure is shown as status text while the browser continues with
its local fallback; it does not remove or disable the layout controls.

Player-edited typography text is submitted explicitly instead of updating on
every keystroke. This keeps the Bilibili `checkInputSafety` call to one per
submission and gives keyboard users a deterministic `Ctrl`/`Cmd` + `Enter`
path; neither the pending text nor a rejected result replaces the approved
canvas text.

## Contrast and state

The automated axe run passes its color-contrast checks for rendered DOM text and
controls in the local reference run. The gate treats serious/critical axe
findings as failures, but axe is not a full WCAG validator. Canvas-rendered
colors, game state, and graphical contrast remain outside automated DOM
contrast checking.

The pages avoid relying only on color for the controls: buttons have text and
pressed state, and the game hints describe the available actions. That is not a
complete audit of every in-canvas status cue or game mechanic.

## Known limitations

- A screen reader cannot perceive the graphical contents of a canvas. The
  accessible name and description provide a static overview, not a live
  equivalent of every particle, score, obstacle, or collision.
- Gameplay accessibility is not fully audited. Keyboard paths exist, but audio
  cues, screen-reader announcements, alternative gameplay modes, and complete
  input equivalence are out of scope.
- Reduced-motion support pauses animation and auto-resumes only a pause caused
  by a live preference change; it does not provide a reduced-motion gameplay
  mode for the games.
- The browser gate runs only Chromium in CI. Safari/Firefox behavior, mobile
  screen readers, switch control, and OS-level accessibility settings beyond
  reduced motion have not been exhaustively tested.
- Automated axe coverage can miss context-dependent issues; manual review
  remains necessary before making a formal conformance claim.

These limitations are intentional and should be read before describing the
showcase as "accessible". The repository makes no claim of complete WCAG
compliance.
