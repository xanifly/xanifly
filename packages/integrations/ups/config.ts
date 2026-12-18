import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "ups",
  name: "UPS",
  description:
    "Worldwide B2B & e-commerce parcel shipping across US, Europe, and APAC.",
  category: "courier",
  color: "#92400e",
  order: 90,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
