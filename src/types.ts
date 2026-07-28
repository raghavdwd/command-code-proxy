// ── Command Code Internal API Types ──

export interface CcConfig {
  workingDir: string;
  date: string;
  environment: string;
  isGitRepo: boolean;
  currentBranch: string | null;
  mainBranch?: string;
  gitStatus?: string;
  recentCommits?: string[];
  projectSlug: string;
}

export type CcContentBlock =
  | { type: "text"; text: string }
  | { type: "reasoning"; reasoning: string }
  | { type: "tool-call"; toolCallId: string; toolName: string; input: Record<string, unknown> }
  | { type: "tool-result"; tool_call_id: string; output: string; isError: boolean };

export interface CcMessage {
  role: "user" | "assistant" | "tool";
  content?: string | CcContentBlock[];
  name?: string;
}

export interface CcTool {
  type?: string;
  name: string;
  description?: string;
  input_schema: Record<string, unknown>;
}

export interface CcParams {
  model: string;
  messages: CcMessage[];
  tools?: CcTool[];
  system?: string;
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stop?: string[];
  stream: boolean;
}

export interface CcRequest {
  config: CcConfig;
  memory: string | null;
  taste: Record<string, unknown> | null;
  skills: Record<string, unknown> | null;
  permissionMode: string;
  params: CcParams;
  threadId?: string;
}

// ── CC NDJSON Stream Events ──

export interface CcStreamEventBase {
  type: string;
}

export interface CcStartEvent extends CcStreamEventBase {
  type: "start";
}

export interface CcStartStepEvent extends CcStreamEventBase {
  type: "start-step";
}

export interface CcTextStartEvent extends CcStreamEventBase {
  type: "text-start";
}

export interface CcTextDeltaEvent extends CcStreamEventBase {
  type: "text-delta";
  text: string;
}

export interface CcTextEndEvent extends CcStreamEventBase {
  type: "text-end";
}

export interface CcReasoningStartEvent extends CcStreamEventBase {
  type: "reasoning-start";
}

export interface CcReasoningDeltaEvent extends CcStreamEventBase {
  type: "reasoning-delta";
  /** CC API sends this as `text`, not `reasoning` */
  text: string;
}

export interface CcReasoningEndEvent extends CcStreamEventBase {
  type: "reasoning-end";
}

export interface CcToolCallStartEvent extends CcStreamEventBase {
  type: "tool-call-start";
  toolCallId: string;
  toolName: string;
}

export interface CcToolCallDeltaEvent extends CcStreamEventBase {
  type: "tool-call-delta";
  toolCallId: string;
  arguments: string;
}

export interface CcToolCallEndEvent extends CcStreamEventBase {
  type: "tool-call-end";
}

export interface CcToolCallEvent extends CcStreamEventBase {
  type: "tool-call";
  toolCallId: string;
  toolName: string;
  input: Record<string, unknown>;
}

export interface CcFinishStepEvent extends CcStreamEventBase {
  type: "finish-step";
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadInputTokens?: number;
    cacheCreationInputTokens?: number;
  };
  finishReason: string;
}

export interface CcFinishEvent extends CcStreamEventBase {
  type: "finish";
  totalUsage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens?: number;
  };
}

export interface CcProviderMetadataEvent extends CcStreamEventBase {
  type: "provider-metadata";
  cost: number;
  generationId?: string;
}

export interface CcErrorEvent extends CcStreamEventBase {
  type: "error";
  message: string;
  statusCode?: number;
}

export type CcStreamEvent =
  | CcStartEvent
  | CcStartStepEvent
  | CcTextStartEvent
  | CcTextDeltaEvent
  | CcTextEndEvent
  | CcReasoningStartEvent
  | CcReasoningDeltaEvent
  | CcReasoningEndEvent
  | CcToolCallStartEvent
  | CcToolCallDeltaEvent
  | CcToolCallEndEvent
  | CcToolCallEvent
  | CcFinishStepEvent
  | CcFinishEvent
  | CcProviderMetadataEvent
  | CcErrorEvent;

// ── OpenAI-Compatible API Types ──

export interface OpenAiChatRequest {
  model: string;
  messages: OpenAiMessage[];
  stream?: boolean;
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stop?: string | string[];
  tools?: OpenAiTool[];
  tool_choice?: string | { type: "function"; function: { name: string } };
  reasoning_effort?: string;
  user?: string;
}

export interface OpenAiMessage {
  role: "system" | "developer" | "user" | "assistant" | "tool";
  content: string | OpenAiContentPart[];
  name?: string;
  tool_calls?: OpenAiToolCall[];
  tool_call_id?: string;
  reasoning_content?: string;
}

export interface OpenAiContentPart {
  type: string;
  text?: string;
  image_url?: { url: string };
}

export interface OpenAiTool {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters: Record<string, unknown>;
  };
}

export interface OpenAiToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface OpenAiStreamChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: {
    index: number;
    delta: {
      role?: "assistant";
      content?: string | null;
      reasoning_content?: string;
      tool_calls?: {
        index: number;
        id?: string;
        type?: "function";
        function?: { name?: string; arguments?: string };
      }[];
    };
    finish_reason: string | null;
  }[];
  usage?: OpenAiUsage;
}

export interface OpenAiUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

export interface OpenAiCompletionResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: {
    index: number;
    message: {
      role: "assistant";
      content: string | null;
      reasoning_content?: string;
      tool_calls?: OpenAiToolCall[];
    };
    finish_reason: string | null;
  }[];
  usage: OpenAiUsage;
}

export interface OpenAiError {
  error: {
    message: string;
    type: string;
    code: number | null;
  };
}

export interface ModelInfo {
  id: string;
  object: "model";
  created: number;
  owned_by: string;
  permission: string[];
  pricing?: {
    input: string;
    output: string;
  };
  context_length?: number;
}
