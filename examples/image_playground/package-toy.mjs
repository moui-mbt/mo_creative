#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "image_playground",
  slug: "image-playground",
  title: "Image Playground",
  extraSourceFiles: [
    ["runtime.js", "examples/creative_canvas/runtime.js"],
    ["export-tools.js", "examples/creative_canvas/export-tools.js"],
    ["image-loader.js", "examples/creative_canvas/image-loader.js"],
    ["assets/sample.png", "examples/image_playground/assets/sample.png"],
  ],
});
