import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "aramex",
  name: "Aramex",
  description:
    "Cross-border express across Middle East, South Asia, Africa, and Europe.",
  color: "#b91c1c",
  category: "shipping",
  order: 100,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:aramex:connect"));
  },
};

export default config;
