import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "ecourier",
  name: "eCourier",
  description:
    "Hub-tracked nationwide deliveries with wallet-on-delivery support.",
  category: "courier",
  color: "#2563eb",
  order: 40,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
