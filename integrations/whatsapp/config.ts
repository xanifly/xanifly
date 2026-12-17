import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "whatsapp",
  slug: "whatsapp",
  name: "WhatsApp",
  description:
    "Connect WhatsApp Business Platform for customer chats, voice calling, order alerts, and automated replies.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Voice",
  badge: "Popular",
  icon: "whatsapp",
  glowColor: "rgba(37, 211, 102, 0.16)",
  order: 20,
  videoTitle: "Connect WhatsApp Business Platform (API)",
  videoDuration: "2:40",
  requirements: [
    "Verified Meta Business Manager account",
    "Dedicated phone number not linked to standard WhatsApp App",
    "WhatsApp Phone Number ID and permanent Cloud API token",
  ],
  highlights: [
    "Handle WhatsApp chats and Business Voice Calling on the same number",
    "Send order confirmations, invoices, and delivery alerts automatically",
    "Route incoming conversations and calls directly to the right branch",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
