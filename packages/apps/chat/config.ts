import { MessageSquareText, Phone, Plus, PlugZap } from "lucide-react";
import type { AppConfig } from "xanos";
import { ChatDocs } from "./docs";
import { chatDrawers } from "./drawers";
import { chatPermission } from "./permission";
import {
  ChatCannedReplyModel,
  ChatChannelModel,
  ChatConversationModel,
  ChatMessageModel,
} from "./db";

const config: AppConfig = {
  type: "app",
  id: "chat",
  name: "Chat",
  description:
    "Unified omnichannel inbox for Web Chat, WhatsApp, Messenger, Instagram, SMS & SIP calls with AI auto-reply.",
  icon: MessageSquareText,
  color: "#0ea5e9",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "travel_hospitality",
    "other",
  ],
  order: 28,
  appdocs: ChatDocs,
  onUninstall: {
    message:
      "Uninstalling Chat will permanently delete all conversations, messages, call logs, and widget settings.",
    callback() {},
  },
  permissions: chatPermission,
  drawers: chatDrawers,
  contextMenu: [
    {
      label: "New / Simulate Chat",
      icon: Plus,
      drawer: "chat:new_conversation",
      permission: "reply",
    },
    {
      label: "Call Logs",
      icon: Phone,
      href: "/calls",
      permission: "view",
    },
    {
      label: "Channels & AI",
      icon: PlugZap,
      href: "/channels",
      permission: "manage",
    },
  ],
  ai: {
    models: {
      ChatChannelModel,
      ChatConversationModel,
      ChatMessageModel,
      ChatCannedReplyModel,
    },
    navigate: [
      { name: "chat_inbox", url: "/chat", description: "Unified omnichannel chat inbox" },
      { name: "chat_channels", url: "/chat/channels", description: "Chat channels and AI auto-reply settings" },
      { name: "chat_canned_replies", url: "/chat/canned-replies", description: "Saved canned replies" },
      { name: "chat_calls", url: "/chat/calls", description: "SIP and customer call logs" },
    ],
    actions: [
      { name: "new_chat_conversation", description: "Open the New / Simulate Chat conversation drawer.", drawer: "chat:new_conversation" },
      { name: "create_canned_reply", description: "Open the Canned Reply creation drawer.", drawer: "chat:canned_reply" },
      { name: "log_chat_call", description: "Open the Log Call drawer.", drawer: "chat:log_call" },
    ],
    system: [
      {
        title: "Inbox & Follow-ups",
        scope: "workspace",
        prompt: `
- Use \`chat.unreplied_summary\` when asked about unread messages, open conversations, or chats waiting for a human reply.
- Highlight conversations where AI is paused (\`waitingForHuman\`) so the team can respond promptly.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "chat.unreplied_summary",
        description:
          "Get summary of open and unread customer conversations waiting for a reply across all social channels.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const [openCount, unreadCount, pausedAiCount, recent] = await Promise.all([
            ChatConversationModel.count({ organization: ctx.orgId, status: "open" }),
            ChatConversationModel.count({
              organization: ctx.orgId,
              unreadCount: { gt: 0 },
            }),
            ChatConversationModel.count({
              organization: ctx.orgId,
              status: "open",
              aiEnabled: false,
            }),
            ChatConversationModel.find({
              where: { organization: ctx.orgId, status: "open" },
              select: {
                contactName: true,
                channel: true,
                lastMessagePreview: true,
                unreadCount: true,
                aiEnabled: true,
              },
              order: { lastMessageAt: "desc" },
              limit: { take: 5, skip: 0 },
            }),
          ]);
          const data = {
            open: Number(openCount ?? 0),
            unread: Number(unreadCount ?? 0),
            waitingForHuman: Number(pausedAiCount ?? 0),
            recent: Array.isArray(recent) ? recent : [],
          };
          return {
            ok: true,
            message: `Open chats: ${data.open}, Unread: ${data.unread}, Waiting for human: ${data.waitingForHuman}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
