#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "generative_orbit",
  slug: "generative-orbit",
  title: "Generative Orbit",
  toyScript: "examples/creative_canvas/runtime.js",
  styleSheet: "examples/creative_canvas/style.css",
});
