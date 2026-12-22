import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "ups",
  name: "UPS",
  description:
    "Worldwide B2B & e-commerce parcel shipping across US, Europe, and APAC.",
  color: "#92400e",
  category: "shipping",
  order: 90,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:ups:connect"));
  },
};

export default config;
