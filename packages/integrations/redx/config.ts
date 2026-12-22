import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "redx",
  name: "RedX Logistics",
  description:
    "Automated parcel creation, pickup scheduling, and live tracking webhooks.",
  color: "#eb2127",
  category: "shipping",
  order: 30,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:redx:connect"));
  },
};

export default config;
