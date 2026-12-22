import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "shippo",
  name: "Shippo (Multi-Carrier)",
  description:
    "Connect USPS, Royal Mail, Canada Post, Australia Post, DHL, and UPS via one API.",
  color: "#047857",
  category: "shipping",
  order: 110,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:shippo:connect"));
  },
};

export default config;
