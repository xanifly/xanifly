import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "pathao",
  name: "Pathao Courier",
  description:
    "Fast inside-city and nationwide parcel dispatch with branch store mapping.",
  badge: "Popular",
  color: "#e83330",
  category: "shipping",
  order: 20,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:pathao:connect"));
  },
};

export default config;
