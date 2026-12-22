import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "live_chat",
  name: "Website Live Chat",
  description:
    "Add an embeddable chat widget to your store or website so visitors can reach you anytime.",
  icon: "live_chat",
  color: "#6366f1",
  category: "messaging",
  order: 100,
  requirements: [
    "Your live storefront or website domain URL",
    "Access to paste a small script snippet in your site header",
    "Preferred branch for routing live visitor chats",
  ],
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:live_chat:connect"));
  },
};

export default config;
