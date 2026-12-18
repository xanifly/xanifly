import { perm } from "xanos";

export default async function middleware() {
  return perm.guard({
    app: "inventory",
    audience: "organization",
    permission: "inventory:view",
  });
}
