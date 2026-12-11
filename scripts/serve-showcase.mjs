#!/usr/bin/env node

import { startServer } from "./showcase-harness.mjs";

const port = Number(process.env.PORT ?? process.argv[2] ?? 8080);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`Invalid port: ${process.env.PORT ?? process.argv[2]}`);
  process.exit(1);
}

const { server, origin } = await startServer({ port });
console.log(`Mo Creative showcase: ${origin}/`);
console.log("Byte-range requests are enabled so WebM video seeking works.");
console.log("Press Ctrl+C to stop.");

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
