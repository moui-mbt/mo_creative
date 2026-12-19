# Sample video asset

`sample.webm` is a **self-generated** 3.2 second programmatic motion graphic.
It contains no third-party footage, music, or imagery. The moving spiral
gradient and the two title lines were rendered with FFmpeg from generated
filters and the system DejaVu Sans font; no font file is embedded in the video.

Regenerate it from the repository root:

```sh
node scripts/generate-video-asset.mjs
```

The generator requires FFmpeg with `libvpx-vp9` and `drawtext` support. CI does
not run it; the committed asset is used directly. The output is VP9 WebM,
480x270, 30 fps, no audio, and is budgeted below 300 KiB. Cues are written at
the front of the file for seeking. The committed file is 36,176 bytes with
SHA-256
`d77d7900ed48c527c5b3747a0fd2ed969319c363c996708c1d44db6e4be50852`.
The page samples the decoded video to 320x180 RGBA frames before uploading
them to MoonBit.

The programmatic source animation is deterministic, but libvpx/Matroska is not
byte-stable: a regenerated file can differ in encoder decisions and
Segment/Track UIDs, and therefore in byte hash, while representing the same
3.2 second motion graphic. The published SHA-256 identifies the committed
artifact; do not use it as a byte-for-byte regeneration guarantee across
FFmpeg/libvpx versions.

The player needs an HTTP server that supports byte ranges for reliable seeking.
`npm run serve` serves the built showcase with `Accept-Ranges: bytes` and
partial responses; Python's `http.server` does not.

License: self-generated content, no third-party assets. It is distributed with
the repository under the project's Apache-2.0 license.

The Video Player loads this file through a browser `<video>` element. Packaging
and showcase validation classify `.webm` as a video asset under the shared
8 MiB video budget, recorded in package asset metadata; see
[`docs/assets.md`](../../../docs/assets.md).
