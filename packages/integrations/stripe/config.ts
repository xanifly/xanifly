import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "stripe",
  name: "Stripe",
  description:
    "Accept global cards, Apple Pay, Google Pay, and multi-currency payouts.",
  category: "payment-gateway",
  badge: "Popular",
  icon: "stripe",
  color: "#635bff",
  order: 60,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
