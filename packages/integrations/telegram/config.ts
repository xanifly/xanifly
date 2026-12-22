import type { IntegrationConfig } from "xanos";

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
};

export default config;
