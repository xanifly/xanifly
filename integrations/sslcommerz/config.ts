import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "sslcommerz",
  slug: "sslcommerz",
  name: "SSLCommerz",
  description:
    "Process local Visa/Mastercard, bKash, Nagad, and net banking through SSLCommerz.",
  category: "payment-gateway",
  regionLabel: "Payment Gateway",
  badge: "Popular",
  icon: "sslcommerz",
  glowColor: "rgba(29, 78, 216, 0.16)",
  order: 30,
  keyLabel: "Store ID",
  secretLabel: "Store Password",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
