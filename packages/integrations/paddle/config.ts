import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "paddle",
  name: "Paddle",
  description:
    "Merchant-of-record global billing with automated VAT/sales tax compliance.",
  icon: "paddle",
  color: "#facc15",
  category: "payment",
  order: 80,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:paddle:connect"));
  },
};

export default config;
