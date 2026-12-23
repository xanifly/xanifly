import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "sslcommerz",
  name: "SSLCommerz",
  description:
    "Process local Visa/Mastercard, bKash, Nagad, and net banking through SSLCommerz.",
  badge: "Popular",
  icon: "sslcommerz",
  color: "#1d4ed8",
  category: "payment",
  order: 30,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:sslcommerz:connect"));
  },
};

export default config;
