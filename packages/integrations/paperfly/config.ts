import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paperfly",
  name: "Paperfly",
  description:
    "Doorstep cash-on-delivery logistics with automated tracking callbacks.",
  color: "#0284c7",
  category: "shipping",
  order: 50,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:paperfly:connect"));
  },
};

export default config;
