import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "expenses",
    audience: "organization",
    permission: "expenses:view",
  });
}
