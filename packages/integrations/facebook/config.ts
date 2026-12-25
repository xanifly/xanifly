import type { IntegrationConfig } from "xanos";
import {
  buttonsTool,
  cardsTool,
  quickRepliesTool,
  receiptTool,
} from "xanos/rich-ui-tools";

const config: IntegrationConfig = {
  type: "integration",
  id: "facebook",
  name: "Facebook Page",
  description:
    "Connect your Facebook Page to handle Messenger chats, post comments, customer leads, and AI replies in one place.",
  badge: "Popular",
  icon: "facebook",
  color: "#1877f2",
  category: "messaging",
  order: 10,
  requirements: [
    "Admin role on the target Facebook Business Page",
    "Facebook Page ID and Page Access Token",
    "Messaging and Page permissions enabled on your Meta app",
  ],
  onGetStarted({ org, branch }) {
    window.location.href = `/api/integrations/facebook/connect?org=${encodeURIComponent(org.oid)}&branch=${encodeURIComponent(branch.bid)}`;
  },
  ai: {
    system: [
      {
        title: "Messenger Rich UI",
        scope: "customer",
        prompt: `
- Use \`send_quick_replies\` whenever offering short tappable choices (sizes, colors, payment methods, yes/no). Keep button titles short (<=20 chars).
- Use \`send_cards\` for rich carousel items and \`send_buttons\` for persistent action menus (e.g. \`Track Order\`, \`Talk to Agent\`).
- Always include your short reply text in the same turn as \`send_cards\` / \`send_quick_replies\` / \`send_buttons\`.
        `.trim(),
      },
    ],
    tools: [quickRepliesTool, cardsTool, buttonsTool, receiptTool],
  },
};

export default config;
