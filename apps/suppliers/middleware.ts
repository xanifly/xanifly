import { perm } from "@/lib/permissions";

export default async function middleware() {
  return perm.guard({
    app: "suppliers",
    audience: "organization",
    permission: "suppliers:view",
  });
}
