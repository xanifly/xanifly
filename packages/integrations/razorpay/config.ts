import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "razorpay",
  name: "Razorpay",
  description:
    "Accept UPI, international cards, and netbanking across South Asia & global buyers.",
  category: "payment-gateway",
  icon: "razorpay",
  color: "#3395ff",
  order: 90,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
