import type { ModelInfo } from "./types.ts";

/**
 * Open-source models available via Command Code Go subscription.
 * Premium models (Claude, GPT, Gemini Pro) require the Provider plan ($15/mo).
 */
export const MODEL_CATALOG: ModelInfo[] = [
  // DeepSeek
  {
    id: "deepseek/deepseek-v4-flash",
    object: "model",
    created: 1740000000,
    owned_by: "deepseek",
    permission: [],
    pricing: { input: "0.00000014", output: "0.00000028" },
    context_length: 1_000_000,
  },
  {
    id: "deepseek/deepseek-v4-pro",
    object: "model",
    created: 1740000001,
    owned_by: "deepseek",
    permission: [],
    pricing: { input: "0.000000435", output: "0.00000087" },
    context_length: 1_000_000,
  },

  // Kimi (Moonshot AI)
  {
    id: "moonshotai/Kimi-K2.5",
    object: "model",
    created: 1740000002,
    owned_by: "moonshotai",
    permission: [],
    pricing: { input: "0.0000006", output: "0.000003" },
    context_length: 256_000,
  },
  {
    id: "moonshotai/Kimi-K2.6",
    object: "model",
    created: 1740000003,
    owned_by: "moonshotai",
    permission: [],
    pricing: { input: "0.00000095", output: "0.000004" },
    context_length: 256_000,
  },

  // Qwen
  {
    id: "Qwen/Qwen3.6-Max-Preview",
    object: "model",
    created: 1740000004,
    owned_by: "qwen",
    permission: [],
    pricing: { input: "0.0000013", output: "0.0000078" },
    context_length: 1_000_000,
  },
  {
    id: "Qwen/Qwen3.6-Plus",
    object: "model",
    created: 1740000005,
    owned_by: "qwen",
    permission: [],
    pricing: { input: "0.0000005", output: "0.000003" },
    context_length: 1_000_000,
  },
  {
    id: "Qwen/Qwen3.7-Max",
    object: "model",
    created: 1740000006,
    owned_by: "qwen",
    permission: [],
    pricing: { input: "0.00000125", output: "0.00000375" },
    context_length: 1_000_000,
  },

  // GLM (Zhipu AI)
  {
    id: "zai-org/GLM-5",
    object: "model",
    created: 1740000007,
    owned_by: "zai-org",
    permission: [],
    pricing: { input: "0.00000095", output: "0.00000315" },
    context_length: 200_000,
  },
  {
    id: "zai-org/GLM-5.1",
    object: "model",
    created: 1740000008,
    owned_by: "zai-org",
    permission: [],
    pricing: { input: "0.0000014", output: "0.0000044" },
    context_length: 200_000,
  },

  // Google Gemini (Flash models only - Pro is premium)
  {
    id: "google/gemini-3.1-flash-lite",
    object: "model",
    created: 1740000009,
    owned_by: "google",
    permission: [],
    pricing: { input: "0.00000025", output: "0.0000015" },
    context_length: 1_000_000,
  },
  {
    id: "google/gemini-3.5-flash",
    object: "model",
    created: 1740000010,
    owned_by: "google",
    permission: [],
    pricing: { input: "0.0000015", output: "0.000009" },
    context_length: 1_000_000,
  },

  // MiniMax
  {
    id: "MiniMaxAI/MiniMax-M2.5",
    object: "model",
    created: 1740000011,
    owned_by: "minimaxai",
    permission: [],
    pricing: { input: "0.0000005", output: "0.000002" },
    context_length: 1_000_000,
  },
  {
    id: "MiniMaxAI/MiniMax-M2.7",
    object: "model",
    created: 1740000012,
    owned_by: "minimaxai",
    permission: [],
    pricing: { input: "0.0000003", output: "0.0000012" },
    context_length: 1_000_000,
  },

  // Step
  {
    id: "stepfun/Step-3.5-Flash",
    object: "model",
    created: 1740000013,
    owned_by: "stepfun",
    permission: [],
    pricing: { input: "0.0000001", output: "0.0000003" },
    context_length: 1_000_000,
  },

  // Xiaomi MiMo
  {
    id: "xiaomi/mimo-v2.5",
    object: "model",
    created: 1740000014,
    owned_by: "xiaomi",
    permission: [],
    pricing: { input: "0.0000005", output: "0.000002" },
    context_length: 1_000_000,
  },
  {
    id: "xiaomi/mimo-v2.5-pro",
    object: "model",
    created: 1740000015,
    owned_by: "xiaomi",
    permission: [],
    pricing: { input: "0.000001", output: "0.000004" },
    context_length: 1_000_000,
  },
];

/** Model ID → short aliases that also resolve to it */
const MODEL_ALIASES: Record<string, string> = {
  // DeepSeek
  "deepseek-v4-flash": "deepseek/deepseek-v4-flash",
  "deepseek-v4-pro": "deepseek/deepseek-v4-pro",
  "ds-v4-flash": "deepseek/deepseek-v4-flash",
  "ds-v4-pro": "deepseek/deepseek-v4-pro",

  // Kimi
  "kimi-k2.5": "moonshotai/Kimi-K2.5",
  "kimi-k2.6": "moonshotai/Kimi-K2.6",
  kimi: "moonshotai/Kimi-K2.6",

  // Qwen
  "qwen3.6-max-preview": "Qwen/Qwen3.6-Max-Preview",
  "qwen3.6-plus": "Qwen/Qwen3.6-Plus",
  "qwen3.7-max": "Qwen/Qwen3.7-Max",
  "qwen-max": "Qwen/Qwen3.7-Max",

  // GLM
  "glm-5": "zai-org/GLM-5",
  "glm-5.1": "zai-org/GLM-5.1",

  // Gemini
  "gemini-3.1-flash-lite": "google/gemini-3.1-flash-lite",
  "gemini-3.5-flash": "google/gemini-3.5-flash",

  // MiniMax
  "minimax-m2.5": "MiniMaxAI/MiniMax-M2.5",
  "minimax-m2.7": "MiniMaxAI/MiniMax-M2.7",

  // Step
  "step-3.5-flash": "stepfun/Step-3.5-Flash",

  // MiMo
  "mimo-v2.5": "xiaomi/mimo-v2.5",
  "mimo-v2.5-pro": "xiaomi/mimo-v2.5-pro",
};

/**
 * Resolve a model name to its full Command Code ID.
 * Supports short aliases and passes through full IDs.
 */
export function resolveModel(model: string): string {
  // Direct match in catalog
  if (MODEL_CATALOG.some((m) => m.id === model)) {
    return model;
  }

  // Alias match
  const alias = MODEL_ALIASES[model.toLowerCase()];
  if (alias) return alias;

  // If it already has a / and isn't in our catalog, pass through anyway
  if (model.includes("/")) return model;

  // Unknown model — default to cheapest
  console.warn(`Unknown model "${model}", defaulting to deepseek/deepseek-v4-flash`);
  return "deepseek/deepseek-v4-flash";
}

/** Get the default model */
export function defaultModel(): string {
  return "deepseek/deepseek-v4-flash";
}
