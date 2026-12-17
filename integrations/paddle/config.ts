import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "paddle",
  slug: "paddle",
  name: "Paddle",
  description:
    "Merchant-of-record global billing with automated VAT/sales tax compliance.",
  category: "payment-gateway",
  regionLabel: "Merchant of Record",
  icon: "paddle",
  glowColor: "rgba(250, 204, 21, 0.16)",
  order: 80,
  keyLabel: "Client-side Token / Vendor ID",
  secretLabel: "API Key",
  extraLabel: "Notification Secret",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
