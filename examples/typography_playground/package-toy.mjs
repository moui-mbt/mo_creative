#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "typography_playground",
  slug: "typography-playground",
  title: "Typography Playground",
  extraSourceFiles: [
    ["export-tools.js", "examples/creative_canvas/export-tools.js"],
  ],
});
