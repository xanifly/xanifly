import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "paperfly",
  slug: "paperfly",
  name: "Paperfly",
  description:
    "Doorstep cash-on-delivery logistics with automated tracking callbacks.",
  category: "courier",
  regionLabel: "Parcel Delivery",
  logoColor: "bg-sky-600",
  logoLabel: "PF",
  glowColor: "rgba(2, 132, 199, 0.16)",
  order: 50,
  keyLabel: "Merchant Username",
  secretLabel: "API Password / Key",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
