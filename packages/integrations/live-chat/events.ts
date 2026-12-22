import { createEventBus } from "xanos/server";

export interface LiveChatMessageEvent {
  orgId: number;
  branchId: number | null;
  integrationId: number;
  widgetId: string;
  widgetName: string;
  visitorId: string;
  visitorName: string;
  visitorEmail?: string | null;
  text: string;
  timestamp: number;
}

export interface LiveChatOutboundMessage {
  id: string;
  senderType: "agent" | "ai" | "customer";
  senderName: string;
  text: string;
  createdAt: string;
}

export interface LiveChatEvents {
  message: LiveChatMessageEvent;
}

/**
 * One-way typed event bus for the Website Live Chat integration.
 *
 * Apps import this bus and subscribe to incoming visitor messages:
 *   import { LiveChat } from "@xanos/live-chat/events";
 *   LiveChat.on("message", async (msg) => { ... });
 */
export const LiveChat = createEventBus<LiveChatEvents>("live_chat");

const g = globalThis as typeof globalThis & {
  __XANOS_LC_REPLIES__?: Map<string, LiveChatOutboundMessage[]>;
};

function getReplyStore() {
  return (
    g.__XANOS_LC_REPLIES__ ?? (g.__XANOS_LC_REPLIES__ = new Map())
  );
}

function makeKey(widgetId: string, visitorId: string) {
  return `${widgetId}::${visitorId}`;
}

export function pushLiveChatReply(params: {
  widgetId: string;
  visitorId: string;
  text: string;
  senderName: string;
  senderType?: "agent" | "ai";
}) {
  const key = makeKey(params.widgetId, params.visitorId);
  const store = getReplyStore();
  const list = store.get(key) ?? [];
  list.push({
    id: `lc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    senderType: params.senderType ?? "agent",
    senderName: params.senderName,
    text: params.text,
    createdAt: new Date().toISOString(),
  });
  if (list.length > 100) list.splice(0, list.length - 100);
  store.set(key, list);
}

export function getLiveChatReplies(
  widgetId: string,
  visitorId: string,
): LiveChatOutboundMessage[] {
  return getReplyStore().get(makeKey(widgetId, visitorId)) ?? [];
}

export function corsHeaders(extra?: Record<string, string>): HeadersInit {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    ...extra,
  };
}
