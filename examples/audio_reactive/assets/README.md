# Sample audio asset

`sample.wav` is a **self-generated** 2.0 second deterministic loop. It contains
no third-party music, sound effect, recording, or sample library. Every tone,
envelope, and noise burst is synthesized by `scripts/generate-audio-asset.mjs`
from a fixed 32-bit LCG seed; no external inputs are read.

Regenerate it from the repository root:

```sh
node scripts/generate-audio-asset.mjs
```

The generator is pure Node.js and requires no FFmpeg or browser dependency. CI
does not regenerate the file; the committed asset is used directly. The format
is canonical RIFF/WAVE signed 16-bit little-endian PCM, mono, 44,100 Hz, 88,200
frames, and 176,444 bytes (under the 320 KiB budget) with peak 0.704 and RMS
0.225. The committed file has SHA-256
`24fabde4b1170de0c2e12e5ac54fc381f7b215090e7de304b00ac21d06e8aa82`.
The generator is deterministic and regenerating it reproduces the same bytes on
the same Node.js engine; the published SHA-256 identifies the committed
artifact.

The loop is designed for seamless repetition at 2.0 seconds: oscillator
frequencies are exact multiples of 0.5 Hz (integer cycles over the loop), the
2.0 second span contains four 0.5 second beats and eight 0.25 second
high-frequency/noise accents, and the decays finish near zero at the loop
boundary so the next beat starts cleanly. The noise bursts use a deterministic
LCG sequence aligned to the eighth-note grid.

The browser host fetches `./assets/sample.wav` through the shared
`loadAudioBuffer` helper in `examples/creative_canvas/asset-loader.js`
(2 MiB audio budget), decodes it with `AudioContext.decodeAudioData`, and plays
a looping `AudioBufferSourceNode` through the existing `AnalyserNode` graph.
The shared loader contract is documented in
[`docs/assets.md`](../../../docs/assets.md). MoonBit never receives samples or
handles and still has no audio decoder; the host sends only normalized `0..=1`
feature packets. Browsers may resample the 44,100 Hz WAV to the current
`AudioContext` sample rate during `decodeAudioData`; the buffer diagnostics
therefore report the decoded/resampled rate.

License: self-generated content, no third-party assets. It is distributed with
the repository under the project's Apache-2.0 license.
