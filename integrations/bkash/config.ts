import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "bkash",
  slug: "bkash",
  name: "bKash Merchant",
  description:
    "Accept tokenized bKash checkout payments directly on invoices and online orders.",
  category: "payment-gateway",
  regionLabel: "Mobile Wallet",
  badge: "Popular",
  icon: "bkash",
  glowColor: "rgba(226, 19, 110, 0.16)",
  order: 10,
  keyLabel: "App Key / Merchant Username",
  secretLabel: "App Secret / Password",
  extraLabel: "Merchant Wallet Number",
  extraPlaceholder: "+1 555 010 0199",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
