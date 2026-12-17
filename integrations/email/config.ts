import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "email",
  slug: "email",
  name: "Business Email (SMTP / IMAP)",
  description:
    "Connect your support email address to receive and reply to customer threads centrally.",
  category: "channel",
  subCategory: "web",
  regionLabel: "Web & Email",
  icon: "email",
  glowColor: "rgba(245, 158, 11, 0.16)",
  order: 110,
  videoTitle: "Connect Support Email (SMTP / IMAP)",
  videoDuration: "2:05",
  requirements: [
    "Business support email address (e.g. support@yourstore.com)",
    "App password or SMTP/IMAP authentication credentials",
    "SPF/DKIM verified domain for reliable delivery",
  ],
  highlights: [
    "Keep customer email threads organized next to social chats",
    "Draft intelligent replies using catalog and order context",
    "Route department emails to the right branch",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
