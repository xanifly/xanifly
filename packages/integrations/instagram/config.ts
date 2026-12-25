import type { IntegrationConfig } from "xanos";
import {
  buttonsTool,
  cardsTool,
  quickRepliesTool,
} from "xanos/rich-ui-tools";

const config: IntegrationConfig = {
  type: "integration",
  id: "instagram",
  name: "Instagram",
  description:
    "Connect Instagram to reply to private messages, story replies, and build stronger brand engagement.",
  icon: "instagram",
  color: "#e1306c",
  category: "messaging",
  order: 40,
  requirements: [
    "Instagram Professional (Business or Creator) account",
    "Instagram account linked to a Facebook Page",
    "Connected messages toggle enabled in Instagram settings",
  ],
  onGetStarted({ org, branch }) {
    window.location.href = `/api/integrations/instagram/connect?org=${encodeURIComponent(org.oid)}&branch=${encodeURIComponent(branch.bid)}`;
  },
  ai: {
    system: [
      {
        title: "Instagram DM Formatting",
        scope: "customer",
        prompt: `
- Keep replies concise and mobile-friendly for Instagram DMs.
- Use \`send_quick_replies\` for short choices (sizes, colors, yes/no) and \`send_cards\` when presenting items. Include your short reply text in the same turn.
        `.trim(),
      },
    ],
    tools: [quickRepliesTool, cardsTool, buttonsTool],
  },
};

export default config;
