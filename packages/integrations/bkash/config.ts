import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "bkash",
  name: "bKash Merchant",
  description:
    "Accept tokenized bKash checkout payments directly on invoices and online orders.",
  category: "payment-gateway",
  badge: "Popular",
  icon: "bkash",
  color: "#e2136e",
  order: 10,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
