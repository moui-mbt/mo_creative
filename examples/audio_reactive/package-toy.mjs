#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "audio_reactive",
  slug: "audio-reactive-visualizer",
  title: "Audio Reactive Visualizer",
  extraSourceFiles: [
    ["assets/sample.wav", "examples/audio_reactive/assets/sample.wav"],
  ],
});
