import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "cod",
  name: "Cash on Delivery (COD)",
  description:
    "Allow pay-on-delivery orders with branch collection and courier COD tracking.",
  icon: "cod",
  color: "#10b981",
  category: "payment",
  order: 50,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:cod:connect"));
  },
};

export default config;
