import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paypal",
  name: "PayPal Checkout",
  description:
    "Let international buyers pay with PayPal balances, cards, and Pay Later.",
  category: "payment-gateway",
  icon: "paypal",
  color: "#003087",
  order: 70,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
