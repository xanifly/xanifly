import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "ecourier",
  slug: "ecourier",
  name: "eCourier",
  description:
    "Hub-tracked nationwide deliveries with wallet-on-delivery support.",
  category: "courier",
  regionLabel: "Parcel Delivery",
  logoColor: "bg-blue-600",
  logoLabel: "EC",
  glowColor: "rgba(37, 99, 235, 0.16)",
  order: 40,
  keyLabel: "API Key",
  secretLabel: "API Secret",
  extraLabel: "User ID",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
