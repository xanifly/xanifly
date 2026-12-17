import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "custom_webhook",
  slug: "custom-webhook",
  name: "Custom Channel",
  description:
    "Connect any custom social platform or external messaging system using signed webhooks.",
  category: "channel",
  subCategory: "web",
  regionLabel: "Web & Email",
  icon: "custom_webhook",
  glowColor: "rgba(249, 115, 22, 0.16)",
  order: 120,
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
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
