import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "easypost",
  slug: "easypost",
  name: "EasyPost (Multi-Carrier)",
  description:
    "Unified shipping rates, address verification, and labels for 100+ global carriers.",
  category: "courier",
  regionLabel: "Multi-Carrier · 100+ Carriers",
  logoColor: "bg-indigo-600",
  logoLabel: "EP",
  glowColor: "rgba(79, 70, 229, 0.16)",
  order: 120,
  keyLabel: "EasyPost API Key",
  extraLabel: "Webhook Secret (Optional)",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
