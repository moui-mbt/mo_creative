#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "p5_playground",
  slug: "p5-playground",
  title: "P5 Playground",
  extraSourceFiles: [
    ["runtime.js", "examples/creative_canvas/runtime.js"],
  ],
});
