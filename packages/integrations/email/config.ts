import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "email",
  name: "Business Email (SMTP / IMAP)",
  description:
    "Connect your support email address (Gmail, Zoho, cPanel, Namecheap) centrally.",
  icon: "email",
  color: "#f59e0b",
  category: "messaging",
  order: 110,
  requirements: [
    "Business support email address (e.g. support@yourstore.com)",
    "App password or SMTP/IMAP authentication credentials",
    "SPF/DKIM verified domain for reliable delivery",
  ],
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:email:connect"));
  },
};

export default config;
