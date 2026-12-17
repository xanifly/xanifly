import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "paypal",
  slug: "paypal",
  name: "PayPal Checkout",
  description:
    "Let international buyers pay with PayPal balances, cards, and Pay Later.",
  category: "payment-gateway",
  regionLabel: "Digital Wallet",
  icon: "paypal",
  glowColor: "rgba(0, 48, 135, 0.16)",
  order: 70,
  keyLabel: "Client ID",
  secretLabel: "Client Secret",
  extraLabel: "Webhook ID (Optional)",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
