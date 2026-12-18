import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "sslcommerz",
  name: "SSLCommerz",
  description:
    "Process local Visa/Mastercard, bKash, Nagad, and net banking through SSLCommerz.",
  category: "payment-gateway",
  badge: "Popular",
  icon: "sslcommerz",
  color: "#1d4ed8",
  order: 30,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
