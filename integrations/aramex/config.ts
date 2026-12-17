import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "aramex",
  slug: "aramex",
  name: "Aramex",
  description:
    "Cross-border express across Middle East, South Asia, Africa, and Europe.",
  category: "courier",
  regionLabel: "Cross-Border Express",
  logoColor: "bg-red-700",
  logoLabel: "ARX",
  glowColor: "rgba(185, 28, 28, 0.16)",
  order: 100,
  keyLabel: "Account Number / Username",
  secretLabel: "Password",
  extraLabel: "Account Entity & Pin",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
