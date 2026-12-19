# Image playground sample asset

`sample.png` is original, self-generated artwork created for this repository
by `scripts/generate-image-asset.mjs`. It contains no downloaded or
third-party imagery, footage, fonts, or textures.

- Dimensions: 640 × 360
- Format: 8-bit indexed PNG, 256-color palette, opaque RGB
- Contents: gradient sky, deterministic star field, grid, planet, geometry,
  color swatches, and rendered text
- License: Apache-2.0, the same license as this repository
- Committed size: 21,845 bytes
- SHA-256:
  `62519a6683aa13898e55a6bc1e8319ce211ce21da10658294e340e0edcdce877`

Regenerate it from the repository root:

```sh
npm ci
npx playwright install chromium
node scripts/generate-image-asset.mjs
```

The generator uses Playwright Chromium, draws the artwork on a 640×360
Canvas2D, quantizes it to a 256-color median-cut palette, and writes an indexed
PNG with Node's `zlib`. CI does not run the generator and never downloads
external images; it tests the committed asset.

The drawing commands are deterministic, but the generated file is a binary
artifact whose byte-for-byte output can vary if the browser rasterizer,
font fallback, or platform text rendering changes. The SHA-256 above identifies
the committed asset rather than a cross-platform byte-stability promise.

Image Playground fetches this file through `loadImageRgba`, which uses the
shared `asset-loader.js` contract: an 8 MiB compressed-image budget, a 64 MiB
decoded RGBA cap, preserved response Content-Type, and stable error codes. See
[`docs/assets.md`](../../../docs/assets.md).
