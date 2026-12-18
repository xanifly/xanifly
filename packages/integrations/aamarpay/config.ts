import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "aamarpay",
  name: "aamarPay",
  description:
    "Online payment gateway for cards, digital wallets, and automated payment links.",
  category: "payment-gateway",
  icon: "aamarpay",
  color: "#16a34a",
  order: 40,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
