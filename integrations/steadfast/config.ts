import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "steadfast",
  slug: "steadfast",
  name: "Steadfast Courier",
  description:
    "Nationwide parcel booking, automated label printing, COD sync, and risk checks.",
  category: "courier",
  regionLabel: "Express Courier",
  badge: "Popular",
  logoColor: "bg-emerald-600",
  logoLabel: "SF",
  glowColor: "rgba(16, 185, 129, 0.16)",
  order: 10,
  keyLabel: "API Key",
  secretLabel: "Secret Key",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
