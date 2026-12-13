import type { Metadata } from "xanix";

export const metadata: Metadata = {
  lang: "en",
  charset: "utf-8",
  viewport: "width=device-width, initial-scale=1",
  title: "Xanifly — Business OS",
  description:
    "Multi-branch business management platform with modular apps, prepaid usage billing, and AI agents.",
  favicon: "/favicon.svg",
  links: [
    {
      rel: "stylesheet",
      href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
    },
  ],
  scripts: [{ src: "/theme-init.js" }],
};
