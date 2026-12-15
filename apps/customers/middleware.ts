import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "customers",
    audience: "organization",
    permission: "customers:view",
  });
}
