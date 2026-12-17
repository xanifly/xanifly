import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "nagad",
  slug: "nagad",
  name: "Nagad Merchant",
  description:
    "Collect instant Nagad mobile wallet payments for POS, invoices, and storefronts.",
  category: "payment-gateway",
  regionLabel: "Mobile Wallet",
  icon: "nagad",
  glowColor: "rgba(242, 92, 25, 0.16)",
  order: 20,
  keyLabel: "Merchant ID",
  secretLabel: "Merchant Private Key",
  extraLabel: "Public Key / PG Key",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
