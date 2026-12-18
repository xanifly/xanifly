import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "manual_courier",
  name: "Manual / Custom Courier",
  description:
    "Record tracking numbers for third-party freight, regional carriers, or your own fleet.",
  category: "courier",
  color: "#71717a",
  order: 60,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
