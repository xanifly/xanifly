import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paperfly",
  name: "Paperfly",
  description:
    "Doorstep cash-on-delivery logistics with automated tracking callbacks.",
  category: "courier",
  color: "#0284c7",
  order: 50,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
