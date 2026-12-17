import type { IntegrationConfig } from "@/types/integration";

const config: IntegrationConfig = {
  type: "integration",
  id: "pbx",
  slug: "pbx",
  name: "SIP / Cloud PBX",
  description:
    "Connect your PBX or SIP trunk for inbound/outbound business calls, extensions, and AI call routing.",
  category: "channel",
  subCategory: "voice",
  regionLabel: "Voice & PBX",
  badge: "Popular",
  icon: "pbx",
  glowColor: "rgba(16, 185, 129, 0.16)",
  order: 60,
  videoTitle: "Connect SIP Trunk & Configure Call Routing",
  videoDuration: "2:15",
  requirements: [
    "SIP Server hostname or public IP and port (5060 / 5061 / WSS)",
    "Active SIP extension username and authentication password",
    "Assigned DID / Caller ID number for inbound and outbound calls",
  ],
  highlights: [
    "Route incoming calls directly to specific store or office branches",
    "Enable AI Voice Assistant to greet callers and capture inquiries",
    "Keep all branch call details organized inside your workspace",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
