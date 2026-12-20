# Host asset loading and budgets

Mo Creative's MoonBit packages do not load files, URLs, or media bytes.
Asset I/O is a browser-host capability: the host fetches bytes, decodes them
when needed, and sends only validated data across the wasm boundary. MoonBit
never sees a network request, codec, or asset handle.

The reusable host contract is shared across examples and packaging:

- [`examples/creative_canvas/asset-loader.js`](../examples/creative_canvas/asset-loader.js)
  is the browser runtime helper for budgeted fetches and audio decoding.
- [`scripts/asset-contract.mjs`](../scripts/asset-contract.mjs) is the Node-side
  packaging contract for asset budgets, media types, and validation.

Neither module is part of the MoonBit package API. `build-showcase` verifies
that both modules export the same `ASSET_BUDGETS` values so browser runtime and
package validation cannot drift.

## Byte budgets

| Kind | Budget | Bytes | Applies to |
| --- | --- | --- | --- |
| `image` | 8 MiB | 8,388,608 | Compressed fetched image bytes; `loadImageRgba` default `maxImageBytes` |
| `audio` | 2 MiB | 2,097,152 | Compressed fetched audio bytes; `loadAudioBuffer` default `maxBytes` |
| `video` | 8 MiB | 8,388,608 | Packaged and site video files (`.webm`) |
| `generic` | 8 MiB | 8,388,608 | `fetchAssetBytes` default when no `maxBytes` is supplied |

`scripts/asset-contract.mjs` maps media extensions to a kind, MIME type, and
budget through `assetContractForPath(filePath)`:

| Kind | Extensions | Media type examples |
| --- | --- | --- |
| `image` | `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.ico` | `image/png`, `image/jpeg`, `image/svg+xml` |
| `audio` | `.mp3`, `.ogg`, `.wav`, `.m4a`, `.aac` | `audio/wav`, `audio/mpeg`, `audio/ogg` |
| `video` | `.webm` | `video/webm` |

Other extensions are not classified as media assets; `fetchAssetBytes` still
applies the generic 8 MiB default to any fetched response unless the caller
passes a tighter limit.

The image budget is the compressed response limit. `loadImageRgba` separately
checks the decoded RGBA8 allocation against `maxRgbaBytes` (default 64 MiB), so
a small compressed image cannot expand into an unbounded upload.

## `fetchAssetBytes`

```js
import { fetchAssetBytes } from "./asset-loader.js";

const asset = await fetchAssetBytes("./assets/sample.png", {
  maxBytes: 8 * 1024 * 1024,
  signal,
});
// { url, bytes: Uint8Array, byteLength, contentType }
```

`options` accepts `maxBytes`, `signal`, `cache`, and `credentials`. Defaults are
`maxBytes = ASSET_BUDGETS.generic`, `cache = "no-store"`, and
`credentials = "same-origin"`. The function:

1. validates a non-empty URL string and a positive safe-integer `maxBytes`
   before calling `fetch`;
2. fetches the URL and rejects non-2xx responses with `http-error`;
3. checks a numeric `Content-Length` header before reading; a declared size
   above the budget cancels the response body and throws `too-large` with
   `declaredBytes`;
4. when `response.body` has a readable stream, accumulates chunks and applies a
   hard cap before storing each chunk; overflow cancels the reader and throws
   `too-large` with `actualBytes`, and an exact-budget response is accepted;
5. otherwise falls back to `response.arrayBuffer()` and applies the same cap
   after reading;
6. rejects zero-byte responses with `empty`;
7. returns a copied `Uint8Array`, `byteLength`, `url`, and the trimmed
   `contentType`.

The `Content-Length` check is an early rejection optimization, not a trust
boundary: servers may omit or misreport it. When readable streams are available,
the streamed hard cap remains authoritative. If a browser or response provides
no readable stream, the buffered fallback can allocate the full body before the
post-read cap runs.

## `loadAudioBuffer`

```js
import { loadAudioBuffer } from "./asset-loader.js";

const { buffer, byteLength } = await loadAudioBuffer(
  "./assets/sample.wav",
  audioContext,
  { maxBytes: 2 * 1024 * 1024 },
);
```

`loadAudioBuffer(url, audioContext, options)` checks that
`audioContext.decodeAudioData` exists before fetching, applies the audio budget
(default 2 MiB), fetches through `fetchAssetBytes`, and passes an independent
copy of the bytes to `decodeAudioData`. It validates that the decoded
`AudioBuffer` has positive integer channel count, positive finite sample rate,
and positive finite duration; otherwise it throws `decode-failed`. The result
contains `{ url, buffer, bytes, byteLength, contentType }`.

The budget bounds the compressed response bytes. The browser's
`decodeAudioData` allocates the decoded `AudioBuffer` itself, so decoded PCM
size is not bounded by the 2 MiB input budget; the helper validates buffer shape
after decoding.

## `loadImageRgba`

[`examples/creative_canvas/image-loader.js`](../examples/creative_canvas/image-loader.js)
uses `fetchAssetBytes` and adds image decoding:

```js
import { loadImageRgba } from "./image-loader.js";

const { width, height, rgba, sourceType } = await loadImageRgba(
  "./assets/sample.png",
  { maxImageBytes: 8 * 1024 * 1024, maxRgbaBytes: 64 * 1024 * 1024, signal },
);
```

It validates the URL, `maxImageBytes`, and `maxRgbaBytes` before fetching. The
fetched bytes and response `Content-Type` are wrapped in a `Blob`; decoding
uses `createImageBitmap` with an `<img>` fallback, extracts straight RGBA8
through Canvas2D, validates decoded dimensions, and enforces the RGBA byte cap.
Errors keep the `loadImageRgba:` message prefix, carry a stable `code`, and
attach the underlying `AssetLoadError` as `cause`. Image-specific validation
uses `code: "invalid-rgba"` for non-integer or non-positive dimensions and
`code: "too-large"` for decoded RGBA above `maxRgbaBytes`.

## Error contract

`AssetLoadError` carries `name`, `code`, `message`, `cause`, `url`, `maxBytes`,
`status`, `declaredBytes`, and `actualBytes` when applicable. The stable
`ASSET_ERROR_CODES` order is:

| Code | Condition | Useful fields |
| --- | --- | --- |
| `invalid-url` | Empty, whitespace-only, or non-string URL; no fetch happens | `url` is not set |
| `invalid-limit` | `maxBytes`, `maxImageBytes`, or `maxRgbaBytes` is not a positive safe integer; no fetch happens | `maxBytes` is not set when invalid |
| `fetch-failed` | Network rejection, stream failure, or buffered-body failure | `cause` |
| `http-error` | Response status is not 2xx | `status` |
| `too-large` | `Content-Length`, streamed bytes, or buffered bytes exceed the budget | `declaredBytes` or `actualBytes`, `maxBytes` |
| `empty` | Response body has zero bytes | `maxBytes` |
| `decode-failed` | Audio decode unavailable/threw, invalid decoded `AudioBuffer`, image decode or Canvas2D failure | `cause` when available, `actualBytes` for audio decode errors |
| `aborted` | Fetch, stream, or body read aborted through `AbortSignal` or `AbortError` | `cause` |

Both helpers reject invalid URL and limit inputs before making a request.
`examples/audio_reactive/toy_source/toy.js` uses `loadAudioBuffer` and exposes
`fixtureErrorCode` in its browser diagnostics so fetch, HTTP, size, and decode
failures are distinguishable.

## Packaging and showcase integration

`scripts/package-toy-lib.mjs` validates every zip entry against the asset
contract, requires decompressed zip bytes to match staged files, and fixes
every entry timestamp at `1980-01-01 00:00:00` so unchanged sources reproduce
identical zip bytes and SHA-256 values. An asset above its kind budget fails
packaging. Package reports add:

- sorted `assets` metadata: `path`, `bytes`, `sha256`, `kind`, `mediaType`, and
  `maxBytes` (this includes `favicon.svg` as an image asset);
- `limits.assetBudgets`;
- `verified.assetBudgets: true`, `verified.zipContentsMatchStagedFiles: true`,
  and `verified.deterministicZipTimestamp: true`.

`scripts/build-showcase.mjs` stages `asset-loader.js` alongside the runtime for
the image and audio demos, checks every staged site file against the same byte
budgets, validates that package reports carry asset metadata and verified
budgets, confirms reported assets exist in the staged entries, and records
`assets` and `limits.assetBudgets` in the build report.
`scripts/package-all-toys.mjs` runs two packaging passes and fails if any zip
bytes or package report text change, keeping `_site/games.json` `toySha256`
entries stable.

Committed media assets are all far below their shared budgets:

- `examples/image_playground/assets/sample.png`: 21,845 B image (8 MiB budget);
- `examples/audio_reactive/assets/sample.wav`: 176,444 B audio (2 MiB budget);
- `examples/video_player/assets/sample.webm`: 36,176 B video (8 MiB budget).

`examples/video_player` still loads its VP9 WebM through a browser `<video>`
element rather than `fetchAssetBytes`; the shared video budget applies to
packaging and site validation of `assets/sample.webm`. PNG snapshots and WebM
recording remain separate browser export helpers.

## Test coverage

Browser smoke imports `asset-loader.js` and `image-loader.js` from the staged
Image Playground entry and probes:

- all stable error codes and `AssetLoadError` fields;
- URL and limit validation before fetch;
- HTTP, network, and abort failures;
- `Content-Length` rejection with body cancellation;
- streaming overflow with reader cancellation, and exact-limit acceptance;
- empty responses and content-type preservation;
- audio default 2 MiB budget, decode success, decode rejection, and invalid
  decoded `AudioBuffer`;
- image compressed budget (`sample.png` fails above a 1,024-byte limit),
  invalid `maxImageBytes`/`maxRgbaBytes`, HTTP failure mapping, and empty
  response mapping;
- the audio fixture failure path: an HTTP 404 fetch, an invalid WAV decode,
  error UI/diagnostics, synthetic fallback, and recovery after switching back
  to the procedural source.

## Limitations

- No MoonBit asset loader, decoder, or file/URL access; the helpers are browser
  host code.
- Budgets govern the host fetch path, not every browser media pipeline. The
  video player's `<video>` element and `decodeAudioData` decoded PCM are
  browser-managed rather than byte-bounded by these helpers.
- No CDN, remote asset service, or automatic codec negotiation. Callers choose
  URLs and the browser supplies decoding support.
