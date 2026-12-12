///|
using @sketch {type AudioFeatures, type AudioReactiveVisualizer}

///|
fn test_features(
  rms~ : Double,
  bass~ : Double,
  mid~ : Double,
  treble~ : Double,
) -> AudioFeatures {
  let fft : Array[Double] = []
  for index in 0..<32 {
    fft.push(index.to_double() / 32.0 * bass)
  }
  AudioFeatures::new(
    rms~,
    peak=rms * 1.4,
    bass~,
    mid~,
    treble~,
    centroid=0.42,
    fft~,
  )
}

///|
test "audio features clamp, copy, and normalize to 32 bins" {
  let fft : Array[Double] = [0.2, 2.0, -1.0, 0.5]
  let features = AudioFeatures::new(
    rms=2.0,
    peak=-1.0,
    bass=0.8,
    mid=0.4,
    treble=0.2,
    centroid=3.0,
    fft~,
  )
  assert_eq(features.fft_bins(), 32)
  assert_eq(features.rms, 1.0)
  assert_eq(features.peak, 0.0)
  assert_eq(features.centroid, 1.0)
  assert_eq(features.fft[0], 0.2)
  assert_eq(features.fft[1], 1.0)
  assert_eq(features.fft[2], 0.0)
  assert_eq(features.fft[3], 0.5)
  assert_eq(features.fft[31], 0.0)
  fft[0] = 0.9
  assert_eq(features.fft[0], 0.2)
}

///|
test "silent visualizer draws a non-empty deterministic frame" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
  let visualizer = AudioReactiveVisualizer::new()
  visualizer.setup(sketch)
  visualizer.update(1.0 / 60.0)
  visualizer.draw(sketch)
  assert_eq(visualizer.fft_bins(), 32)
  assert_eq(visualizer.frame_count(), 1)
  assert_eq(visualizer.packet_count(), 0)
  let events = recorder.snapshot()
  assert_true(events.length() > 100)
  assert_true(
    events.any(event => event.contains("AUDIO REACTIVE / HOST WEB AUDIO FFT")),
  )
  assert_true(events.any(event => event.contains("NO MOONBIT DECODER")))
}

///|
test "audio packets smooth, detect bass transients, and update history" {
  let visualizer = AudioReactiveVisualizer::new()
  visualizer.push(test_features(rms=0.12, bass=0.06, mid=0.08, treble=0.04))
  let initial_bass = visualizer.smooth_bass()
  visualizer.push(test_features(rms=0.9, bass=0.8, mid=0.6, treble=0.5))
  assert_true(visualizer.smooth_bass() > initial_bass)
  assert_true(visualizer.smooth_bass() < 0.8)
  assert_true(visualizer.beat() > 0.9)
  assert_true(visualizer.pulse() > 0.0)
  assert_eq(visualizer.packet_count(), 2)
  assert_eq(visualizer.features().fft_bins(), 32)
  visualizer.update(1.0 / 60.0)
  assert_true(visualizer.beat() < 1.0)
  assert_eq(visualizer.frame_count(), 1)
}

///|
test "intensity and palette setters clamp controls" {
  let visualizer = AudioReactiveVisualizer::new()
  visualizer.set_intensity(0.0)
  assert_eq(visualizer.intensity(), 0.25)
  visualizer.set_intensity(99.0)
  assert_eq(visualizer.intensity(), 2.5)
  visualizer.set_intensity(1.0)
  assert_eq(visualizer.intensity(), 1.0)
  visualizer.set_palette(-4)
  assert_eq(visualizer.palette(), 0)
  visualizer.set_palette(9)
  assert_eq(visualizer.palette(), 2)
}

///|
test "same audio sequence produces the same recorder output" {
  let left_recorder = @p5.Recorder::new()
  let right_recorder = @p5.Recorder::new()
  let left = @p5.Sketch::new(left_recorder as &@p5.Surface, 960.0, 540.0)
  let right = @p5.Sketch::new(right_recorder as &@p5.Surface, 960.0, 540.0)
  let left_visualizer = AudioReactiveVisualizer::new()
  let right_visualizer = AudioReactiveVisualizer::new()
  let left_features = test_features(rms=0.5, bass=0.4, mid=0.3, treble=0.2)
  let right_features = test_features(rms=0.5, bass=0.4, mid=0.3, treble=0.2)
  left_visualizer.push(left_features)
  right_visualizer.push(right_features)
  left_visualizer.update(1.0 / 60.0)
  right_visualizer.update(1.0 / 60.0)
  left_visualizer.draw(left)
  right_visualizer.draw(right)
  assert_eq(left_recorder.snapshot(), right_recorder.snapshot())
}
