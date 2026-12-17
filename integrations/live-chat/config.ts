import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "live_chat",
  slug: "live-chat",
  name: "Website Live Chat",
  description:
    "Add an embeddable chat widget to your store or website so visitors can reach you anytime.",
  category: "channel",
  subCategory: "web",
  regionLabel: "Web & Email",
  icon: "live_chat",
  glowColor: "rgba(99, 102, 241, 0.16)",
  order: 100,
  videoTitle: "Install Website Live Chat Widget",
  videoDuration: "1:40",
  requirements: [
    "Your live storefront or website domain URL",
    "Access to paste a small script snippet in your site header",
    "Preferred branch for routing live visitor chats",
  ],
  highlights: [
    "Instant 24/7 website assistance powered by your AI Assistant",
    "Capture visitor contact details before handing off to staff",
    "Matches your Xanifly workspace theme automatically",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
