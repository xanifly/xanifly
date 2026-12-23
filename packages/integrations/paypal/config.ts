import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paypal",
  name: "PayPal Checkout",
  description:
    "Let international buyers pay with PayPal balances, cards, and Pay Later.",
  icon: "paypal",
  color: "#003087",
  category: "payment",
  order: 70,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:paypal:connect"));
  },
};

export default config;
