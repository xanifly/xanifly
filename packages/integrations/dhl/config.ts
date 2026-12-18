import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "dhl",
  name: "DHL Express",
  description:
    "Global cross-border air express with commercial invoice & customs paperwork.",
  badge: "Popular",
  color: "#f59e0b",
  category: "shipping",
  order: 70,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
