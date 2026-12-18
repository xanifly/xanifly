import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "shippo",
  name: "Shippo (Multi-Carrier)",
  description:
    "Connect USPS, Royal Mail, Canada Post, Australia Post, DHL, and UPS via one API.",
  category: "courier",
  color: "#047857",
  order: 110,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
