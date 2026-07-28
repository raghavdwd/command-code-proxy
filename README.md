# cmd-proxy

**OpenAI-compatible API proxy for [Command Code](https://commandcode.ai)** — lets you route any OpenAI-compatible tool (Cursor, Continue.dev, OpenCode, etc.) through your **Command Code Go subscription** ($1/mo) to access 16 open-source models.

## How It Works

```
Your Tool (Cursor/Continue/OpenCode/curl)     cmd-proxy (localhost:3030)       api.commandcode.ai
        │                                            │                               │
        │  POST /v1/chat/completions                 │                               │
        │  (OpenAI format)                           │                               │
        ├───────────────────────────────────────────►│                               │
        │                                            │  POST /alpha/generate          │
        │                                            │  (CC internal protocol)        │
        │                                            ├──────────────────────────────►│
        │                                            │                               │
        │                                            │  NDJSON stream                │
        │                                            │◄──────────────────────────────┤
        │                                            │                               │
        │  SSE stream (OpenAI format)                 │                               │
        │◄───────────────────────────────────────────┤                               │
```

The proxy translates between OpenAI's standard API format and Command Code's internal API, **exactly matching** the CLI's request format to pass through anti-proxy detection.

## One-Click Setup (Copy & Paste)

Paste the right block below into your coding agent to configure it for cmd-proxy.

### For OpenCode (AI prompt — paste this into the chat)

Copy this entire block and paste it into OpenCode's chat. It will configure itself:

```
You are setting up cmd-proxy — an OpenAI-compatible proxy that routes through a Command Code Go subscription.

Follow these steps exactly:

1. Check if cmd-proxy is already set up:
   - Is there a `cmd-proxy` directory nearby?
   - Is a server running on http://localhost:3030? (curl -s http://localhost:3030/)

2. If NOT set up yet:
   a. Clone or copy the cmd-proxy project to the current machine
   b. Run `cd cmd-proxy && bun install` to install dependencies
   c. Verify the user has run `cmd login` and has a `~/.commandcode/auth.json` file
   d. Start the server: `bun src/index.ts` (runs on port 3030)
   e. Verify it works: `curl http://localhost:3030/v1/models`

3. Once the server is running, configure yourself to use it:
   - Set `OPENAI_BASE_URL=http://localhost:3030/v1`
   - Set `OPENAI_API_KEY=unused`
   - Set default model to `deepseek/deepseek-v4-flash`
   - (Or `deepseek-v4-flash` — the proxy accepts both)

4. Test by asking the model a simple question.

The proxy supports all open-source models from Command Code:
deepseek/deepseek-v4-flash, deepseek/deepseek-v4-pro, moonshotai/Kimi-K2.5,
moonshotai/Kimi-K2.6, Qwen/Qwen3.6-Max-Preview, Qwen/Qwen3.6-Plus,
Qwen/Qwen3.7-Max, zai-org/GLM-5, zai-org/GLM-5.1, google/gemini-3.1-flash-lite,
google/gemini-3.5-flash, MiniMaxAI/MiniMax-M2.5, MiniMaxAI/MiniMax-M2.7,
stepfun/Step-3.5-Flash, xiaomi/mimo-v2.5, xiaomi/mimo-v2.5-pro
```

### For Cursor

```
Settings → Models → Add Model:
  Provider:  OpenAI
  Name:      deepseek/deepseek-v4-flash
  Base URL:  http://localhost:3030/v1
  API Key:   (anything)
```

### For Continue.dev

Paste this into `~/.continue/config.json`:

```json
{
  "models": [{
    "title": "cmd-proxy (DeepSeek V4)",
    "provider": "openai",
    "model": "deepseek/deepseek-v4-flash",
    "apiBase": "http://localhost:3030/v1",
    "apiKey": "unused"
  }]
}
```

### For OpenCode

```bash
export OPENAI_BASE_URL=http://localhost:3030/v1
export OPENAI_API_KEY=unused
export OPENAI_MODEL=deepseek/deepseek-v4-flash
opencode
```

### For Pi (Oh My Pi / omp / pi-coding-agent)

Paste this into your Pi config (`~/.pi/agent/config.json` or your project's `pi.config.json`):

```json
{
  "provider": "openai",
  "model": "deepseek/deepseek-v4-flash",
  "apiBase": "http://localhost:3030/v1",
  "apiKey": "unused"
}
```

Or use the `pi` CLI directly:

```bash
export PI_PROVIDER=openai
export PI_MODEL=deepseek/deepseek-v4-flash
export PI_API_BASE=http://localhost:3030/v1
pi
```

### For Claude Code / Codestral / aichat / any CLI agent

```bash
# Set these before running your agent:
export OPENAI_API_KEY=unused
export OPENAI_BASE_URL=http://localhost:3030/v1
export OPENAI_MODEL=deepseek/deepseek-v4-flash
```

## Quick Start

```bash
# 1. Make sure you have a Command Code Go subscription and have logged in:
cmd login

# 2. Install & start the proxy
cd cmd-proxy
bun install
bun src/index.ts

# Server starts on http://localhost:3030
```

That's it. The proxy automatically picks up your credentials from `~/.commandcode/auth.json`.

## Usage

### List available models

```bash
curl http://localhost:3030/v1/models
```

### Chat completion (non-streaming)

```bash
curl http://localhost:3030/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek/deepseek-v4-flash",
    "messages": [{"role": "user", "content": "Write a haiku"}]
  }'
```

### Chat completion (streaming)

```bash
curl http://localhost:3030/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek/deepseek-v4-flash",
    "messages": [{"role": "user", "content": "Write a haiku"}],
    "stream": true
  }'
```

### Connecting other tools

| Tool | Configuration |
|------|--------------|
| **Cursor** | Settings → Models → OpenAI → Base URL: `http://localhost:3030/v1` |
| **Continue.dev** | `config.json`: `{"models": [{"provider": "openai", "apiBase": "http://localhost:3030/v1", "model": "deepseek/deepseek-v4-flash"}]}` |
| **OpenCode** | `OPENAI_BASE_URL=http://localhost:3030/v1` |
| **Any OpenAI SDK** | `client = OpenAI(base_url="http://localhost:3030/v1", api_key="unused")` |

## Models Available

All **open-source models** accessible with a Command Code Go subscription ($1/mo):

| Model | Context | Input/Output Price (per MTok) |
|-------|---------|------------------------------|
| `deepseek/deepseek-v4-flash` | 1M | $0.14 / $0.28 |
| `deepseek/deepseek-v4-pro` | 1M | $0.44 / $0.87 |
| `moonshotai/Kimi-K2.5` | 256K | $0.60 / $3.00 |
| `moonshotai/Kimi-K2.6` | 256K | $0.95 / $4.00 |
| `Qwen/Qwen3.6-Max-Preview` | 1M | $1.30 / $7.80 |
| `Qwen/Qwen3.6-Plus` | 1M | $0.50 / $3.00 |
| `Qwen/Qwen3.7-Max` | 1M | $1.25 / $3.75 |
| `zai-org/GLM-5` | 200K | $0.95 / $3.15 |
| `zai-org/GLM-5.1` | 200K | $1.40 / $4.40 |
| `google/gemini-3.1-flash-lite` | 1M | $0.25 / $1.50 |
| `google/gemini-3.5-flash` | 1M | $1.50 / $9.00 |
| `MiniMaxAI/MiniMax-M2.5` | 1M | $0.50 / $2.00 |
| `MiniMaxAI/MiniMax-M2.7` | 1M | $0.30 / $1.20 |
| `stepfun/Step-3.5-Flash` | 1M | $0.10 / $0.30 |
| `xiaomi/mimo-v2.5` | 1M | $0.50 / $2.00 |
| `xiaomi/mimo-v2.5-pro` | 1M | $1.00 / $4.00 |

### Short aliases

You can use short aliases instead of full model IDs:

| Alias | Resolves To |
|-------|------------|
| `deepseek-v4-flash`, `ds-v4-flash` | `deepseek/deepseek-v4-flash` |
| `deepseek-v4-pro`, `ds-v4-pro` | `deepseek/deepseek-v4-pro` |
| `kimi`, `kimi-k2.6` | `moonshotai/Kimi-K2.6` |
| `qwen-max`, `qwen3.7-max` | `Qwen/Qwen3.7-Max` |
| `gemini-3.5-flash` | `google/gemini-3.5-flash` |
| `glm-5.1` | `zai-org/GLM-5.1` |

## Configuration

| Environment Variable | Default | Description |
|---------------------|---------|-------------|
| `COMMANDCODE_API_KEY` | — | API key (overrides `~/.commandcode/auth.json`) |
| `COMMANDCODE_API_BASE` | `https://api.commandcode.ai` | CC API base URL |
| `CMD_PROXY_PORT` | `3030` | Proxy server port |

Or use `--port` flag:

```bash
bun src/index.ts --port 8080
```

## Features

- **OpenAI-compatible** — works with any tool that supports OpenAI's API format
- **Streaming + non-streaming** — full SSE streaming with `reasoning_content` for thinking tokens
- **Tool calls** — full round-trip translation of function/tool calls
- **Model aliasing** — short names or full CC model IDs
- **Usage tracking** — token counts and costs forwarded in responses
- **Auth auto-detection** — reads your existing Command Code credentials

## Project Structure

```
cmd-proxy/
├── src/
│   ├── index.ts         # Entry point, starts the server
│   ├── server.ts        # Hono app with routes + CORS
│   ├── chat.ts          # /v1/chat/completions handler
│   ├── convert.ts       # OpenAI ↔ CC format converters
│   ├── stream.ts        # CC NDJSON parser → OpenAI SSE
│   ├── auth.ts          # Auth resolution
│   ├── models.ts        # Model catalog + aliases
│   └── types.ts         # TypeScript types
├── package.json
└── tsconfig.json
```

## How the Translation Works

### Request (OpenAI → CC)

| OpenAI Field | CC Field |
|-------------|----------|
| `messages[role=system]` | `params.system` (concatenated) |
| `messages[role=user]` | `{ role: "user", content }` |
| `messages[role=assistant]` | Content blocks: `text`, `reasoning`, `tool-call` |
| `messages[role=tool]` | `{ type: "tool-result", ... }` |
| `tools[].function` | `{ name, description, input_schema }` |
| `stream`, `max_tokens`, `temperature` | Passthrough to `params.*` |

### Response (CC NDJSON → OpenAI SSE)

| CC Event | OpenAI Delta |
|----------|-------------|
| `text-delta` | `delta.content` |
| `reasoning-delta` | `delta.reasoning_content` |
| `tool-call` | `delta.tool_calls[]` |
| `finish` | Final chunk with `finish_reason` + `usage` |

## License

MIT
