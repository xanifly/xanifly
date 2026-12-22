import { createElement, type ComponentType } from "react";
import {
  Camera,
  Globe,
  MessageCircle,
  MessageSquare,
  Phone,
  type LucideIcon,
} from "lucide-react";
import type { ConversationChannel } from "../db";

export function MessengerIcon({ className = "size-3" }: { className?: string }) {
  return createElement(
    "svg",
    {
      viewBox: "0 0 24 24",
      fill: "currentColor",
      className,
      "aria-hidden": true,
    },
    createElement("path", {
      d: "M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.13.26.35.27.57l.05 1.78c.04.57.61.94 1.13.71l1.98-.87c.17-.08.36-.1.55-.06.91.25 1.87.38 2.88.38 5.64 0 10-4.13 10-9.7C22 6.13 17.64 2 12 2zm5.89 7.6-2.93 4.67c-.47.74-1.47.92-2.17.39l-2.34-1.76a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.93-4.67c.47-.74 1.47-.92 2.17-.39l2.34 1.76c.22.16.51.16.72 0l3.16-2.4c.42-.32.97.18.69.63z",
    }),
  );
}

export function TelegramIcon({ className = "size-3" }: { className?: string }) {
  return createElement(
    "svg",
    {
      viewBox: "0 0 24 24",
      fill: "currentColor",
      className,
      "aria-hidden": true,
    },
    createElement("path", {
      d: "M21.94 4.3a1 1 0 0 0-1.08-.18L3.1 11.15a.9.9 0 0 0 .06 1.7l4.3 1.4 1.65 5.2a.8.8 0 0 0 1.35.3l2.4-2.3 4.55 3.35a1 1 0 0 0 1.57-.58l3.1-14.9a1 1 0 0 0-.14-1.02zm-4.1 3.7-7.8 7.05-.3 3.2-1.15-3.6 9.25-6.65z",
    }),
  );
}

export type ChannelIconComponent = LucideIcon | ComponentType<{ className?: string }>;

export type ChannelMeta = {
  key: ConversationChannel;
  label: string;
  shortLabel: string;
  icon: ChannelIconComponent;
  badgeClass: string;
  avatarBadgeClass: string;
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
  "telegram",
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
    avatarBadgeClass: "bg-sky-500 text-white shadow-xs",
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
    avatarBadgeClass: "bg-[#25D366] text-white shadow-xs",
    dotClass: "bg-emerald-500",
    callLabel: "Call on WhatsApp",
    callNote: "Routes through WhatsApp Cloud API Calling once connected.",
    integrationNote: "WhatsApp Business Cloud API webhook & calling.",
  },
  messenger: {
    key: "messenger",
    label: "Messenger",
    shortLabel: "MSG",
    icon: MessengerIcon,
    badgeClass:
      "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400",
    avatarBadgeClass:
      "bg-gradient-to-tr from-[#006AFF] via-[#A033FF] to-[#FF5280] text-white shadow-xs",
    dotClass: "bg-[#0084FF]",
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
    avatarBadgeClass:
      "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-xs",
    dotClass: "bg-fuchsia-500",
    callLabel: "Call (SIP)",
    callNote: "Uses customer phone number via SIP Trunk if available.",
    integrationNote: "Instagram Direct Messaging API integration.",
  },
  telegram: {
    key: "telegram",
    label: "Telegram",
    shortLabel: "TG",
    icon: TelegramIcon,
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    avatarBadgeClass: "bg-[#26A5E4] text-white shadow-xs",
    dotClass: "bg-[#26A5E4]",
    callLabel: "Call (SIP)",
    callNote: "Uses customer phone number via SIP Trunk if available.",
    integrationNote: "Telegram Bot API webhook integration.",
  },
  sms: {
    key: "sms",
    label: "SMS",
    shortLabel: "SMS",
    icon: MessageSquare,
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    avatarBadgeClass: "bg-amber-500 text-white shadow-xs",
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
    avatarBadgeClass: "bg-violet-600 text-white shadow-xs",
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
