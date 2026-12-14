#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "generative_orbit",
  slug: "generative-orbit",
  title: "Generative Orbit",
  styleSheet: "examples/creative_canvas/style.css",
});
