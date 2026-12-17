import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "dhl",
  slug: "dhl",
  name: "DHL Express",
  description:
    "Global cross-border air express with commercial invoice & customs paperwork.",
  category: "courier",
  regionLabel: "Global Express",
  badge: "Popular",
  logoColor: "bg-amber-500 text-zinc-950",
  logoLabel: "DHL",
  glowColor: "rgba(245, 158, 11, 0.18)",
  order: 70,
  keyLabel: "MyDHL API Key",
  secretLabel: "API Secret",
  extraLabel: "DHL Account Number",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
