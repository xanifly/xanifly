import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "manual_courier",
  slug: "manual-courier",
  name: "Manual / Custom Courier",
  description:
    "Record tracking numbers for third-party freight, regional carriers, or your own fleet.",
  category: "courier",
  regionLabel: "Manual / Custom",
  logoColor: "bg-zinc-700",
  glowColor: "rgba(113, 113, 122, 0.16)",
  order: 60,
  keyLabel: "Carrier / Service Name",
  keyPlaceholder: "e.g. Regional Express / Own Fleet",
  extraLabel: "Default Tracking URL Pattern (Optional)",
  extraPlaceholder: "https://...",
  supportsSandbox: false,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
