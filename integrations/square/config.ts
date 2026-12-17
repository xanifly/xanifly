import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "square",
  slug: "square",
  name: "Square",
  description:
    "Unified in-person POS and online card processing for US, UK, CA, and AU.",
  category: "payment-gateway",
  regionLabel: "POS & Online",
  icon: "square",
  glowColor: "rgba(17, 24, 39, 0.16)",
  order: 100,
  keyLabel: "Application ID",
  secretLabel: "Access Token",
  extraLabel: "Location ID",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
