import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "fedex",
  name: "FedEx",
  description:
    "International priority air freight, rate quotes, labels, and shipment tracking.",
  category: "courier",
  color: "#7e22ce",
  order: 80,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
