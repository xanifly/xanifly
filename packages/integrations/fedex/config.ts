import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "fedex",
  name: "FedEx",
  description:
    "International priority air freight, rate quotes, labels, and shipment tracking.",
  color: "#7e22ce",
  category: "shipping",
  order: 80,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:fedex:connect"));
  },
};

export default config;
