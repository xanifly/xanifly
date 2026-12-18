import type { IntegrationConfig } from "xanos";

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
};

export default config;
