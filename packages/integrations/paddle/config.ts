import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paddle",
  name: "Paddle",
  description:
    "Merchant-of-record global billing with automated VAT/sales tax compliance.",
  category: "payment-gateway",
  icon: "paddle",
  color: "#facc15",
  order: 80,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
