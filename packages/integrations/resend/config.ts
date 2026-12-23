import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "resend",
  name: "Resend",
  description:
    "Send transactional emails, invoices, order confirmations, and alerts via Resend API.",
  badge: "Popular",
  icon: "resend",
  color: "#111827",
  category: "messaging",
  order: 105,
  requirements: [
    "Resend account & API Key (re_...)",
    "Verified sender domain or Resend onboarding address",
  ],
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:resend:connect"));
  },
};

export default config;
