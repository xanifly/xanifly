import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "easypost",
  name: "EasyPost (Multi-Carrier)",
  description:
    "Unified shipping rates, address verification, and labels for 100+ global carriers.",
  category: "courier",
  color: "#4f46e5",
  order: 120,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
