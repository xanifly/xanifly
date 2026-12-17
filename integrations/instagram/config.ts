import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "instagram",
  slug: "instagram",
  name: "Instagram",
  description:
    "Connect Instagram to reply to private messages, story replies, and build stronger brand engagement.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Social",
  icon: "instagram",
  glowColor: "rgba(225, 48, 108, 0.16)",
  order: 40,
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
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
