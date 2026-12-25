export type XanosAIProvider = "gemini" | "openai" | "openrouter";

export interface XanosAIToolParameterSchema {
  type: "object";
  properties: Record<
    string,
    {
      type: "string" | "number" | "boolean" | "array";
      description: string;
      enum?: readonly string[];
    }
  >;
  required?: readonly string[];
}

export interface XanosAIRoomInfo {
  room: string;
  orgId: number;
  orgOid?: string;
  orgName: string;
  branchId?: number | null;
  branchBid?: string | null;
  branchName?: string | null;
  userId?: number | null;
  permissions?: readonly string[];
  currency?: string;
  callerPhone?: string;
  assistantName?: string;
  voiceName?: string;
  language?: "auto" | "bn" | "en";
  tone?: "professional" | "friendly" | "concise";
  mode?: "audio" | "text";
}

export interface XanosAIHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface XanosAIMemory {
  key: string;
  content: string;
  category?: string;
}

export interface XanosAIMediaAttachment {
  type: "image" | "audio";
  url: string;
  mimeType?: string;
}

export interface XanosAIToolResult {
  ok: boolean;
  message: string;
  data?: unknown;
  action?: Record<string, any>;
}

export interface XanosAIConfirmPreviewField {
  label: string;
  before?: string;
  after: string;
}

export interface XanosAIConfirmPreviewItem {
  name: string;
  qty?: number;
  price?: number;
  total?: number;
}

export interface XanosAIConfirmPreview {
  title: string;
  recordLabel?: string;
  destructive?: boolean;
  warnings?: string[];
  fields?: XanosAIConfirmPreviewField[];
  items?: XanosAIConfirmPreviewItem[];
  amountImpact?: string;
  confirmLabel?: string;
  error?: string;
}

export interface XanosAITool {
  name: string;
  description: string;
  requiresConfirmation?: boolean;
  confirmationTitle?: string;
  parameters?: XanosAIToolParameterSchema;
  /** Optional server-side preview builder for rich before/after confirmation cards. */
  buildConfirmationPreview?: (
    args: Record<string, any>,
    info: XanosAIRoomInfo,
  ) => Promise<XanosAIConfirmPreview | null> | XanosAIConfirmPreview | null;
  execute: (
    args: Record<string, any>,
    info: XanosAIRoomInfo,
  ) => Promise<XanosAIToolResult> | XanosAIToolResult;
}

export interface XanosAIRuntimeConfig {
  provider: XanosAIProvider;
  apiKey: string;
  model?: string;
  liveModel?: string;
  voiceName?: string;
  /** Caller-supplied system prompt for this AI instance. */
  systemInstructions?: string;
  /** Dynamic tools returned per room/org/user. */
  tools?: readonly XanosAITool[];
}

export interface XanosAIConfig {
  /** Unique ID used by the built-in `/api/xanos-ai` router. */
  id: string;
  /** Allow unauthenticated requests (e.g. public customer live-chat widgets). */
  allowPublic?: boolean;
  getConfig: (
    info: XanosAIRoomInfo,
  ) => Promise<XanosAIRuntimeConfig> | XanosAIRuntimeConfig;
  getHistory?: (
    info: XanosAIRoomInfo,
  ) => Promise<XanosAIHistoryMessage[]> | XanosAIHistoryMessage[];
  getMemories?: (
    info: XanosAIRoomInfo,
  ) => Promise<XanosAIMemory[]> | XanosAIMemory[];
}

export interface XanosAIResponse {
  ok: boolean;
  reply: string;
  actions?: Array<Record<string, any>>;
  usedTools?: string[];
  pendingConfirmation?: {
    toolName: string;
    title: string;
    description: string;
    args: Record<string, any>;
    preview?: XanosAIConfirmPreview | null;
  } | null;
  error?: string;
}

export type XanosAITokenResult =
  | {
      ok: true;
      token: string;
      model: string;
    }
  | { ok: false; error: string };

export type XanosAIRealtimeStatus =
  | "connecting"
  | "listening"
  | "speaking"
  | "ended"
  | "error";

export interface XanosAIRealtimeController {
  setMuted: (muted: boolean) => void;
  sendText: (text: string) => void;
  sendToolResponse: (
    callId: string,
    name: string,
    response: Record<string, any>,
  ) => void;
  /** Ends the session cleanly AFTER the AI finishes speaking/responding. */
  endAfterSpeaking: () => void;
  end: () => void;
}

export interface XanosAIRealtimeOptions {
  /** "audio" for voice call (default) or "text" for live WebSocket text chat. */
  mode?: "audio" | "text";
  /** Room info used to automatically request a token if `token` is omitted. */
  info?: XanosAIRoomInfo;
  /** Optional pre-fetched ephemeral token from `getToken()`. */
  token?: string;
  /** Optional Gemini Live model name (default: "gemini-live-1"). */
  model?: string;
  voiceName?: string;
  onStatus?: (status: XanosAIRealtimeStatus) => void;
  onLevel?: (level: number) => void;
  onTextChunk?: (text: string) => void;
  onTurnComplete?: () => void;
  onToolCall?: (call: {
    id: string;
    name: string;
    rawName: string;
    args: Record<string, any>;
  }) => void;
  onError?: (error: Error) => void;
  onClose?: () => void;
}
