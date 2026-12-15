import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "orders",
    audience: "organization",
    permission: "orders:view",
  });
}
