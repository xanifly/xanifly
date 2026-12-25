import type { XanosAIConfirmPreview } from "@/lib/xanos-ai";

export type AiRole = "workspace" | "customer";

export type AiToolScope = "workspace" | "customer" | "both";

export type AiProvider = "gemini" | "openai" | "openrouter";

export interface AiToolParameterSchema {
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

export interface AiToolContext {
  orgId: number;
  orgOid: string;
  orgName: string;
  branchId: number | null;
  branchBid: string | null;
  branchName: string | null;
  userId?: number | null;
  permissions?: readonly string[];
  role: AiRole;
  currency?: string;
}

export interface AiUiCardStat {
  label: string;
  value: string;
  hint?: string;
}

export interface AiUiCardItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  meta?: string;
}

export interface AiUiCard {
  type: "stat" | "list" | "picker";
  title: string;
  subtitle?: string;
  stats?: AiUiCardStat[];
  items?: AiUiCardItem[];
}

export type AiToolAction =
  | {
      type: "navigate";
      href: string;
      label?: string;
    }
  | {
      type: "open_drawer";
      drawerId: string;
      props?: Record<string, any>;
      label?: string;
    }
  | {
      type: "show_card";
      card: AiUiCard;
    }
  | {
      type: "end_call";
      reason?: string;
    }
  | {
      type: "cards";
      cards: Array<Record<string, any>>;
    }
  | {
      type: "quick_replies";
      text: string;
      buttons: Array<{ title: string; payload: string }>;
    }
  | {
      type: "buttons";
      text: string;
      buttons: Array<{ title: string; payload?: string; url?: string }>;
    }
  | {
      type: "receipt";
      receipt: Record<string, any>;
    };

export interface AiToolResult {
  ok: boolean;
  message: string;
  data?: unknown;
  action?: AiToolAction;
}

export interface AiToolDefinition {
  /** Unique dotted name, e.g. "query" or "navigate". */
  name: string;
  /** Short human-readable description used by the LLM. */
  description: string;
  /** Which AI role can call this tool. Defaults to "workspace". */
  scope?: AiToolScope;
  /** When true, the UI shows a Confirm Popup beside the AI Bubble before executing. */
  requiresConfirmation?: boolean;
  /** Optional confirmation title for the popup. */
  confirmationTitle?: string;
  /** Optional server-side preview builder for full before/after confirmation cards. */
  buildConfirmationPreview?: (
    args: Record<string, any>,
    ctx: AiToolContext,
  ) => Promise<XanosAIConfirmPreview | null> | XanosAIConfirmPreview | null;
  parameters?: AiToolParameterSchema;
  /** Client or server execution handler. */
  execute: (
    args: Record<string, any>,
    ctx: AiToolContext,
  ) => Promise<AiToolResult> | AiToolResult;
}

export interface AppAiNavigateItem {
  /** Unique navigation key used by the AI `navigate` tool, e.g. "orders_list". */
  name: string;
  /** Relative route inside the workspace, e.g. "/orders/list". */
  url: string;
  /** Short description so the AI knows when to use this route. */
  description?: string;
}

export interface AppAiActionItem {
  /** Unique action key used by the AI `action` tool, e.g. "create_order". */
  name: string;
  /** Short description of what this action does. */
  description: string;
  /** Optional registered drawer ID to open (e.g. "orders:create"). */
  drawer?: string;
  /** When true, asks the user to confirm in the corner card first. */
  requiresConfirmation?: boolean;
  /** Optional parameter schema so the AI knows what info to collect first. */
  parameters?: AiToolParameterSchema;
  /** Optional custom execution handler when not just opening a drawer. */
  execute?: (
    args: Record<string, any>,
    ctx: AiToolContext,
  ) => Promise<AiToolResult> | AiToolResult;
}

export interface AppAiSystemPrompt {
  /** Short section heading shown to the AI. */
  title: string;
  /** Which AI role receives this prompt. Defaults to "workspace". */
  scope?: AiToolScope;
  /** Instruction text injected dynamically when this app is installed. */
  prompt: string;
}

export interface AppAiConfig {
  /** Native Xansql models exposed by this app (key = model name). */
  models?: Record<string, any>;
  /** Named page routes exposed to the AI `navigate` tool. */
  navigate?: readonly AppAiNavigateItem[];
  /** Named actions (drawers or handlers) exposed to the AI `action` tool. */
  actions?: readonly AppAiActionItem[];
  /** Scoped system prompt blocks injected dynamically into workspace and/or customer AI. */
  system?: readonly AppAiSystemPrompt[];
  /** Optional extra custom tools if this app needs one. */
  tools?: readonly AiToolDefinition[];
}

export interface OrgAiSettings {
  enabled: boolean;
  provider: AiProvider;
  apiKey: string;
  model: string;
  name: string;
  language: "auto" | "en" | "bn";
  tone: "professional" | "friendly" | "concise";
  greeting: string;
  instructions: string;
  trustedOwnerPhones: string[];
  voiceEnabled: boolean;
  useProductCatalog: boolean;
  useOrderLookup: boolean;
  useBranchInfo: boolean;
  knowledgeNotes: string;
  replyMode: "auto" | "business_hours" | "draft";
  activeChannels: string[];
  handoffRule: string;
}

export interface AiPendingConfirmation {
  toolName: string;
  title: string;
  description: string;
  args: Record<string, any>;
  preview?: XanosAIConfirmPreview | null;
}

export interface AiRunResponse {
  ok: boolean;
  reply: string;
  actions?: AiToolAction[];
  pendingConfirmation?: AiPendingConfirmation | null;
  usedTools?: string[];
  error?: string;
}
