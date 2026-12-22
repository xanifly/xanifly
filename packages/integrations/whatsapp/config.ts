import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "whatsapp",
  name: "WhatsApp",
  description:
    "Connect WhatsApp Business Platform for customer chats, voice calling, order alerts, and automated replies.",
  badge: "Popular",
  icon: "whatsapp",
  color: "#25d366",
  category: "messaging",
  order: 20,
  requirements: [
    "Verified Meta Business Manager account",
    "Dedicated phone number not linked to standard WhatsApp App",
    "WhatsApp Phone Number ID and permanent Cloud API token",
  ],
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:whatsapp:connect"));
  },
};

export default config;
