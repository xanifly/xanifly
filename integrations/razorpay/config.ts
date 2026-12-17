import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "razorpay",
  slug: "razorpay",
  name: "Razorpay",
  description:
    "Accept UPI, international cards, and netbanking across South Asia & global buyers.",
  category: "payment-gateway",
  regionLabel: "Online Payments",
  icon: "razorpay",
  glowColor: "rgba(51, 149, 255, 0.16)",
  order: 90,
  keyLabel: "Key ID",
  secretLabel: "Key Secret",
  extraLabel: "Webhook Secret",
  supportsSandbox: true,
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
