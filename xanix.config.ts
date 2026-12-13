import react from "xanix/react";
import type { XanixConfig } from "xanix";

const config: XanixConfig = {
  adapters: [react()],
  apps: [
    // Public apps
    { name: "public", dir: "root/public" },
    // Admin apps
    { name: "admin", dir: "root/admin" },
    { name: "admin", dir: "apps" },
    // User apps
    { name: "user", dir: "root/user" },
    { name: "user", dir: "apps", basePath: "/[org]/[branch]" },
  ],
  cache: {
    storage: { name: "memory" },
  },
};

export default config;
