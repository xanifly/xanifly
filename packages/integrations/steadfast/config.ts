import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "steadfast",
  name: "Steadfast Courier",
  description:
    "Nationwide parcel booking, automated label printing, COD sync, and risk checks.",
  badge: "Popular",
  color: "#00bf6f",
  category: "shipping",
  order: 10,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
