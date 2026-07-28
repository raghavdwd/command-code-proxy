#!/usr/bin/env bun
import { createApp } from "./server.ts";

const DEFAULT_PORT = 3030;
const ENV_PORT = process.env.CMD_PROXY_PORT;

// Parse CLI args for --port
let port = DEFAULT_PORT;
const portArgIndex = process.argv.indexOf("--port");
if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
  const parsed = parseInt(process.argv[portArgIndex + 1]!, 10);
  if (!isNaN(parsed)) port = parsed;
} else if (ENV_PORT) {
  const parsed = parseInt(ENV_PORT, 10);
  if (!isNaN(parsed)) port = parsed;
}

const app = createApp();

console.log(`\n  🚀 cmd-proxy v0.1.0`);
console.log(`  ───────────────────`);
console.log(`  Server:  http://localhost:${port}`);
console.log(`  Models:  http://localhost:${port}/v1/models`);
console.log(`  Chat:    POST http://localhost:${port}/v1/chat/completions`);
console.log(`  ───────────────────`);
console.log(`  Connect any OpenAI-compatible tool at:`);
console.log(`  ${`http://localhost:${port}/v1`}\n`);

Bun.serve({
  port,
  fetch: app.fetch,
});
