import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "invoices",
    audience: "organization",
    permission: "invoices:view",
  });
}
