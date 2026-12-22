import { MessageSquareText, Phone, Plus, PlugZap } from "lucide-react";
import type { AppConfig } from "xanos";
import { ChatDocs } from "./docs";
import { chatDrawers } from "./drawers";
import { chatPermission } from "./permission";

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
};

export default config;
