import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "shippo",
  slug: "shippo",
  name: "Shippo (Multi-Carrier)",
  description:
    "Connect USPS, Royal Mail, Canada Post, Australia Post, DHL, and UPS via one API.",
  category: "courier",
  regionLabel: "Multi-Carrier · 50+ Carriers",
  logoColor: "bg-emerald-700",
  logoLabel: "SHP",
  glowColor: "rgba(4, 120, 87, 0.16)",
  order: 110,
  keyLabel: "Shippo API Token",
  keyPlaceholder: "shippo_live_...",
  extraLabel: "Webhook Secret (Optional)",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
