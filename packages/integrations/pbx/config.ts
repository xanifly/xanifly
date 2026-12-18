import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "pbx",
  name: "SIP / Cloud PBX",
  description:
    "Connect your PBX or SIP trunk for inbound/outbound business calls, extensions, and AI call routing.",
  category: "channel",
  badge: "Popular",
  icon: "pbx",
  color: "#10b981",
  order: 60,
  requirements: [
    "SIP Server hostname or public IP and port (5060 / 5061 / WSS)",
    "Active SIP extension username and authentication password",
    "Assigned DID / Caller ID number for inbound and outbound calls",
  ],
  onGetStarted({ scrollToConfig }) {
    scrollToConfig();
  },
};

export default config;
