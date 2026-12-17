import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "stripe",
  slug: "stripe",
  name: "Stripe",
  description:
    "Accept global cards, Apple Pay, Google Pay, and multi-currency payouts.",
  category: "payment-gateway",
  regionLabel: "Card Processing",
  badge: "Popular",
  icon: "stripe",
  glowColor: "rgba(99, 91, 255, 0.16)",
  order: 60,
  keyLabel: "Publishable Key",
  keyPlaceholder: "pk_live_...",
  secretLabel: "Secret Key",
  extraLabel: "Webhook Signing Secret",
  extraPlaceholder: "whsec_...",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
