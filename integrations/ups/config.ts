import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "ups",
  slug: "ups",
  name: "UPS",
  description:
    "Worldwide B2B & e-commerce parcel shipping across US, Europe, and APAC.",
  category: "courier",
  regionLabel: "Global Express",
  logoColor: "bg-amber-800",
  logoLabel: "UPS",
  glowColor: "rgba(146, 64, 14, 0.16)",
  order: 90,
  keyLabel: "Client ID",
  secretLabel: "Client Secret",
  extraLabel: "Shipper Account Number",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
