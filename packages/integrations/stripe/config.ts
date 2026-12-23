import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "stripe",
  name: "Stripe",
  description:
    "Accept global cards, Apple Pay, Google Pay, and multi-currency payouts.",
  badge: "Popular",
  icon: "stripe",
  color: "#635bff",
  category: "payment",
  order: 60,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:stripe:connect"));
  },
};

export default config;
