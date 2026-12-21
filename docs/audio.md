# Host audio features and the Toy ABI

This document describes the audio boundary used by
`examples/audio_reactive`. The browser owns all audio I/O, analysis, fixture
decoding, and sound generation. MoonBit owns the visual state and drawing.
There is no MoonBit decoder, native audio backend, or external audio service.

## Signal path

```text
oscillators + seeded noise / decoded assets/sample.wav loop
  -> AudioContext / AnalyserNode
  -> RMS, peak, bass, mid, treble, centroid, 32 FFT bins
  -> runtime_audio_begin / runtime_audio_bin* / runtime_audio_commit
  -> AudioFeatures -> AudioReactiveVisualizer -> p5
```

The page starts silent. `#audio-toggle` creates an `AudioContext` only after a
user gesture, so it does not autoplay. `#audio-source` selects one of two host
signal sources:

- `synth` (default, `Oscillator + seeded noise`) builds a procedural graph;
- `fixture` (`assets/sample.wav loop`) fetches the local fixture, decodes it
  with the browser's `AudioContext.decodeAudioData`, and plays a looping
  `AudioBufferSourceNode` through the same `AnalyserNode`.

Fixture loading uses the shared browser helper `loadAudioBuffer` from
`examples/creative_canvas/asset-loader.js`, which applies an audio budget of
2 MiB and reports stable error codes for invalid URLs or limits, HTTP and
network failures, oversized or empty responses, missing `decodeAudioData`, and
decode failures. See [`assets.md`](assets.md) for the helper contract.

The graph routes both sources into one `masterGain -> analyser -> destination`
chain. The synth voices connect through a `synthBus` gain and the fixture
through a `fixtureGain` gain, so switching sources crossfades rather than
mixing both. The procedural synth graph contains:

- sine oscillators around 55 Hz and 82.41 Hz for the bass voice;
- a triangle oscillator around 220 Hz for the mid voice;
- a low-gain square oscillator around 660 Hz for the high voice;
- a looping noise buffer generated from a fixed 32-bit LCG seed and filtered
  by a band-pass node.

Selecting `fixture` while sound is disabled stays silent and does not fetch or
decode; enabling sound creates the graph (if needed), resumes the context,
fetches `./assets/sample.wav`, decodes the WAV, and starts the loop. Selecting
`fixture` after sound is enabled decodes asynchronously while the existing
oscillator/noise signal continues, then routes to the fixture loop. A
successful decode is cached: later source switches and mute/unmute reuse the
`AudioBuffer` without another fetch, and each re-enable creates a new looping
`AudioBufferSourceNode`. Muting stops the fixture source, clears the synth
pattern timer, and ramps `masterGain` to zero so no hidden loop keeps running.
A source switch clears the previous
enable error; a failed fixture decode is cleared when the user switches away
and back to `fixture` or retries enable. Fixture failures publish a stable
`fixtureErrorCode` (`http-error`, `decode-failed`, `too-large`, `empty`,
`fetch-failed`, `aborted`, or `invalid-limit`) alongside the human-readable
`fixtureError`.

## Page lifecycle

The synth pattern timer is created only after sound is enabled and the context
is running; each 220 ms tick advances `patternStep` and retunes the mid/bass
oscillators and noise gain. Muting clears the timer as well as stopping the
fixture source.

When the document becomes hidden (`visibilitychange`) or the page fires
`pagehide`, the Toy stops the pattern timer and any looping fixture source,
then suspends a running `AudioContext` so no Web Audio graph keeps playing in
a background tab or bfcache entry. `visibilitychange` back to visible and a
persisted `pageshow` resume the context when sound is enabled, reapply the
source routing and master gain, restart the cached fixture loop, and restart
the pattern timer without another fixture fetch. A muted context is not
resumed by page visibility; the next enable resumes it. Lifecycle transitions
are serialized so rapid hide/show events cannot leave stale loops or timers,
and suspend/resume failures are caught and reported through `audioError`
instead of becoming uncaught page errors. Diagnostics include
`lifecycleHidden`, `patternTimerActive`, and `patternStep`.

There is no downloaded music, sound effect, or external media file. The only
audio asset is the repository's self-generated fixture:

- `examples/audio_reactive/assets/sample.wav` is canonical RIFF/WAVE signed
  16-bit little-endian PCM, mono, 44,100 Hz, 2.0 seconds (88,200 frames),
  176,444 bytes, SHA-256
  `24fabde4b1170de0c2e12e5ac54fc381f7b215090e7de304b00ac21d06e8aa82`;
- `scripts/generate-audio-asset.mjs` synthesizes it deterministically from a
  fixed LCG seed with exact half-Hz oscillator cycles and a beat/eighth-note
  grid aligned to the 2.0 second loop boundary;
- `examples/audio_reactive/assets/README.md` records provenance, size,
  format, license, and regeneration.

The browser `AudioContext`, `decodeAudioData`, oscillator scheduling, and
audible output are host features. `decodeAudioData` is a browser decoder;
MoonBit never reads the WAV bytes, receives samples or handles, or sees the
source format. The fixture is optional: the procedural synth and fallback
paths work without loading the file.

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
script owns the Web Audio graph, source switching, fixture fetch/decode, and
analysis, and registers frame/ready hooks. The browser publishes diagnostic
state through `window.__audioReactiveState` and `window.__audioReactiveInfo`,
including `audioSource`, `audioEnabled`, `audioMode`, `contextState`,
`contextSampleRate`, `lifecycleHidden`, `patternTimerActive`, `patternStep`,
`audioPackets`, `featurePackets`, `fftBins`, fixture diagnostics (`fixtureUrl`,
`fixtureState`, `fixtureDecoded`, `fixtureBytes`, `fixtureErrorCode`,
`fixtureSampleRate`, `fixtureChannels`, `fixtureDuration`, `fixtureLoop`,
`fixturePlaying`, `fixtureFetches`, `fixtureError`), the latest smoothed
features, controls, and animation state. `fixtureSampleRate` is the decoded
`AudioBuffer` rate, which follows the `AudioContext` sample rate; the WAV file
itself is 44,100 Hz and browsers may resample it during `decodeAudioData`.
The `lastFeature.source` field is `Web Audio AnalyserNode` for the procedural
synth and `Web Audio AnalyserNode · assets/sample.wav loop` when the fixture
loop is driving the analyser. These are browser diagnostics, not a public
MoonBit API.

Games that opt in through `data-ambient-score` also get a shared procedural
pentatonic score: a soft drone plus patterned triangle notes, with intensity
driven by the published game state (`music_level` and `muted`). It starts only
after a user gesture and reports `window.__moCreativeScore`. The synthesizer
uses no audio files and stays off unless the page asks for it. The shared
runtime suspends this optional score with hidden/pagehide lifecycle state,
resumes it on visible/persisted `pageshow`, suppresses cues while
lifecycle-hidden, and publishes additive `window.__moCreativeScoreLifecycle`;
see [`docs/api.md`](api.md).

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
output for silent and packet-driven sequences, including a deterministic
fixture-like loop spectrum sequence with bass transients and broadband bins.

## Synthetic fallback

Before the user enables sound, when `AudioContext` is unavailable, or when
enabling fails (including a fixture fetch/decode failure), the host sends
deterministic synthetic features derived from animation time. This keeps the
visualizer interactive and smoke-testable without autoplay permission. The
status line identifies the source as `synthetic fallback`; after a successful
user gesture it identifies `Web Audio AnalyserNode` or the fixture loop label.

If fixture loading or decoding fails after sound is already enabled, the
oscillator/noise signal stays active and analysed, the host reports the error
in `audioStatus`, `fixtureState`, `fixtureErrorCode`, and `fixtureError`, and
switching to `synth` keeps the running graph intact. A failed enable from
fixture mode leaves the synthetic fallback active rather than partially
replacing the observation.

The fallback is not a simulated audio decoder and is not evidence that a
platform can play or analyse audio. It is a deterministic visual test signal.

## Accessibility and reduced motion

The page exposes native buttons, a labeled audio-source select, a labeled
range, and a labeled palette select. The canvas has an accessible name,
description, and keyboard shortcut metadata. Space/P pauses while the canvas
is focused; Tab reaches the animation and audio buttons, audio-source select,
intensity slider, and palette selector.

`prefers-reduced-motion: reduce` starts the visualizer paused. The initial
wasm frame is still painted, and the visible playback control can resume
explicitly. Creating the `AudioContext` remains a user action and is not
triggered by reduced-motion startup. Live preference changes update
`window.__audioReactiveInfo.paused` and `reduced`: reduce pauses running visual
motion, clearing auto-resumes only preference-caused pauses, and explicit
pause/play choices survive preference changes. A startup under reduce remains
paused after a later clear until resumed from the visible control.

## Test coverage

The example is covered by:

- native and wasm-gc tests for feature clamping/copying, smoothing, transient
  detection, history, control bounds, deterministic recorder output, and a
  fixture-like loop spectrum sequence;
- `npm run smoke` for the Toy page, packet counts, 32 bins, fallback before
  audio, lazy fixture selection before enable, `decodeAudioData` and looping
  `AudioBufferSourceNode` diagnostics (bytes, sample rate, channels, duration,
  loop/play state, one fetch), normalized non-zero fixture features, cached
  fixture restart, source switching that stops the loop, mute returning to the
  fallback and stopping playback plus clearing the pattern timer, re-enable
  restarting the cached loop, hiding the document suspending `AudioContext`
  and stopping the timer/fixture while freezing runtime ticks, audio packets,
  and `patternStep`, visible restore resuming the cached loop without refetch
  and advancing packets/pattern steps, persisted `pagehide`/`pageshow`
  suspend/resume parity, muted visibility staying suspended until explicit
  re-enable, intensity/palette controls, and non-blank Canvas2D output
  without page errors;
- browser smoke failure coverage with a routed HTTP 404 for `sample.wav`
  (`fixtureState = "error"`, `fixtureErrorCode = "http-error"`, zero bytes,
  error UI, synthetic fallback) and an invalid WAV body
  (`fixtureErrorCode = "decode-failed"`, decoded byte count, error UI,
  synthetic fallback), followed by recovery when switching back to `synth`;
- `npm run perf` and `npm run a11y` through the dynamic showcase manifest;
- package validation for the staged Toy files including the shared
  `runtime.js`, `asset-loader.js`, and `assets/sample.wav`, relative paths,
  the 2 MiB audio budget and asset metadata, `index.html` at or below 1 MiB,
  and the complete package at or below 50 MiB.

The browser smoke does not compare sound output or certify a codec/device
matrix. MoonBit still has no audio decoder or MoonBit asset loader; fixture I/O
stays in the browser host under [`assets.md`](assets.md). Bilibili Toy upload
and video publication remain owner actions.
