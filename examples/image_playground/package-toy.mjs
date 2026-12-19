#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "image_playground",
  slug: "image-playground",
  title: "Image Playground",
  extraSourceFiles: [
    ["export-tools.js", "examples/creative_canvas/export-tools.js"],
    ["asset-loader.js", "examples/creative_canvas/asset-loader.js"],
    ["image-loader.js", "examples/creative_canvas/image-loader.js"],
    ["assets/sample.png", "examples/image_playground/assets/sample.png"],
  ],
});
