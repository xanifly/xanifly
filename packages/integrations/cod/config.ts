import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "cod",
  name: "Cash on Delivery (COD)",
  description:
    "Allow pay-on-delivery orders with branch collection and courier COD tracking.",
  category: "payment-gateway",
  icon: "cod",
  color: "#10b981",
  order: 50,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
