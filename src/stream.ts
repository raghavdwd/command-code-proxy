import type {
  CcStreamEvent,
  OpenAiStreamChunk,
  OpenAiUsage,
  OpenAiToolCall,
} from "./types.ts";
import { mapFinishReason, createToolCallAccumulator } from "./convert.ts";

// ── NDJSON Parsing ──

/**
 * Parse a single line from the CC stream.
 * Handles both raw NDJSON and SSE (data: <json>) formats.
 * Returns null for non-data lines or the parsed event.
 */
export function parseCcEventLine(line: string): CcStreamEvent | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Handle SSE format: "data: <json>"
  let jsonStr: string;
  if (trimmed.startsWith("data: ")) {
    jsonStr = trimmed.slice(6).trim();
  } else {
    jsonStr = trimmed;
  }

  if (!jsonStr || jsonStr === "[DONE]") return null;

  try {
    return JSON.parse(jsonStr) as CcStreamEvent;
  } catch {
    return null;
  }
}

/**
 * Parse multiple lines from a CC SSE buffer, returning parsed events and remaining buffer.
 */
export function parseCcBuffer(
  buffer: string,
): { events: CcStreamEvent[]; remaining: string } {
  const lines = buffer.split("\n");
  const events: CcStreamEvent[] = [];
  const remaining = lines.pop() ?? "";

  for (const line of lines) {
    const event = parseCcEventLine(line);
    if (event) events.push(event);
  }

  return { events, remaining };
}

// ── CC Event → OpenAI Chunk Translation ──

interface TranslateOptions {
  chunkId: string;
  created: number;
  model: string;
}

/**
 * Translate CC stream events into OpenAI SSE chunks.
 * Returns an array of chunks (usually 0 or 1, but can be more for compound events).
 */
export function translateCcEvents(
  events: CcStreamEvent[],
  opts: TranslateOptions,
  toolAcc: ReturnType<typeof createToolCallAccumulator>,
): OpenAiStreamChunk[] {
  const chunks: OpenAiStreamChunk[] = [];

  for (const event of events) {
    const chunk = translateSingleEvent(event, opts, toolAcc);
    if (chunk) chunks.push(chunk);
  }

  return chunks;
}

function translateSingleEvent(
  event: CcStreamEvent,
  opts: TranslateOptions,
  toolAcc: ReturnType<typeof createToolCallAccumulator>,
): OpenAiStreamChunk | null {
  const base = {
    id: opts.chunkId,
    object: "chat.completion.chunk" as const,
    created: opts.created,
    model: opts.model,
  };

  switch (event.type) {
    case "start":
    case "start-step":
    case "text-start":
    case "reasoning-start":
      // First meaningful chunk — emit initial role
      if (event.type === "start") {
        return {
          ...base,
          choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }],
        };
      }
      return null;

    case "text-delta":
      return {
        ...base,
        choices: [{ index: 0, delta: { content: event.text }, finish_reason: null }],
      };

    case "reasoning-delta":
      return {
        ...base,
        choices: [{ index: 0, delta: { reasoning_content: event.text }, finish_reason: null }],
      };

    case "text-end":
    case "reasoning-end":
      return null;

    // Non-streaming tool-call (full input at once)
    case "tool-call": {
      const tc = toolAcc.startToolCall(event.toolCallId, event.toolName);
      const args = JSON.stringify(event.input);
      toolAcc.appendToolArgs(event.toolCallId, args);
      return {
        ...base,
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: tc.index,
                  id: tc.id,
                  type: "function",
                  function: { name: tc.name, arguments: args },
                },
              ],
            },
            finish_reason: null,
          },
        ],
      };
    }

    // Streaming tool-call start
    case "tool-call-start": {
      const tc = toolAcc.startToolCall(event.toolCallId, event.toolName);
      return {
        ...base,
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: tc.index,
                  id: tc.id,
                  type: "function",
                  function: { name: tc.name, arguments: "" },
                },
              ],
            },
            finish_reason: null,
          },
        ],
      };
    }

    // Streaming tool-call arguments delta
    case "tool-call-delta": {
      toolAcc.appendToolArgs(event.toolCallId, event.arguments);
      const tc = toolAcc.endToolCall(event.toolCallId);
      if (!tc) return null;
      return {
        ...base,
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: tc.index,
                  function: { arguments: event.arguments },
                },
              ],
            },
            finish_reason: null,
          },
        ],
      };
    }

    case "tool-call-end":
      return null;

    case "finish-step": {
      return {
        ...base,
        choices: [
          {
            index: 0,
            delta: {},
            finish_reason: mapFinishReason(event.finishReason),
          },
        ],
      };
    }

    case "finish": {
      const usage: OpenAiUsage | undefined = event.totalUsage
        ? {
            prompt_tokens: event.totalUsage.inputTokens ?? 0,
            completion_tokens: event.totalUsage.outputTokens ?? 0,
            total_tokens: event.totalUsage.totalTokens ?? (event.totalUsage.inputTokens + event.totalUsage.outputTokens),
          }
        : undefined;

      return {
        ...base,
        choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        usage,
      };
    }

    case "provider-metadata":
      return null;

    case "error":
      // Errors are handled at a higher level
      return null;

    default:
      return null;
  }
}

// ── Non-Streaming Response Assembly ──

interface CollectedContent {
  text: string;
  reasoning: string;
  toolCalls: OpenAiToolCall[];
  finishReason: string;
  usage: OpenAiUsage | null;
}

/**
 * Collect CC events into a single non-streaming response.
 */
export function collectNonStreamingResponse(
  events: CcStreamEvent[],
  chunkId: string,
  created: number,
  model: string,
): {
  content: string;
  reasoning_content?: string;
  tool_calls?: OpenAiToolCall[];
  finish_reason: string;
  usage: OpenAiUsage | null;
} {
  const acc: CollectedContent = {
    text: "",
    reasoning: "",
    toolCalls: [],
    finishReason: "stop",
    usage: null,
  };

  let currentToolCall: OpenAiToolCall | null = null;

  for (const event of events) {
    switch (event.type) {
      case "text-delta":
        acc.text += event.text;
        break;

      case "reasoning-delta":
        acc.reasoning += event.text ?? "";
        break;

      case "tool-call": {
        acc.toolCalls.push({
          id: event.toolCallId,
          type: "function",
          function: {
            name: event.toolName,
            arguments: JSON.stringify(event.input),
          },
        });
        break;
      }

      case "tool-call-start": {
        currentToolCall = {
          id: event.toolCallId,
          type: "function",
          function: { name: event.toolName, arguments: "" },
        };
        break;
      }

      case "tool-call-delta": {
        if (currentToolCall) {
          currentToolCall.function.arguments += event.arguments;
        }
        break;
      }

      case "tool-call-end": {
        if (currentToolCall) {
          acc.toolCalls.push(currentToolCall);
          currentToolCall = null;
        }
        break;
      }

      case "finish-step":
        acc.finishReason = mapFinishReason(event.finishReason);
        break;

      case "finish": {
        if (event.totalUsage) {
          acc.usage = {
            prompt_tokens: event.totalUsage.inputTokens ?? 0,
            completion_tokens: event.totalUsage.outputTokens ?? 0,
            total_tokens:
              event.totalUsage.totalTokens ??
              event.totalUsage.inputTokens + event.totalUsage.outputTokens,
          };
        }
        // Finish reason might already be set from finish-step, but if not, default to stop
        break;
      }
    }
  }

  return {
    content: acc.text,
    ...(acc.reasoning ? { reasoning_content: acc.reasoning } : {}),
    ...(acc.toolCalls.length > 0 ? { tool_calls: acc.toolCalls } : {}),
    finish_reason: acc.finishReason,
    usage: acc.usage,
  };
}
