#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "particle_type",
  slug: "particle-type",
  title: "Particle Type",
  styleSheet: "examples/creative_canvas/style.css",
});
