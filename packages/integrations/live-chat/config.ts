import type { IntegrationConfig } from "xanos";
import {
  buttonsTool,
  cardsTool,
  quickRepliesTool,
  receiptTool,
} from "xanos/rich-ui-tools";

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
  ai: {
    system: [
      {
        title: "Live Chat Widget UI",
        scope: "customer",
        prompt: `
- Use \`send_quick_replies\` for short tappable options, \`send_cards\` for carousel items, and \`send_buttons\` for quick actions.
- Include your short reply text in the same turn so responses feel instant in the website chat widget.
        `.trim(),
      },
    ],
    tools: [quickRepliesTool, cardsTool, buttonsTool, receiptTool],
  },
};

export default config;
