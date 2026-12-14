import type { ComponentType } from "react";
import {
  CustomWebhookLogo,
  EmailChannelLogo,
  FacebookLogo,
  InstagramLogo,
  LiveChatLogo,
  MessengerLogo,
  PbxLogo,
  TelegramLogo,
  TikTokLogo,
  WhatsAppLogo,
} from "@/components/brand/PlatformLogos";

export type ChannelCategory = "messaging" | "voice" | "web";

export type ChannelDefinition = {
  id: string;
  name: string;
  description: string;
  category: ChannelCategory;
  badge?: "Popular" | "Beta";
  Logo: ComponentType<{ className?: string }>;
  glowColor: string;
  videoTitle: string;
  videoDuration: string;
  requirements: string[];
  highlights: string[];
};

export type ConnectedChannelConfig = {
  channelId: string;
  label: string;
  identifier: string;
  branchId: string;
  aiEnabled: boolean;
  config: Record<string, string>;
  connectedAt: string;
};

export const CHANNEL_CATEGORY_LABELS: Record<"all" | ChannelCategory, string> = {
  all: "All",
  voice: "Voice & PBX",
  messaging: "Messaging & Social",
  web: "Web & Email",
};

export const CHANNELS_CATALOG: ChannelDefinition[] = [
  {
    id: "pbx",
    name: "SIP / Cloud PBX",
    description:
      "Connect your PBX or SIP trunk for inbound/outbound business calls, extensions, and AI call routing.",
    category: "voice",
    badge: "Popular",
    Logo: PbxLogo,
    glowColor: "rgba(16, 185, 129, 0.16)",
    videoTitle: "Connect SIP Trunk & Configure Call Routing",
    videoDuration: "2:15",
    requirements: [
      "SIP Server hostname or public IP and port (5060 / 5061 / WSS)",
      "Active SIP extension username and authentication password",
      "Assigned DID / Caller ID number for inbound and outbound calls",
    ],
    highlights: [
      "Route incoming calls directly to specific store or office branches",
      "Enable AI Voice Assistant to greet callers and capture inquiries",
      "Keep all branch call details organized inside your workspace",
    ],
  },
  {
    id: "whatsapp",
    name: "WhatsApp Business API",
    description:
      "Connect WhatsApp Business Platform to manage customer chats, order alerts, and automated replies.",
    category: "messaging",
    badge: "Popular",
    Logo: WhatsAppLogo,
    glowColor: "rgba(37, 211, 102, 0.16)",
    videoTitle: "Connect WhatsApp Business Platform (API)",
    videoDuration: "2:40",
    requirements: [
      "Verified Meta Business Manager account",
      "Dedicated phone number not linked to standard WhatsApp App",
      "WhatsApp Phone Number ID and permanent Cloud API token",
    ],
    highlights: [
      "Send order confirmations, invoices, and delivery alerts automatically",
      "Handle customer DMs with your team and AI Assistant in one place",
      "Assign incoming conversations directly to the right branch",
    ],
  },
  {
    id: "messenger",
    name: "Facebook Messenger",
    description:
      "Connect Facebook Messenger to chat with customers, answer inquiries, and automate replies.",
    category: "messaging",
    badge: "Popular",
    Logo: MessengerLogo,
    glowColor: "rgba(0, 132, 255, 0.16)",
    videoTitle: "Connect Facebook Messenger to Xanifly",
    videoDuration: "1:50",
    requirements: [
      "Admin access to your business Facebook Page",
      "Facebook Page ID and Page Access Token",
      "Messaging permissions enabled on your Meta app or page",
    ],
    highlights: [
      "Respond instantly to product questions and order requests",
      "Let your AI Assistant quote prices and check stock automatically",
      "Route page messages cleanly across your support team",
    ],
  },
  {
    id: "facebook",
    name: "Facebook Page",
    description:
      "Link your Facebook Page to manage post comments, customer leads, and page engagement.",
    category: "messaging",
    Logo: FacebookLogo,
    glowColor: "rgba(24, 119, 242, 0.16)",
    videoTitle: "Link Your Facebook Business Page",
    videoDuration: "1:45",
    requirements: [
      "Admin role on the target Facebook Page",
      "Facebook Page URL or numeric Page ID",
      "Page access token for comment and lead sync",
    ],
    highlights: [
      "Capture leads from Facebook posts and promotions automatically",
      "Keep customer interactions tied to their CRM profile",
      "Monitor branch-specific page inquiries effortlessly",
    ],
  },
  {
    id: "instagram",
    name: "Instagram",
    description:
      "Connect Instagram to reply to private messages, story replies, and build stronger brand engagement.",
    category: "messaging",
    Logo: InstagramLogo,
    glowColor: "rgba(225, 48, 108, 0.16)",
    videoTitle: "Connect Instagram Business Messaging",
    videoDuration: "2:00",
    requirements: [
      "Instagram Professional (Business or Creator) account",
      "Instagram account linked to a Facebook Page",
      "Connected messages toggle enabled in Instagram settings",
    ],
    highlights: [
      "Reply to Instagram DMs and story mentions without switching apps",
      "Convert story inquiries into orders with AI product lookup",
      "Track customer conversations across branches",
    ],
  },
  {
    id: "tiktok",
    name: "TikTok Business",
    description:
      "Connect TikTok Business Messaging to engage new shoppers and respond to direct inquiries.",
    category: "messaging",
    badge: "Beta",
    Logo: TikTokLogo,
    glowColor: "rgba(37, 244, 238, 0.14)",
    videoTitle: "Connect TikTok Business Messaging",
    videoDuration: "2:10",
    requirements: [
      "Approved TikTok Business Account in an eligible region",
      "TikTok Business handle and messaging API credential",
      "Active callback permissions for incoming direct messages",
    ],
    highlights: [
      "Respond to TikTok shoppers asking about sizes, prices, or delivery",
      "Automate FAQ replies with your organization AI Assistant",
      "Centralize social commerce inquiries alongside orders",
    ],
  },
  {
    id: "telegram",
    name: "Telegram Bot",
    description:
      "Connect a Telegram Bot to provide real-time support, notifications, and order updates.",
    category: "messaging",
    Logo: TelegramLogo,
    glowColor: "rgba(38, 165, 228, 0.16)",
    videoTitle: "Create and Connect a Telegram Bot",
    videoDuration: "1:30",
    requirements: [
      "Telegram account with access to @BotFather",
      "Bot username (@your_business_bot) and HTTP API token",
      "Target branch for handling incoming bot messages",
    ],
    highlights: [
      "Set up in under two minutes with a BotFather token",
      "Provide automated customer support and catalog lookup",
      "Deliver instant notifications and team escalations",
    ],
  },
  {
    id: "whatsapp_calling",
    name: "WhatsApp Business Calling",
    description:
      "Handle direct customer voice calls placed through WhatsApp Business in your unified workspace.",
    category: "voice",
    badge: "Beta",
    Logo: WhatsAppLogo,
    glowColor: "rgba(37, 211, 102, 0.16)",
    videoTitle: "Enable WhatsApp Business Voice Calling",
    videoDuration: "2:20",
    requirements: [
      "Active WhatsApp Business Platform (API) phone number",
      "Calling permissions enabled in Meta Business Manager",
      "Default branch assigned to receive incoming calls",
    ],
    highlights: [
      "Receive voice calls directly from WhatsApp Business chats",
      "Route voice calls alongside your SIP / Cloud PBX setup",
      "Keep customer call and chat history unified",
    ],
  },
  {
    id: "live_chat",
    name: "Website Live Chat",
    description:
      "Add an embeddable chat widget to your store or website so visitors can reach you anytime.",
    category: "web",
    Logo: LiveChatLogo,
    glowColor: "rgba(99, 102, 241, 0.16)",
    videoTitle: "Install Website Live Chat Widget",
    videoDuration: "1:40",
    requirements: [
      "Your live storefront or website domain URL",
      "Access to paste a small script snippet in your site header",
      "Preferred branch for routing live visitor chats",
    ],
    highlights: [
      "Instant 24/7 website assistance powered by your AI Assistant",
      "Capture visitor contact details before handing off to staff",
      "Matches your Xanifly workspace theme automatically",
    ],
  },
  {
    id: "email",
    name: "Business Email (SMTP / IMAP)",
    description:
      "Connect your support email address to receive and reply to customer threads centrally.",
    category: "web",
    Logo: EmailChannelLogo,
    glowColor: "rgba(245, 158, 11, 0.16)",
    videoTitle: "Connect Support Email (SMTP / IMAP)",
    videoDuration: "2:05",
    requirements: [
      "Business support email address (e.g. support@yourstore.com)",
      "App password or SMTP/IMAP authentication credentials",
      "SPF/DKIM verified domain for reliable delivery",
    ],
    highlights: [
      "Keep customer email threads organized next to social chats",
      "Draft intelligent replies using catalog and order context",
      "Route department emails to the right branch",
    ],
  },
  {
    id: "custom_webhook",
    name: "Custom Channel",
    description:
      "Connect any custom social platform or external messaging system using signed webhooks.",
    category: "web",
    Logo: CustomWebhookLogo,
    glowColor: "rgba(249, 115, 22, 0.16)",
    videoTitle: "Connect a Custom Webhook Channel",
    videoDuration: "2:30",
    requirements: [
      "Public HTTPS endpoint capable of receiving JSON webhooks",
      "Optional shared signing secret for payload verification",
      "Target branch for incoming custom channel messages",
    ],
    highlights: [
      "Integrate proprietary mobile apps, marketplaces, or regional apps",
      "Forward incoming payloads to AI Assistant or human agents",
      "Flexible webhook authentication with signed secrets",
    ],
  },
];

export function findChannelById(id: string): ChannelDefinition | null {
  return CHANNELS_CATALOG.find((c) => c.id === id) ?? null;
}

function channelStorageKey(orgId: number) {
  return `xanifly_org_channels_${orgId}`;
}

export function readConnectedChannels(
  orgId: number,
): Record<string, ConnectedChannelConfig> {
  if (!orgId || typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(channelStorageKey(orgId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeConnectedChannels(
  orgId: number,
  next: Record<string, ConnectedChannelConfig>,
) {
  if (!orgId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(channelStorageKey(orgId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}
