import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "aamarpay",
  slug: "aamarpay",
  name: "aamarPay",
  description:
    "Online payment gateway for cards, digital wallets, and automated payment links.",
  category: "payment-gateway",
  regionLabel: "Payment Gateway",
  icon: "aamarpay",
  glowColor: "rgba(22, 163, 74, 0.16)",
  order: 40,
  keyLabel: "Store ID",
  secretLabel: "Signature Key",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
