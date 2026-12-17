import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "telegram",
  slug: "telegram",
  name: "Telegram Bot",
  description:
    "Connect a Telegram Bot to provide real-time support, notifications, and order updates.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Social",
  icon: "telegram",
  glowColor: "rgba(38, 165, 228, 0.16)",
  order: 80,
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
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
