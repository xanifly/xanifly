import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "square",
  name: "Square",
  description:
    "Unified in-person POS and online card processing for US, UK, CA, and AU.",
  category: "payment-gateway",
  icon: "square",
  color: "#111827",
  order: 100,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
