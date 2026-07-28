import type { Context } from "hono";
import type {
  OpenAiChatRequest,
  OpenAiCompletionResponse,
  OpenAiStreamChunk,
} from "./types.ts";
import { openAiToCcRequest, createToolCallAccumulator } from "./convert.ts";
import { parseCcBuffer, translateCcEvents, collectNonStreamingResponse } from "./stream.ts";
import { resolveApiKey } from "./auth.ts";
import { resolveModel } from "./models.ts";

const CC_API_BASE = process.env.COMMANDCODE_API_BASE ?? "https://api.commandcode.ai";
const CC_GENERATE_ENDPOINT = `${CC_API_BASE}/alpha/generate`;

/**
 * Handle POST /v1/chat/completions
 */
export async function handleChatCompletions(c: Context) {
  try {
    const rawBody = await c.req.json();
    const openAiReq = rawBody as OpenAiChatRequest;

    // Validate required fields
    if (!openAiReq.messages || !Array.isArray(openAiReq.messages) || openAiReq.messages.length === 0) {
      return c.json(
        { error: { message: "messages is required and must be a non-empty array", type: "invalid_request_error", code: 400 } },
        400,
      );
    }

    // Resolve API key
    let apiKey: string;
    try {
      apiKey = resolveApiKey();
    } catch (e) {
      return c.json(
        {
          error: {
            message: (e as Error).message,
            type: "authentication_error",
            code: 401,
          },
        },
        401,
      );
    }

    // Convert request to CC format
    const { body: ccBody, headers: ccHeaders } = openAiToCcRequest(openAiReq, apiKey);
    const userWantsStream = openAiReq.stream ?? true;
    const params = ccBody.params as Record<string, unknown> | undefined;
    const model = (params?.model as string) ?? resolveModel(openAiReq.model);

    const chunkId = `chatcmpl-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    const created = Math.floor(Date.now() / 1000);

    if (userWantsStream) {
      return handleStreaming(c, ccBody, ccHeaders, chunkId, created, model);
    } else {
      return handleNonStreaming(c, ccBody, ccHeaders, chunkId, created, model);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return c.json(
      { error: { message, type: "server_error", code: 500 } },
      500,
    );
  }
}

// ── Streaming Path ──

async function handleStreaming(
  c: Context,
  ccBody: Record<string, unknown>,
  ccHeaders: Record<string, string>,
  chunkId: string,
  created: number,
  model: string,
) {
  const ccResponse = await fetch(CC_GENERATE_ENDPOINT, {
    method: "POST",
    headers: ccHeaders,
    body: JSON.stringify(ccBody),
  });

  if (!ccResponse.ok) {
    return forwardCcError(c, ccResponse);
  }

  if (!ccResponse.body) {
    return c.json(
      { error: { message: "Empty response from upstream", type: "server_error", code: 502 } },
      502,
    );
  }

  // Create a ReadableStream that translates CC NDJSON → OpenAI SSE
  const stream = createOpenAiStream(ccResponse.body, chunkId, created, model);

  return c.body(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}

function createOpenAiStream(
  body: ReadableStream<Uint8Array>,
  chunkId: string,
  created: number,
  model: string,
): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const toolAcc = createToolCallAccumulator();
  let buffer = "";

  return new ReadableStream({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            // Process remaining buffer
            if (buffer.trim()) {
              const { events } = parseCcBuffer(buffer);
              if (events.length > 0) {
                const chunks = translateCcEvents(events, { chunkId, created, model }, toolAcc);
                for (const chunk of chunks) {
                  controller.enqueue(encodeSse(chunk));
                }
              }
            }
            // Always send [DONE]
            controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
            controller.close();
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const { events, remaining } = parseCcBuffer(buffer);
          buffer = remaining;

          if (events.length > 0) {
            const chunks = translateCcEvents(events, { chunkId, created, model }, toolAcc);
            for (const chunk of chunks) {
              controller.enqueue(encodeSse(chunk));
            }
          }
        }
      } catch (e) {
        const errChunk: OpenAiStreamChunk = {
          id: chunkId,
          object: "chat.completion.chunk",
          created,
          model,
          choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        };
        controller.enqueue(encodeSse(errChunk));
        controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        controller.close();
      }
    },

    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

// ── Non-Streaming Path ──

async function handleNonStreaming(
  c: Context,
  ccBody: Record<string, unknown>,
  ccHeaders: Record<string, string>,
  chunkId: string,
  created: number,
  model: string,
) {
  const ccResponse = await fetch(CC_GENERATE_ENDPOINT, {
    method: "POST",
    headers: ccHeaders,
    body: JSON.stringify(ccBody),
  });

  if (!ccResponse.ok) {
    return forwardCcError(c, ccResponse);
  }

  // CC always streams, so we collect the NDJSON events
  const rawText = await ccResponse.text();

  // Parse all NDJSON events
  const { events } = parseCcBuffer(rawText);

  const result = collectNonStreamingResponse(events, chunkId, created, model);

  const response: OpenAiCompletionResponse = {
    id: chunkId,
    object: "chat.completion",
    created,
    model,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: result.content ?? null,
          ...(result.reasoning_content ? { reasoning_content: result.reasoning_content } : {}),
          ...(result.tool_calls && result.tool_calls.length > 0 ? { tool_calls: result.tool_calls } : {}),
        },
        finish_reason: result.finish_reason,
      },
    ],
    usage: result.usage ?? { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };

  return c.json(response);
}

// ── Error Handling ──

async function forwardCcError(c: Context, ccResponse: Response) {
  let body: string;
  const status = ccResponse.status as 400 | 401 | 402 | 403 | 429 | 500 | 502 | 503;
  try {
    body = await ccResponse.text();
    const parsed = JSON.parse(body);
    if (parsed.message || parsed.error?.message) {
      return c.json(
        {
          error: {
            message: parsed.message ?? parsed.error.message,
            type: mapCcStatusToErrorType(status),
            code: status,
          },
        },
        status,
      );
    }
  } catch {
    body = ccResponse.statusText;
  }

  return c.json(
    {
      error: {
        message: body || "Upstream error",
        type: mapCcStatusToErrorType(status),
        code: status,
      },
    },
    status,
  );
}

function mapCcStatusToErrorType(status: number): string {
  switch (status) {
    case 401:
      return "authentication_error";
    case 402:
      return "insufficient_credits";
    case 403:
      return "upgrade_required";
    case 429:
      return "rate_limit_error";
    default:
      return status >= 500 ? "server_error" : "api_error";
  }
}

// ── Helpers ──

function encodeSse(chunk: OpenAiStreamChunk): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`);
}
