import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleChatCompletions } from "./chat.ts";
import { MODEL_CATALOG } from "./models.ts";
import type { ModelInfo } from "./types.ts";

/**
 * Create and configure the Hono app.
 */
export function createApp(): Hono {
  const app = new Hono();

  // CORS — allow any origin (local proxy)
  app.use("*", cors());

  // Health check
  app.get("/", (c) => {
    return c.json({
      service: "cmd-proxy",
      version: "0.1.0",
      docs: "/v1/models",
    });
  });

  // List available models
  app.get("/v1/models", (c) => {
    const models: ModelInfo[] = MODEL_CATALOG.map((m) => ({
      ...m,
      object: "model",
    }));

    return c.json({
      object: "list",
      data: models,
    });
  });

  // Chat completions
  app.post("/v1/chat/completions", handleChatCompletions);

  return app;
}
