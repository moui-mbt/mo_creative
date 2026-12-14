#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "frame_player",
  slug: "frame-player",
  title: "Host Frame Player",
  extraSourceFiles: [
    ["export-tools.js", "examples/creative_canvas/export-tools.js"],
  ],
});
