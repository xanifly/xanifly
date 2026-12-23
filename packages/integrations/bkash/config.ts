import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "bkash",
  name: "bKash Merchant",
  description:
    "Accept tokenized bKash checkout payments directly on invoices and online orders.",
  badge: "Popular",
  icon: "bkash",
  color: "#e2136e",
  category: "payment",
  order: 10,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:bkash:connect"));
  },
};

export default config;
