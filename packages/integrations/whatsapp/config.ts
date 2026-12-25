import type { IntegrationConfig } from "xanos";
import { buttonsTool, quickRepliesTool } from "xanos/rich-ui-tools";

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
  ai: {
    system: [
      {
        title: "WhatsApp Formatting",
        scope: "customer",
        prompt: `
- Keep WhatsApp replies short and easy to scan on mobile.
- Use \`send_quick_replies\` or \`send_buttons\` (max 3 persistent buttons, titles <=20 chars) for tappable choices. Include your reply text in the same turn.
        `.trim(),
      },
    ],
    tools: [quickRepliesTool, buttonsTool],
  },
};

export default config;
