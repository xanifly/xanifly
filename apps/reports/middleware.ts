import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "reports",
    audience: "organization",
    permission: "reports:view",
  });
}
