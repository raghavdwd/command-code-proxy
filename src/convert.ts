import type {
  CcContentBlock,
  CcMessage,
  CcRequest,
  CcTool,
  OpenAiChatRequest,
  OpenAiMessage,
  OpenAiToolCall,
} from "./types.ts";
import { resolveModel } from "./models.ts";

const CC_CLI_VERSION = "1.4.2";

// ── Request Conversion: OpenAI → Command Code ──

/**
 * Convert an OpenAI-format chat request into a Command Code internal API request.
 * The body and headers are crafted to exactly match what the CC CLI sends,
 * to avoid "Proxy use detected" errors.
 */
export function openAiToCcRequest(
  openAiReq: OpenAiChatRequest,
  apiKey: string,
): { body: Record<string, unknown>; headers: Record<string, string> } {
  const model = resolveModel(openAiReq.model);
  const { system, messages } = extractSystemAndMessages(openAiReq.messages);

  const ccMessages = messages.map(openAiMessageToCc);
  const ccTools = openAiReq.tools?.map(openAiToolToCc);

  const params: Record<string, unknown> = {
    model,
    messages: ccMessages,
    system: system || undefined,
    max_tokens: openAiReq.max_tokens ?? 64000,
    stream: true, // CLI always sends stream: true
    ...(openAiReq.temperature !== undefined ? { temperature: openAiReq.temperature } : {}),
    ...(openAiReq.top_p !== undefined ? { top_p: openAiReq.top_p } : {}),
    ...(openAiReq.stop ? { stop: normalizeStop(openAiReq.stop) } : {}),
    ...(openAiReq.reasoning_effort ? { reasoning_effort: openAiReq.reasoning_effort } : {}),
  };

  if (ccTools && ccTools.length > 0) {
    params.tools = ccTools;
  }

  const body: Record<string, unknown> = {
    config: {
      workingDir: ".",
      date: new Date().toISOString(),
      environment: "production",
      structure: [],
      isGitRepo: false,
      currentBranch: "",
      mainBranch: "",
      gitStatus: "",
      recentCommits: [],
      projectSlug: "cmd-proxy",
    },
    memory: null,
    taste: null,
    skills: null,
    permissionMode: "standard",
    mode: "agent",
    threadId: crypto.randomUUID(),
    params,
  };

  // Headers exactly matching what buildCommandApiHeaders produces
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    "User-Agent": "cli",
    "x-command-code-version": CC_CLI_VERSION,
    "x-cli-environment": "production",
  };

  return { body, headers };
}

function extractSystemAndMessages(
  messages: OpenAiMessage[],
): { system: string; messages: OpenAiMessage[] } {
  const parts: string[] = [];
  const rest: OpenAiMessage[] = [];

  for (const msg of messages) {
    if (msg.role === "system" || msg.role === "developer") {
      const text = typeof msg.content === "string" ? msg.content : msg.content.map((c) => c.text ?? "").join("\n");
      parts.push(text);
    } else {
      rest.push(msg);
    }
  }

  return { system: parts.join("\n\n"), messages: rest };
}

function openAiMessageToCc(msg: OpenAiMessage): CcMessage {
  switch (msg.role) {
    case "user": {
      const content = typeof msg.content === "string" ? msg.content : msg.content.map((c) => c.text ?? "").join("\n");
      return { role: "user", content };
    }

    case "assistant": {
      const blocks: CcContentBlock[] = [];

      // Add text content if present
      if (msg.content) {
        const text = typeof msg.content === "string" ? msg.content : msg.content.map((c) => c.text ?? "").join("");
        if (text) {
          blocks.push({ type: "text", text });
        }
      }

      // Add reasoning content if present
      if (msg.reasoning_content) {
        blocks.push({ type: "reasoning", reasoning: msg.reasoning_content });
      }

      // Add tool calls if present
      if (msg.tool_calls) {
        for (const tc of msg.tool_calls) {
          blocks.push({
            type: "tool-call",
            toolCallId: tc.id,
            toolName: tc.function.name,
            input: safeParseJson(tc.function.arguments),
          });
        }
      }

      return { role: "assistant", content: blocks.length > 0 ? blocks : [{ type: "text", text: "" }] };
    }

    case "tool": {
      const text = typeof msg.content === "string" ? msg.content : "";
      return {
        role: "tool",
        content: [
          {
            type: "tool-result",
            tool_call_id: msg.tool_call_id ?? "",
            output: text,
            isError: false,
          },
        ],
      };
    }

    default:
      return { role: "user", content: String(msg.content ?? "") };
  }
}

function openAiToolToCc(tool: NonNullable<OpenAiChatRequest["tools"]>[number]): CcTool {
  return {
    name: tool.function.name,
    description: tool.function.description,
    input_schema: tool.function.parameters,
  };
}

function normalizeStop(stop: string | string[] | undefined): string[] | undefined {
  if (!stop) return undefined;
  return Array.isArray(stop) ? stop : [stop];
}

function safeParseJson(str: string): Record<string, unknown> {
  try {
    return JSON.parse(str) as Record<string, unknown>;
  } catch {
    return {};
  }
}

// ── Finish Reason Mapping ──

export function mapFinishReason(ccReason: string): string {
  switch (ccReason) {
    case "end_turn":
    case "stop":
      return "stop";
    case "tool_calls":
    case "tool-calls":
      return "tool_calls";
    case "max_tokens":
    case "max_output_tokens":
    case "length":
      return "length";
    case "content_filter":
      return "content_filter";
    default:
      return "stop";
  }
}

// ── Tool Call Accumulator (for streaming tool calls) ──

export interface StreamingToolCall {
  index: number;
  id: string;
  name: string;
  arguments: string;
}

export function createToolCallAccumulator() {
  const calls = new Map<string, StreamingToolCall>();

  return {
    startToolCall(id: string, name: string): StreamingToolCall {
      const existing = calls.get(id);
      if (existing) return existing;

      const call: StreamingToolCall = {
        index: calls.size,
        id,
        name,
        arguments: "",
      };
      calls.set(id, call);
      return call;
    },

    appendToolArgs(id: string, delta: string): void {
      const call = calls.get(id);
      if (call) {
        call.arguments += delta;
      }
    },

    endToolCall(id: string): StreamingToolCall | undefined {
      return calls.get(id);
    },

    getAll(): StreamingToolCall[] {
      return Array.from(calls.values());
    },

    reset(): void {
      calls.clear();
    },
  };
}
