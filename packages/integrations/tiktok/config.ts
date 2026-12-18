import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "tiktok",
  name: "TikTok Business",
  description:
    "Connect TikTok Business Messaging to engage new shoppers and respond to direct inquiries.",
  badge: "Beta",
  icon: "tiktok",
  color: "#25f4ee",
  category: "messaging",
  order: 70,
  requirements: [
    "Approved TikTok Business Account in an eligible region",
    "TikTok Business handle and messaging API credential",
    "Active callback permissions for incoming direct messages",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
