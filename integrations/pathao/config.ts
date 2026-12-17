import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "pathao",
  slug: "pathao",
  name: "Pathao Courier",
  description:
    "Fast inside-city and nationwide parcel dispatch with branch store mapping.",
  category: "courier",
  regionLabel: "Express Courier",
  badge: "Popular",
  logoColor: "bg-red-600",
  logoLabel: "PT",
  glowColor: "rgba(220, 38, 38, 0.16)",
  order: 20,
  keyLabel: "Client ID",
  secretLabel: "Client Secret",
  extraLabel: "Default Store ID",
  extraPlaceholder: "e.g. 14285",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
