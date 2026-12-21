# Host image loading, RGBA pixels, and filters

Mo Creative does **not** decode PNG or JPEG in MoonBit. Image loading is a
browser-host capability: JavaScript fetches the file, lets the browser decode it,
extracts straight RGBA8 pixels, and uploads those bytes across the wasm boundary.
MoonBit receives only `width`, `height`, and an RGBA byte buffer, stores it in
`p5.Image`, applies optional CPU filters, and draws it.

That boundary is intentionally the same one used by the host-frame and video
players:

```text
browser fetch + createImageBitmap/Canvas2D decode
  → straight RGBA8 bytes
  → wasm chunk upload
  → p5.Image::from_rgba
  → MoonBit filter (optional)
  → Surface.draw_image / canvas export
```

## Browser helper: `loadImageRgba`

The reusable helper lives in
[`examples/creative_canvas/image-loader.js`](../examples/creative_canvas/image-loader.js).
It is browser-host code and is not part of the MoonBit package API.
It uses the shared budgeted fetch contract from
[`asset-loader.js`](../examples/creative_canvas/asset-loader.js), documented in
[`assets.md`](assets.md).

```js
import { loadImageRgba } from "./image-loader.js";

const { width, height, rgba, sourceType } =
  await loadImageRgba("./assets/sample.png");

// width=640, height=360, rgba.length=921600, sourceType="image/png"
```

`options` accepts `maxImageBytes` (default 8 MiB for the compressed response),
`maxRgbaBytes` (default 64 MiB for decoded RGBA8), and `signal` (an
`AbortSignal`). Validation of the URL and both limits happens before any fetch.

The function:

1. requires a non-empty URL string and positive safe-integer limits;
2. calls `fetchAssetBytes` with `cache: "no-store"`, `credentials:
   "same-origin"`, `signal`, and `maxBytes: maxImageBytes`; this rejects
   non-2xx responses, network or abort failures, oversized or empty bodies, and
   preserves the response `Content-Type` on the `Blob`;
3. decodes the blob with `createImageBitmap(blob)`, falling back to a hidden
   `<img>` plus `image.decode()` when `createImageBitmap` is unavailable or
   rejects the blob;
4. validates that the decoded dimensions are positive integers and that
   `width * height * 4` does not exceed `maxRgbaBytes` (default 64 MiB);
5. draws the decoded source into an `OffscreenCanvas` when available, otherwise
   a temporary `<canvas>`, and reads it with `getImageData`;
6. returns `{ width, height, rgba, sourceType }` where `rgba` is a
   `Uint8ClampedArray`, row-major, four bytes per pixel, top-left first;
7. releases the `ImageBitmap`/object URL in a `finally` block.

The returned pixels are independent of the temporary decode canvas. The caller
owns the array and may upload it to wasm.

Errors keep the `loadImageRgba:` message prefix, carry a stable `code`
(`invalid-url`, `invalid-limit`, `fetch-failed`, `http-error`, `too-large`,
`empty`, `decode-failed`, `aborted`, or image-specific `invalid-rgba`), and
attach the underlying `AssetLoadError` as `cause`. The shared budgets, streaming
cap, and error fields are documented in [`assets.md`](assets.md).

The helper does not resize automatically, read EXIF orientation, or normalize
the image's visual orientation beyond what the browser's decoder does. Images
are decoded at their intrinsic pixel dimensions. If a URL is cross-origin, the
server must provide CORS headers that permit the fetch; otherwise the helper
reports a fetch failure rather than attempting a decoder workaround.

PNG and JPEG are the expected formats. Support for other browser-decodable
formats (for example WebP or the first frame of a GIF) depends on
`createImageBitmap`/`<img>` support in the browser and is not a MoonBit
contract. The helper never downloads a third-party asset on its own; the caller
chooses the URL.

## Uploading a host frame

The image playground uses the same staged chunk ABI as the frame and video
players:

```text
runtime_frame_begin(width, height)
runtime_frame_chunk(offset, w0, w1, w2, w3, w4, w5, w6, w7)
runtime_frame_end()
runtime_last_frame_ok()
runtime_last_frame_error()

runtime_set_filter(kind, strength)
runtime_reset_filter()
runtime_last_filter_ok()
runtime_filter_kind()
runtime_filter_strength()
runtime_frame_count()
runtime_image_width()
runtime_image_height()
runtime_has_image()
```

Each chunk carries 32 RGBA bytes as eight little-endian 32-bit words. The
offset is the byte offset in the staging buffer; a final partial chunk may
leave unused bytes, which the wasm bridge ignores. Full-chunk calls validate
`0 <= offset <= length - 32` once and write the eight words through unchecked
byte stores; partial tails and negative or out-of-range offsets keep the
guarded per-byte fallback, so out-of-range calls do not alter the staging
buffer. `runtime_frame_end` validates the buffer through `p5.Image::from_rgba`;
invalid dimensions or lengths leave the previous image intact and return an
error code to the host.

Host-side full-chunk writes take a typed-word fast path on little-endian hosts.
`examples/browser_canvas/runtime.js` probes endianness once at module scope
(`new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04`) and derives
each staging entry's storage through one helper from its `ImageData` buffer:
the existing `Uint8ClampedArray` data, byte length, and
`new DataView(data.buffer)` are preserved, and little-endian hosts also get
`new Uint32Array(data.buffer, data.byteOffset, data.length >>> 2)` as `wordView`
(`null` on big-endian hosts). Reused staging entries keep the same backing
buffer and word view; clearing the buffer zeroes through both views, and
trimming an idle free-list entry nulls `wordView` with its other buffer
references. `image_chunk(handle, chunk, w0, w1, w2, w3, w4, w5, w6, w7)` keeps
its fixed ten-parameter signature, lookup, and safe-integer bounds validation.
For a full 32-byte chunk (`base + 32 <= length`), little-endian hosts write the
eight `wi | 0` words directly through `wordView[chunk * 8 + i]`; big-endian
hosts keep the eight little-endian `DataView.setInt32(...)` writes. The final
partial chunk always keeps the guarded DataView word-list loop, writing only
complete four-byte words whose offset stays inside the buffer.
`window.__moCreativeImageCacheStats` adds the diagnostic boolean
`littleEndianWordView` without per-chunk counters or changes to the existing
cache counters and limits.

Browser smoke opens Image Playground on a fresh page and runs the shared
chunk-upload probe under `chunkUpload`: a 31×2 frame (248 B, 7 full chunks plus
a 24 B partial tail), a 24×2 frame (192 B, last full chunk at offset 160 =
`length - 32`), and invalid offsets `-32`, `-64`, `-1000`, `192`, `224`, and
`999999999`. Each case must report `frame_end` ok, error 0, frame-count delta
1, and zero full-frame pixel mismatches. The zero-filled staging buffer and
guarded fallback keep omitted tail bytes blank-buffer semantics.

The shared host probe `imageHostAbi` also spies on
`DataView.prototype.setInt32` only around direct `image_chunk` calls and
restores the property descriptor in a `finally`. On a 4×2 staging handle it
uploads one full 32-byte chunk with eight distinct packed words, checks all
eight pixels through the Canvas probe, and requires `fullChunkDataViewCalls` to
be 0 on a little-endian host or 8 on big-endian fallback; a separate 2×2
partial call with eight supplied words requires exactly 4 DataView writes and
four written pixels. The additive report fields are
`littleEndianWordView`, `fullChunkDataViewCalls`, `fullChunkPixelsMatch`, and
`partialFallbackDataViewCalls`.

The existing 700 ms settled image-cache gate now requires uploads and cache
hits not to grow during idle while enforcing entry/byte and free-list bounds;
initial `uploads < 1` and `hits < 1` still fail, and the later filter-strength
cycle still proves new digests upload and evict entries.

A fresh-page Image Playground probe installed before load spies on
`DataView.prototype.setInt32` while the real Toy → `runtime_frame_chunk` →
MoonBit → shared host upload runs, and records `imageWordViewUpload`: host,
runtime stats, and Toy diagnostics must agree on endianness; little-endian
hosts must report `mode` `"typed-word-view"`, 230,400 RGBA words, 28,800
chunks, 0 DataView writes for the initial upload plus its host-side draw, and
0 growth after selecting filter `"2"` while `chunkCount` remains 28,800;
big-endian fallback hosts must report `mode` `"pack-word"` with positive
DataView calls. The spy is restored before the fresh page closes, and page
errors fail the probe.

The fresh-page `idleRedraw` probe installs a pre-load spy on
`CanvasRenderingContext2D.prototype.drawImage` that counts only calls targeting
the `#game` canvas and restores the original property descriptor in a `finally`
(a restore failure fails the probe). After
`window.__imagePlaygroundState.ready === true` and the initial committed upload,
it waits 200 ms for the pending initial draw to settle, snapshots cache
uploads/hits, drawImage calls, canvas hash, and cache bounds, then waits 400 ms
and requires uploads, hits, drawImage calls, and canvas pixels to stay
identical. Selecting filter `"2"` must perform exactly one synchronous host
redraw, grow uploads by one digest (a cache miss, so hits stay flat), keep hits
non-decreasing, change the canvas hash, and then settle for another 400 ms.
Clicking `#reset-filter` must reuse the cached initial Grayscale digest (hits
grow by one), keep uploads flat, perform exactly one synchronous draw, restore
the initial canvas hash, and then settle for a third 400 ms window. Cache
entry/byte and free-list bounds are enforced in every phase, page errors fail
the probe, and the spy is restored before the fresh page closes.

## MoonBit `Image` API

`p5.Image` is an RGBA8 pixel container. It validates dimensions and byte
lengths, copies input bytes, and returns independent data from `copy` and
`to_rgba`:

```moonbit
let image = @p5.Image::from_rgba(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80")
let pixel = image.get_pixel(0, 0)
image.set_pixel(1, 0, @p5.Rgba::new(pixel.r, pixel.g, pixel.b, a=128))
let independent = image.to_rgba()
```

`Image::new(width, height)` creates a transparent image. Limits and errors:

- dimensions must be non-negative and fit within the 64 MiB RGBA budget;
- `from_rgba` requires exactly `width * height * 4` bytes;
- invalid construction raises `ImageError::InvalidSize` or
  `ImageError::InvalidLength`;
- out-of-bounds pixel reads/writes raise `ImageError::OutOfBounds(x, y)`;
- invalid filter parameters raise `ImageError::InvalidFilter(message)` before
  any pixel is modified.

`Image::content_digest()` returns a cache-friendly 64-bit fingerprint of the
current RGBA bytes. Its low 32 bits match the frame, video, and image-playground
FNV-1a digests; the full value also distinguishes otherwise similar pixel
streams. The digest is computed lazily and invalidated by pixel writes,
`resize`, and in-place filters, while `copy` preserves it. Its internal loop
reads validated bytes through `FixedArray::unsafe_get`. Hosts can use it to
skip `to_rgba()` and upload work when the image content has not changed.

## Filters

The p5-style entry point is `Image::filter`, which returns an independent
filtered copy and leaves the source unchanged:

```moonbit
let gray = image.filter(@p5.Filter::Gray)
let inverted = image.filter(@p5.Filter::Invert)
let blurred = image.filter(@p5.Filter::Blur(2.0))
```

Named convenience methods are equivalent copies:
`Image::grayscale`, `Image::invert`, `Image::threshold(level)`, and
`Image::blur(radius)`. For mutation without an extra copy, use
`Image::filter_in_place(filter)`.

| Filter | Parameters | RGB behavior | Alpha behavior |
| --- | --- | --- | --- |
| `Gray` / `grayscale` | none | BT.601 luma: `round(0.299R + 0.587G + 0.114B)`, clamped to `0..=255` | unchanged |
| `Invert` / `invert` | none | `255 - channel` per RGB channel | unchanged |
| `Threshold(level)` / `threshold` | finite `0.0..=1.0` | BT.601 luma `>= level * 255` becomes white (`255`), otherwise black (`0`) | unchanged |
| `Blur(radius)` / `blur` | finite `0.0..=32.0` pixels; rounded to nearest integer | separable box blur over RGB | blurred exactly like RGB; alpha changes |
| `Opaque` | none | unchanged | set to `255` |
| `Posterize(levels)` | `2..=255` levels | quantize each RGB channel to evenly spaced levels | unchanged |
| `Erode` | none | unchanged | 3×3 minimum over alpha, clamped edges |
| `Dilate` | none | unchanged | 3×3 maximum over alpha, clamped edges |

Filter details:

- **Gray** uses the BT.601 weights
  `Y = 0.299R + 0.587G + 0.114B`. The result is rounded to the nearest integer,
  then clamped to `0..=255`.
- **Threshold** compares `Y >= level * 255`. The boundary is inclusive: with
  `level = 0.5`, luma `128` becomes white. It is not a p5 `threshold()` image
  mode shim; the MoonBit API takes a normalized `0..=1` level.
- **Blur** is a separable box blur applied horizontally then vertically, with
  the same integer radius in both directions. The window is
  `2 * radius + 1`. Samples outside the image clamp to the nearest edge pixel,
  so there is no zero-padding darkening at the border. Each channel, including
  alpha, is summed and rounded with `(sum + window / 2) / window`, then clamped
  to `0..=255`. `radius = 0` is a no-op. A non-integer radius is rounded
  (`1.4` → `1`, `1.5` → `2`); values above `32` raise `InvalidFilter`.
- **Posterize** maps each channel to the nearest of `levels` evenly spaced
  values. Alpha is untouched.
- **Opaque**, **Erode**, and **Dilate** exist because the `Filter` enum already
  offered p5-compatible modes; they are implemented rather than stubs. Erode
  and Dilate operate on alpha only.
- Every write goes through the 8-bit `Byte` representation, so channels are
  clamped to `0..=255`. All parameter checks happen before the first mutation;
  an invalid filter leaves the image unchanged.
- `filter_in_place` mutates the current buffer. Blur allocates temporary
  buffers of the same RGBA size, so a near-64-MiB image can temporarily use
  more than the image budget.

## Image playground

`examples/image_playground` is the ninth showcase entry. The browser:

1. fetches `assets/sample.png` and decodes it through `loadImageRgba`;
2. uploads the 640×360 RGBA buffer through the chunk ABI;
3. MoonBit stores the source and rebuilds a filtered display image;
4. draws the display image scaled to the 960×540 canvas.

`uploadImage` uses the same little-endian detection constant as the shared
host. On a little-endian host it creates one `Uint32Array` view over the
decoded RGBA buffer, sends full eight-word chunks through
`runtime_frame_chunk(word * 4, words[word], ..., words[word + 7])`, and, when
the word count is not divisible by eight, sends one padded tail chunk at
`fullChunkWords * 4` using `?? 0` for missing words. On a big-endian host it
keeps the existing `packWord(rgba, offset)` byte loop unchanged. After a
successful upload the additive `window.__imagePlaygroundUpload` diagnostic is
refreshed with `littleEndianWordView`, `mode` (`"typed-word-view"` or
`"pack-word"`), `wordCount`, and `chunkCount`; `window.__imagePlaygroundState`
keeps its existing fields and semantics.

The shared browser host keys its upload cache by `Image::content_digest()` and
draws cached entries from offscreen canvases, so repeated frames of the same
filtered image do not repeat the RGBA export or chunk upload. Images larger
than the cache's 32 MiB budget but within the host's 64 MiB limit are still
drawn through one transient staging entry instead of being retained in the
persistent digest cache. Recycled staging entries are zero-filled before a new
handle starts, so partial chunk writes keep blank-buffer semantics.

Image Playground renders on demand rather than looping its sketch. In
`examples/image_playground/toy_wasm/main.mbt`, `_start` calls
`sketch.no_loop()` and installs `draw_scene` with `sketch.draw(draw_scene)`;
`draw_scene` brackets `surface.begin_frame()`, `player.draw(s)`, and
`surface.end_frame()`, while the exported `runtime_tick(now_ms)` only calls
`ignore(sketch.frame(now_ms))`. The initial `draw_frame(0.0)` draws the first
frame. A successful `runtime_frame_end` marks one pending redraw with
`sketch.request_redraw(frames=1)`, so the Toy's subsequent
`runtime_tick(performance.now())` draws the uploaded image once; invalid frames
do not request a redraw. A private `request_draw()` calls
`sketch.request_redraw(frames=1)` followed by synchronous `draw_frame(0.0)`, and
successful `runtime_set_filter` and `runtime_reset_filter` use it, so filter,
strength, and reset updates render during the interaction even while the shared
rAF loop is idle, paused, or reduced. Once settled, shared rAF ticks continue to
call `runtime_tick` cheaply, but `sketch.frame` does not enter `draw_scene` or
call `player.draw`; no host image-cache lookup or settled-image draw occurs.
Upload, filter/strength, and reset are the only wake points. `player.draw`
output, background color, filter semantics, PNG snapshot contents,
`window.__imagePlaygroundState` fields, the additive
`window.__imagePlaygroundUpload` diagnostics, and the shared
visibility/reduced-motion lifecycle are preserved.

The page exposes a filter `<select>`, a strength/parameter range, a reset
button, and a PNG export button. All are native keyboard-focusable controls
with accessible names. The filter mapping is:

| UI selection | MoonBit filter | Strength behavior |
| --- | --- | --- |
| Original | source copy | ignored |
| Grayscale | `Gray` | linear mix from source to grayscale |
| Invert | `Invert` | linear mix from source to inverted |
| Threshold | `Threshold(level)` | strength is the level, `0.0..=1.0` |
| Blur | `Blur(radius)` | radius is `strength * 8`, so `0.0..=8` pixels |

Mix filters round `(source * (1 - strength) + filtered * strength)` and clamp
per byte. Reset restores Grayscale at strength `1.0`. The MoonBit
`ImagePlayground` validates strength as finite and within `0.0..=1.0`;
invalid input raises `ImageError::InvalidFilter` without changing the previous
selection.

PNG export uses `downloadCanvasPng` from
`examples/creative_canvas/export-tools.js`, which calls Canvas2D
`toBlob(..., "image/png")` with a `toDataURL` fallback. Export stays on the
browser host; MoonBit has no PNG encoder.

Under `prefers-reduced-motion: reduce`, the page starts paused: the initial
upload draw completes through the Toy's synchronous
`runtime_tick(performance.now())`, explicit filter/strength/reset changes render
synchronously through `request_draw()`, and the shared rAF loop stays paused
until resumed. A visible play/pause control can resume the normal rAF loop; the
loading spinner animation is disabled. The page also follows live preference
changes:
`window.__imagePlaygroundState.reducedMotion` updates on every `change` event,
reduce pauses a running loop, clearing auto-resumes only a preference-caused
pause, and explicit pause/play choices survive preference changes. A page that
starts under reduce stays paused after the preference clears until resumed from
the visible control.

## Sample asset

`examples/image_playground/assets/sample.png` is original, self-generated
artwork:

- 640×360, 8-bit indexed PNG, 256-color palette, opaque RGB;
- 21,845 bytes;
- SHA-256
  `62519a6683aa13898e55a6bc1e8319ce211ce21da10658294e340e0edcdce877`;
- Apache-2.0, same as this repository;
- generated by `scripts/generate-image-asset.mjs`, which uses Playwright
  Chromium to draw Canvas2D artwork, quantizes it with median-cut, and writes an
  indexed PNG with Node's `zlib`.

Regenerate from the repository root:

```sh
npm ci
npx playwright install chromium
node scripts/generate-image-asset.mjs
```

CI does not run the generator and does not download external images. The
committed asset is what smoke tests serve. Browser rasterization and font
fallback can change the generated bytes across platforms, so the SHA-256
identifies the committed file rather than promising byte-for-byte regeneration
on every machine.

## Browser support and limitations

- PNG decoding is broadly supported by modern Chromium, Firefox, and Safari;
  JPEG support is likewise standard. The helper's fallback `<img>` path exists
  for browsers or blob types that `createImageBitmap` cannot handle.
- Canvas2D `getImageData` can be unavailable or expensive for very large
  images; the 64 MiB cap keeps the upload and MoonBit allocation bounded.
- `OffscreenCanvas` is used when present, with a document canvas fallback.
- The page must be served over HTTP(S); opening it from `file://` blocks
  `fetch("./assets/sample.png")` and `app.wasm`.
- MoonBit has **no PNG/JPEG decoder, no `loadImage`, no file or URL access, and
  no native image loader**. It cannot read the asset by itself. The browser
  performs all file loading, decoding, and RGBA extraction.
- There is no MoonBit audio pipeline, MoonBit asset loader, native encoder, or
  native export path yet. Browser image and audio hosts share the budgeted
  helper contract in [`assets.md`](assets.md); the audio example decodes one
  self-generated WAV fixture through that helper.
- Text metrics are host-provided: the typography playground uses Canvas2D
  `measureText`, and MoonBit performs simple line layout. There is no MoonBit
  font decoder, complex shaping, or built-in text measurement; see
  [`typography.md`](typography.md).
- GIF/video/WebP behavior, color profiles, and animation frames are governed by
  the browser decoder; only the first decoded still image is uploaded.

For the video-specific host path, see [`video.md`](video.md). For export
helpers, see the same document and
[`examples/creative_canvas/export-tools.js`](../examples/creative_canvas/export-tools.js).
