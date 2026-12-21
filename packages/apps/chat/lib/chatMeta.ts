import {
  Camera,
  Globe,
  MessageCircle,
  MessageSquare,
  Phone,
  Send,
  type LucideIcon,
} from "lucide-react";
import type { ConversationChannel } from "../db";

export type ChannelMeta = {
  key: ConversationChannel;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  badgeClass: string;
  dotClass: string;
  callLabel: string;
  callNote: string;
  integrationNote: string;
};

export const CHANNEL_LIST: ConversationChannel[] = [
  "web",
  "whatsapp",
  "messenger",
  "instagram",
  "sms",
  "call",
];

export const CHANNEL_META: Record<ConversationChannel, ChannelMeta> = {
  web: {
    key: "web",
    label: "Web Chat",
    shortLabel: "WEB",
    icon: Globe,
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    dotClass: "bg-sky-500",
    callLabel: "Call (SIP)",
    callNote: "Uses phone number via SIP Trunk if available.",
    integrationNote: "Built-in embeddable widget for Xanifly & external sites.",
  },
  whatsapp: {
    key: "whatsapp",
    label: "WhatsApp",
    shortLabel: "WA",
    icon: MessageCircle,
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dotClass: "bg-emerald-500",
    callLabel: "Call on WhatsApp",
    callNote: "Routes through WhatsApp Cloud API Calling once connected.",
    integrationNote: "WhatsApp Business Cloud API webhook & calling.",
  },
  messenger: {
    key: "messenger",
    label: "Messenger",
    shortLabel: "MSG",
    icon: Send,
    badgeClass:
      "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
    dotClass: "bg-blue-500",
    callLabel: "Call (Messenger)",
    callNote: "Uses Messenger call link or SIP fallback once connected.",
    integrationNote: "Meta Messenger Platform webhook integration.",
  },
  instagram: {
    key: "instagram",
    label: "Instagram",
    shortLabel: "IG",
    icon: Camera,
    badgeClass:
      "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400",
    dotClass: "bg-fuchsia-500",
    callLabel: "Call (SIP)",
    callNote: "Uses customer phone number via SIP Trunk if available.",
    integrationNote: "Instagram Direct Messaging API integration.",
  },
  sms: {
    key: "sms",
    label: "SMS",
    shortLabel: "SMS",
    icon: MessageSquare,
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    dotClass: "bg-amber-500",
    callLabel: "Call via SIP",
    callNote: "Places voice call over your connected SIP Trunk number.",
    integrationNote: "Two-way SMS tied to your purchased SIP numbers.",
  },
  call: {
    key: "call",
    label: "Phone Call",
    shortLabel: "CALL",
    icon: Phone,
    badgeClass:
      "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
    dotClass: "bg-violet-500",
    callLabel: "Call via SIP",
    callNote: "Places outbound call directly from your SIP Trunk number.",
    integrationNote: "SIP Trunk inbound/outbound calls, logs & recordings.",
  },
};

export function formatRelativeTime(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatMessageTime(value: unknown): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export type CallMeta = {
  direction: "inbound" | "outbound";
  status: "answered" | "missed" | "voicemail" | "completed" | "no_answer";
  durationSec: number;
  channel: ConversationChannel;
  phone?: string;
};

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}
