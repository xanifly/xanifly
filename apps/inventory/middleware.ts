import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "inventory",
    audience: "organization",
    permission: "inventory:view",
  });
}
