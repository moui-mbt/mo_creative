#!/usr/bin/env node

import { packageToy } from "../../scripts/package-toy-lib.mjs";

packageToy({
  example: "moon_runner",
  slug: "moon-runner",
  title: "Moon Runner",
});
