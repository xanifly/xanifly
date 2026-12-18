import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "sms_gateway",
  name: "Bulk SMS Gateway",
  description:
    "Send automated order confirmations, OTPs, and delivery alerts via local or global SMS.",
  icon: "sms_gateway",
  color: "#f59e0b",
  category: "messaging",
  order: 90,
  requirements: [
    "Active Bulk SMS provider account with API Key / Token",
    "Approved Sender ID / masking name for transactional SMS",
    "Default branch assigned for automated alerts",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
