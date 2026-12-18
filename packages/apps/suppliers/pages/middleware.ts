import { perm } from "xanos";

export default async function middleware() {
  return perm.guard({
    app: "suppliers",
    audience: "organization",
    permission: "suppliers:view",
  });
}
