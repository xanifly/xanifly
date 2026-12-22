import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "manual_courier",
  name: "Manual / Custom Courier",
  description:
    "Record tracking numbers for third-party freight, regional carriers, or your own fleet.",
  color: "#71717a",
  category: "shipping",
  order: 60,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:manual-courier:connect"));
  },
};

export default config;
