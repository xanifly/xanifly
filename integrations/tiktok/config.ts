import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "tiktok",
  slug: "tiktok",
  name: "TikTok Business",
  description:
    "Connect TikTok Business Messaging to engage new shoppers and respond to direct inquiries.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Social",
  badge: "Beta",
  icon: "tiktok",
  glowColor: "rgba(37, 244, 238, 0.14)",
  order: 70,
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
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
