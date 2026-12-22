import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "easypost",
  name: "EasyPost (Multi-Carrier)",
  description:
    "Unified shipping rates, address verification, and labels for 100+ global carriers.",
  color: "#4f46e5",
  category: "shipping",
  order: 120,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:easypost:connect"));
  },
};

export default config;
