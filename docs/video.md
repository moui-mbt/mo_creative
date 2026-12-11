# Host frames, pixels, and export

Mo Creative does **not** decode or encode media in MoonBit. The video-like
pipeline is deliberately split:

1. the browser or native host produces or decodes RGBA8 frames;
2. the host passes the bytes across the wasm boundary;
3. MoonBit copies them into `p5.Image` and draws with
   `Surface::draw_image`;
4. the browser host may export the canvas as PNG or record it as WebM.

The frame player labels this contract directly:
**“host-supplied frames, no built-in decoder”**.

## Frame contract

- Pixels are straight RGBA8, four bytes per pixel, in row-major order starting
  at the top-left pixel.
- `rgba.length()` must equal `width * height * 4`.
- Dimensions must be non-negative and the RGBA buffer may not exceed 64 MiB.
- `Image::from_rgba` copies the input, so later host writes cannot mutate the
  MoonBit image.
- `to_rgba` returns an independent copy. `copy` is a deep copy; mutable pixels
  are never shared.
- Pixel coordinates are zero-based. Out-of-bounds reads and writes raise
  `ImageError::OutOfBounds(x, y)`.
- Alpha is composited by the drawing backend according to the current surface
  contract. The reference Canvas2D Toy uses `source-over` and scales with the
  surface's smoothing setting.

`Image` is a pixel container, not a PNG/JPEG/video decoder. Hosts remain
responsible for obtaining frames from a camera, video element, file decoder,
worker, or procedural generator.

## MoonBit usage

```moonbit
///|
fn draw_host_frame(
  sketch : @p5.Sketch,
  width : Int32,
  height : Int32,
  rgba : Bytes,
) -> Unit raise @p5.ImageError {
  let image = @p5.Image::from_rgba(width, height, rgba)
  sketch.background(@p5.Color::rgb(3.0, 7.0, 18.0))
  sketch.image(image, 0.0, 0.0, width=sketch.width, height=sketch.height)
}
```

Reading and writing a pixel:

```moonbit
let image = @p5.Image::from_rgba(2, 1, b"\x10\x20\x30\xFF\x40\x50\x60\x80")
let top_left = image.get_pixel(0, 0)
image.set_pixel(1, 0, @p5.Rgba::new(255, 128, 0, a=128))
let independent_bytes = image.to_rgba()
```

`Sketch::image` defaults `width` and `height` to the image's pixel dimensions.
Passing a different rectangle scales the image; `opacity` is clamped to
`0..=1`, and `tint` is forwarded to the surface's tint implementation.

## Reference Toy bridge

`examples/frame_player/toy_wasm` exposes the following wasm-gc reference ABI:

```text
toy_frame_begin(width, height)
toy_frame_chunk(offset, w0, w1, w2, w3, w4, w5, w6, w7)
toy_frame_end()
toy_last_frame_ok()
```

Each chunk carries 32 RGBA bytes as eight little-endian 32-bit words. `offset`
is the byte offset in the staging buffer; the final chunk may contain unused
padding. `toy_frame_end` validates the staging data through
`Image::from_rgba`; invalid dimensions or lengths leave the previous frame
intact and report failure to the host.

The browser side in `examples/frame_player/toy_source/toy.js` generates frames,
chunks them, and uploads at about 30 fps. Playback state, speed, and pattern are
forwarded to MoonBit, while frame generation remains in JavaScript.

## PNG snapshot

The reusable helper is `examples/creative_canvas/export-tools.js`:

```js
import { downloadCanvasPng } from "./export-tools.js";

await downloadCanvasPng(canvas, "host-frame-player.png");
```

It prefers `canvas.toBlob(..., "image/png")`, falls back to `toDataURL`, and
downloads the resulting blob. It is a browser Canvas2D utility; there is no
MoonBit PNG encoder.

## WebM recording

```js
import { createWebmRecorder, inspectExportSupport } from "./export-tools.js";

const support = inspectExportSupport(canvas);
if (!support.webm) {
  console.warn(support.reason);
} else {
  const recorder = createWebmRecorder(canvas, {
    fps: 30,
    filename: "host-frame-player.webm",
  });
  recorder.start();
  // Later:
  const result = await recorder.stop();
  console.log(result.bytes, result.mimeType);
}
```

The helper uses `canvas.captureStream(fps)` plus `MediaRecorder`, preferring
VP9 WebM, then VP8 WebM, then plain WebM. It reports unsupported environments
with a readable reason, rejects empty output, and does not silently fail. The
frame player disables its WebM button and shows the reason when support is
missing.

## Browser compatibility

- PNG canvas snapshots are broadly available in modern browsers; the fallback
  path requires `toDataURL`.
- WebM recording depends on `MediaRecorder`, `canvas.captureStream`, and a
  supported WebM MIME type. Availability varies by browser, platform, codec
  build, and headless environment.
- Playwright Chromium smoke checks **capability detection and control state**,
  not whether a particular CI browser can produce a stable recording. Actual
  recording is a manual/browser-dependent step.
- Other sketch pages can reuse `export-tools.js`; the frame player is the
  reference integration.

## Limitations

- No built-in video file decoding, image decoding, or MoonBit-side playback.
- No native PNG/WebM encoder or native export path.
- No audio pipeline, asset loader, image filter, or `loadImage`.
- WebM recording can be unavailable or unstable in some headless/CI browsers;
  unsupported states must be surfaced, never hidden.

For deterministic native coverage, `examples/frame_player/sketch` supplies
synthetic RGBA frames and asserts dimensions, pixel digests, `draw_image`
arguments, validation behavior, and playback state without a browser.
