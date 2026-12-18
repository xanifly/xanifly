import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "redx",
  name: "RedX Logistics",
  description:
    "Automated parcel creation, pickup scheduling, and live tracking webhooks.",
  category: "courier",
  color: "#e11d48",
  order: 30,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
