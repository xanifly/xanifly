import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "ecourier",
  name: "eCourier",
  description:
    "Hub-tracked nationwide deliveries with wallet-on-delivery support.",
  color: "#602d90",
  category: "shipping",
  order: 40,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
