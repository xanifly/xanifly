import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "square",
  name: "Square",
  description:
    "Unified in-person POS and online card processing for US, UK, CA, and AU.",
  icon: "square",
  color: "#111827",
  category: "payment",
  order: 100,
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:square:connect"));
  },
};

export default config;
