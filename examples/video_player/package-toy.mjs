#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "video_player",
  slug: "video-player",
  title: "Video Player",
  extraSourceFiles: [
    ["runtime.js", "examples/creative_canvas/runtime.js"],
    ["export-tools.js", "examples/creative_canvas/export-tools.js"],
    ["assets/sample.webm", "examples/video_player/assets/sample.webm"],
  ],
});
