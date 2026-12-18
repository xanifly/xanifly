import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "aramex",
  name: "Aramex",
  description:
    "Cross-border express across Middle East, South Asia, Africa, and Europe.",
  category: "courier",
  color: "#b91c1c",
  order: 100,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
