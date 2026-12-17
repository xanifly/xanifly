import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "sms_gateway",
  slug: "sms-gateway",
  name: "Bulk SMS Gateway",
  description:
    "Send automated order confirmations, OTPs, and delivery alerts via local or global SMS.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Social",
  icon: "sms_gateway",
  glowColor: "rgba(245, 158, 11, 0.16)",
  order: 90,
  videoTitle: "Connect Your Bulk SMS Provider",
  videoDuration: "1:45",
  requirements: [
    "Active Bulk SMS provider account with API Key / Token",
    "Approved Sender ID / masking name for transactional SMS",
    "Default branch assigned for automated alerts",
  ],
  highlights: [
    "Send instant order confirmations and shipment updates via SMS",
    "Supports regional and global SMS gateways",
    "Automated fallback alerts when customers are unreachable online",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
