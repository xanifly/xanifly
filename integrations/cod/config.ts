import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "cod",
  slug: "cod",
  name: "Cash on Delivery (COD)",
  description:
    "Allow pay-on-delivery orders with branch collection and courier COD tracking.",
  category: "payment-gateway",
  regionLabel: "Manual / COD",
  icon: "cod",
  glowColor: "rgba(16, 185, 129, 0.16)",
  order: 50,
  keyLabel: "Collection Label / Policy",
  keyPlaceholder: "Standard Cash on Delivery",
  extraLabel: "Max Order Limit (Optional)",
  extraPlaceholder: "e.g. 50000",
  supportsSandbox: false,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
