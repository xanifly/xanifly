import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "steadfast",
  name: "Steadfast Courier",
  description:
    "Nationwide parcel booking, automated label printing, COD sync, and risk checks.",
  category: "courier",
  badge: "Popular",
  color: "#10b981",
  order: 10,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
