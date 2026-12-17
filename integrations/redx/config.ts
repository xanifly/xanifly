import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "redx",
  slug: "redx",
  name: "RedX Logistics",
  description:
    "Automated parcel creation, pickup scheduling, and live tracking webhooks.",
  category: "courier",
  regionLabel: "Parcel Delivery",
  logoColor: "bg-rose-600",
  logoLabel: "RX",
  glowColor: "rgba(225, 29, 72, 0.16)",
  order: 30,
  keyLabel: "API Access Token",
  extraLabel: "Pickup Store ID",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
