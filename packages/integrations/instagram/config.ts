import type { IntegrationConfig } from "xanos";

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
};

export default config;
