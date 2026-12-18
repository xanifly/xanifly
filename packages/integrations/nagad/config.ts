import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "nagad",
  name: "Nagad Merchant",
  description:
    "Collect instant Nagad mobile wallet payments for POS, invoices, and storefronts.",
  category: "payment-gateway",
  icon: "nagad",
  color: "#f25c19",
  order: 20,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
