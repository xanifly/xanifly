import { perm } from "xanos";

export default async function middleware() {
  return perm.guard({
    app: "customers",
    audience: "organization",
    permission: "customers:view",
  });
}
