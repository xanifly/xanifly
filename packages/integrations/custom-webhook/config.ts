import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "custom_webhook",
  name: "Custom Channel",
  description:
    "Connect any custom social platform or external messaging system using signed webhooks.",
  icon: "custom_webhook",
  color: "#f97316",
  category: "webhook",
  order: 120,
  requirements: [
    "Public HTTPS endpoint capable of receiving JSON webhooks",
    "Optional shared signing secret for payload verification",
    "Target branch for incoming custom channel messages",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
