# Host audio features and the Toy ABI

This document describes the audio boundary used by
`examples/audio_reactive`. The browser owns all audio I/O, analysis, and
sound generation. MoonBit owns the visual state and drawing. There is no
MoonBit decoder, audio asset, native audio backend, or external audio service.

## Signal path

```text
oscillators + seeded noise
  -> AudioContext / AnalyserNode
  -> RMS, peak, bass, mid, treble, centroid, 32 FFT bins
  -> runtime_audio_begin / runtime_audio_bin* / runtime_audio_commit
  -> AudioFeatures -> AudioReactiveVisualizer -> p5
```

The page starts silent. `#audio-toggle` creates an `AudioContext` only after a
user gesture, so it does not autoplay. The graph contains:

- sine oscillators around 55 Hz and 82.41 Hz for the bass voice;
- a triangle oscillator around 220 Hz for the mid voice;
- a low-gain square oscillator around 660 Hz for the high voice;
- a looping noise buffer generated from a fixed 32-bit LCG seed and filtered
  by a band-pass node.

There is no downloaded music, sound effect, or media file. The browser
`AudioContext`, oscillator scheduling, and audible output are host features.

`AnalyserNode` uses `fftSize = 1024`, `smoothingTimeConstant = 0.72`, a
`-92..-12` dB range, and the current device sample rate. The host maps the
frequency data into normalized features:

- `rms`: root-mean-square of the time-domain window, scaled and clamped to
  `0..=1`;
- `peak`: absolute sample peak, scaled and clamped to `0..=1`;
- `bass`: average energy in the 20–250 Hz range;
- `mid`: average energy in the 250–2000 Hz range;
- `treble`: average energy in the 2000–8000 Hz range;
- `centroid`: energy-weighted spectral centroid normalized to Nyquist;
- `fft`: exactly 32 log-spaced bands from 30 Hz to Nyquist.

Every value is clamped to `0..=1`. Non-finite values become `0` before they
reach MoonBit. The exact smoothing, exponent, and analyser settings are
implementation details of this example, not a portable audio specification.

## Runtime ABI

The host sends one packet per animation frame. The packet is intentionally
staged so an incomplete or invalid update cannot partially replace the previous
observation.

```text
runtime_audio_begin(rms, peak, bass, mid, treble, centroid)
runtime_audio_bin(index, value)                    // index 0..31, in order
runtime_audio_commit() -> 1 on success, 0 on failure
```

`runtime_audio_begin` starts a packet and records the six scalar features.
`runtime_audio_bin` accepts only the next expected index and clamps the bin value to
`0..=1`. `runtime_audio_commit` succeeds only when exactly 32 bins have arrived and
no bin was rejected; otherwise it returns `0`, marks the packet invalid, and
leaves the previous visual state intact. `runtime_audio_last_ok` reports the last
packet validity.

The composition root also exports:

```text
runtime_set_intensity(value)   runtime_set_palette(code)
runtime_audio_packets()        runtime_audio_fft_bins()
runtime_audio_rms()            runtime_audio_bass()
runtime_audio_mid()            runtime_audio_treble()
runtime_audio_beat()           runtime_audio_pulse()
runtime_audio_energy()         runtime_audio_intensity()
runtime_audio_palette()        runtime_frame_count()
runtime_tick(now_ms)           _start()
```

The shared `examples/browser_canvas/runtime.js` owns fetch/instantiate,
Canvas2D, the rAF driver, lifecycle cleanup, and raw input forwarding. The Toy
script only analyses Web Audio and registers frame/ready hooks. The browser
publishes diagnostic state through
`window.__audioReactiveState` and `window.__audioReactiveInfo`, including
`audioEnabled`, `audioMode`, `audioPackets`, `featurePackets`, `fftBins`,
the latest smoothed features, controls, and animation state. These are browser
diagnostics, not a public MoonBit API.

Games that opt in through `data-ambient-score` also get a shared procedural
pentatonic score: a soft drone plus patterned triangle notes, with intensity
driven by the published game state (`music_level` and `muted`). It starts only
after a user gesture and reports `window.__moCreativeScore`. The synthesizer
uses no audio files and stays off unless the page asks for it.

## MoonBit state and drawing

`examples/audio_reactive/sketch` exports:

- `AudioFeatures`: `rms`, `peak`, `bass`, `mid`, `treble`, `centroid`, and
  `fft`; construction clamps and normalizes the array to exactly 32 bins and
  copies its input;
- `AudioReactiveVisualizer`: smoothing, bass transient detection, pulse decay,
  seeded energy history, intensity/palette controls, and `setup` / `update` /
  `draw`;
- getters for smoothed features, beat, pulse, energy, packet/frame counts, and
  controls.

The visualizer does not read a file, create an `AudioContext`, decode samples,
or know the source format. It receives only finite normalized numbers. Its
headless tests use `p5.Recorder` and assert non-empty deterministic drawing
output for silent and packet-driven sequences.

## Synthetic fallback

Before the user enables sound, or when `AudioContext` is unavailable, the host
sends deterministic synthetic features derived from animation time. This keeps
the visualizer interactive and smoke-testable without autoplay permission. The
status line identifies the source as `synthetic fallback`; after a successful
user gesture it identifies `Web Audio AnalyserNode`.

The fallback is not a simulated audio decoder and is not evidence that a
platform can play or analyse audio. It is a deterministic visual test signal.

## Accessibility and reduced motion

The page exposes native buttons, a labeled range, and a labeled select. The
canvas has an accessible name, description, and keyboard shortcut metadata.
Space/P pauses while the canvas is focused; Tab reaches the animation and audio
buttons, intensity slider, and palette selector.

`prefers-reduced-motion: reduce` starts the visualizer paused. The initial
wasm frame is still painted, and the visible playback control can resume
explicitly. Creating the `AudioContext` remains a user action and is not
triggered by reduced-motion startup.

## Test coverage

The example is covered by:

- native and wasm-gc tests for feature clamping/copying, smoothing, transient
  detection, history, control bounds, and deterministic recorder output;
- `npm run smoke` for the Toy page, packet counts, 32 bins, fallback before
  audio, the user-gesture audio toggle, intensity/palette controls, and
  non-blank Canvas2D output;
- `npm run perf` and `npm run a11y` through the dynamic showcase manifest;
- package validation for the staged Toy files including the shared
  `runtime.js`, relative paths,
  `index.html` at or below 1 MiB, and the complete package at or below 50 MiB.

The browser smoke does not compare sound output or certify a codec/device
matrix. Bilibili Toy upload and video publication remain owner actions.
