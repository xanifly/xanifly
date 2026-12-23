import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "nagad",
  name: "Nagad Merchant",
  description:
    "Collect instant Nagad mobile wallet payments for POS, invoices, and storefronts.",
  icon: "nagad",
  color: "#f25c19",
  category: "payment",
  order: 20,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:nagad:connect"));
  },
};

export default config;
