import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "fedex",
  slug: "fedex",
  name: "FedEx",
  description:
    "International priority air freight, rate quotes, labels, and shipment tracking.",
  category: "courier",
  regionLabel: "Global Express",
  logoColor: "bg-purple-700",
  logoLabel: "FX",
  glowColor: "rgba(126, 34, 206, 0.16)",
  order: 80,
  keyLabel: "Client ID (API Key)",
  secretLabel: "Client Secret",
  extraLabel: "Shipping Account Number",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
