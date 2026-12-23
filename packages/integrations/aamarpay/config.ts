import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "aamarpay",
  name: "aamarPay",
  description:
    "Online payment gateway for cards, digital wallets, and automated payment links.",
  icon: "aamarpay",
  color: "#16a34a",
  category: "payment",
  order: 40,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:aamarpay:connect"));
  },
};

export default config;
