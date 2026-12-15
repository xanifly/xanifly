import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "pos",
    audience: "organization",
    permission: "pos:view",
  });
}
