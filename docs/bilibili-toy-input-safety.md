# Bilibili Toy player-input safety

The Bilibili Toy review rejected the first `Mo Creative` showcase submission
with:

```text
未接入玩家输入内容检测 SDK
```

The platform permits either a visitor watermark or the official
`checkInputSafety` SDK. Mo Creative uses the SDK because the Typography
Playground lets a player type arbitrary text and display it on the canvas.

## Official SDK

The Toy's `index.html` includes the official SDK in the document head, as the
platform documentation requires:

```html
<script
  src="https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"
  defer
  data-toy-sdk
></script>
```

Keeping the tag static makes the integration visible to the platform review
and lets `window.toy` exist before player input is submitted. `toy.js` also
has a guarded fallback loader for hosts where the tag is delayed or missing:

```js
const TOY_SDK_URL =
  "https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js";
```

The fallback appends at most one `<script src="...">` element and waits for
`window.toy.checkInputSafety` to become available. It is only used when the
static tag is absent.

The SDK exposes `window.toy`. The relevant method is:

```js
const result = await window.toy.checkInputSafety({
  text: playerText,
  scene: "typography.text", // optional, [A-Za-z0-9_.:-], <= 64 bytes
});
```

The response is only one of three states:

| `status` | Meaning | Action |
| --- | --- | --- |
| `ok` | The text passed | Display it only when `passed === true` |
| `rejected` | The text must not be displayed | Keep the previous approved text |
| `unavailable` | The check did not run | **Do not treat it as passed**; keep the previous text |

`unavailable` is not a soft pass. A missing SDK, a failed request, an unknown
response shape, and a not-logged-in player all block the new text.

The API has additional constraints:

- The player must be logged in.
- `text` must be non-empty and at most **16384 UTF-8 bytes** (one CJK
  character is normally three bytes). Oversized input is rejected locally
  before calling the SDK.
- `scene` must match `[A-Za-z0-9_.:-]` and be at most 64 bytes; it is a
  business label, not a moderation hint.
- The API is rate-limited across all players of the same Toy. Call it when
  the player submits content, not on every keystroke, and combine multiple
  fields from one submission into one call.
- Rate-limit overflow throws an error with `error.code === 307044`. Show a
  retry-later message; do not silently drop the text or report success.

The platform also allows `toy update --watermark` as an alternative when a Toy
has free-text input. Mo Creative does not rely on the watermark to replace the
SDK check: the SDK blocks unsafe text, while the watermark is only a separate
visitor-marking option.

## Typography Playground behavior

`examples/typography_playground/toy_source` now separates editing from
submission:

1. The initial developer-provided example text is displayed without a player
   check because it is not player input.
2. Editing the `<textarea>` only marks the text as pending. The canvas keeps
   the last approved text.
3. Clicking **应用文本** or pressing `Ctrl`/`Cmd` + `Enter` submits the complete
   textarea value in one `checkInputSafety` call.
4. Only `status === "ok" && passed === true` uploads the text to the MoonBit
   ABI and redraws the canvas.
5. `rejected`, `unavailable`, `307044`, oversized text, and unknown responses
   keep the previous approved text and show an explicit status message.
6. Non-Bilibili hosts (local preview, GitHub Pages, or the showcase build) use
   an explicit `preview` mode so the public showcase remains editable without
   pretending the platform check ran. Hosts matching `bilibili.com`,
   `bilibilitoy.com` (the actual Toy app iframe origin), or `b23.tv` always
   enforce the SDK; if the loader fails there, the result is `unavailable`
   and the text is blocked.

The public state object exposes the approved text separately from the pending
textarea value:

```js
window.__typographyPlaygroundState = {
  text,                 // last approved text, drawn on the canvas
  pendingText,          // current textarea value
  textDirty,            // pendingText !== text
  pendingBytes,         // UTF-8 byte count of pendingText
  inputSafety,          // initial | ok | rejected | unavailable | preview | ...
  inputSafetyMessage,
  // ...
};
```

This makes it possible to verify in browser tests that typing does not call
the SDK and that rejected or unavailable content never reaches the canvas.

## Packaging exception

The Toy packager intentionally rejects external runtime dependencies. The
official Toy SDK is the only allowlisted exception:

```text
//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js
https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js
```

`scripts/package-toy-lib.mjs` and `scripts/build-showcase.mjs` both enforce
that exact allowlist. Any other external URL still fails packaging and the
showcase build. Package reports record
`externalRuntimeDependencies: "official-toy-sdk-only"`.

## Testing

`scripts/browser-smoke.mjs` routes the official SDK URL to a deterministic
stub, loads the typography page with the test-only `?toy-host=1` flag, and then
exercises the complete state machine:

- typing does not call `checkInputSafety`;
- `ok` uploads exactly once and changes the canvas;
- `rejected` keeps the previous canvas and reports the rejection;
- `unavailable` is blocked, not treated as passed;
- `307044` is reported separately;
- 16384-byte overflow is rejected locally without an SDK call;
- empty text has an explicit zero-layout state;
- the approved text can be restored afterwards.

`scripts/perf-smoke.mjs` and `scripts/a11y-smoke.mjs` fulfill the SDK URL
locally so CI remains hermetic. The accessibility check includes the new
`#apply-text` control in the typography focus order.

Run:

```sh
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
npm run perf
npm run a11y
```

## Review checklist

Before re-submitting the Toy:

- `demos/typography-playground/index.html` contains the official SDK script;
- the packaged zip still has `index.html` at its root;
- the 13 existing showcase entry URLs are unchanged;
- `typography-playground-toy.zip` and the all-in-one showcase zip include the
  new `toy.js` and `index.html`;
- the browser smoke report shows the five input-safety states above.

Do not describe a Toy as approved until the platform's review result says so.
