import type { IntegrationConfig } from "xanos";
import {
  buttonsTool,
  cardsTool,
  quickRepliesTool,
} from "xanos/rich-ui-tools";

const config: IntegrationConfig = {
  type: "integration",
  id: "telegram",
  name: "Telegram Bot",
  description:
    "Connect a Telegram Bot to provide real-time support, notifications, and order updates.",
  icon: "telegram",
  color: "#26a5e4",
  category: "messaging",
  order: 80,
  requirements: [
    "Telegram account with access to @BotFather",
    "Bot username (@your_business_bot) and HTTP API token",
    "Target branch for handling incoming bot messages",
  ],
  onGetStarted() {
    window.dispatchEvent(new CustomEvent("xanos:telegram:connect"));
  },
  ai: {
    system: [
      {
        title: "Telegram Formatting",
        scope: "customer",
        prompt: `
- Keep replies concise and clear for Telegram chat.
- Use \`send_quick_replies\`, \`send_cards\`, or \`send_buttons\` when offering choices or displaying items. Include your reply text in the same turn.
        `.trim(),
      },
    ],
    tools: [quickRepliesTool, cardsTool, buttonsTool],
  },
};

export default config;
