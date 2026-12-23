import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "razorpay",
  name: "Razorpay",
  description:
    "Accept UPI, international cards, and netbanking across South Asia & global buyers.",
  icon: "razorpay",
  color: "#3395ff",
  category: "payment",
  order: 90,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:razorpay:connect"));
  },
};

export default config;
