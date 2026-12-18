import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "facebook",
  slug: "facebook",
  name: "Facebook Page",
  description:
    "Connect your Facebook Page to handle Messenger chats, post comments, customer leads, and AI replies in one place.",
  category: "channel",
  subCategory: "messaging",
  regionLabel: "Messaging & Social",
  badge: "Popular",
  icon: "facebook",
  glowColor: "rgba(24, 119, 242, 0.16)",
  order: 10,
  videoTitle: "Connect Facebook Page & Messenger",
  videoDuration: "1:50",
  requirements: [
    "Admin role on the target Facebook Business Page",
    "Facebook Page ID and Page Access Token",
    "Messaging and Page permissions enabled on your Meta app",
  ],
  highlights: [
    "Reply to Messenger DMs and post comments from one unified inbox",
    "Capture leads from Facebook posts and Lead Ads into CRM automatically",
    "Let your AI Assistant answer product, stock, and order inquiries 24/7",
  ],
  onGetStarted({ org, branch }) {
    window.location.href = `/api/integrations/facebook/connect?org=${encodeURIComponent(org.oid)}&branch=${encodeURIComponent(branch.bid)}`;
  },
};

export default config;
