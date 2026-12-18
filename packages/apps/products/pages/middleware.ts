import { perm } from "xanos";

export default async function middleware() {
  return perm.guard({
    app: "products",
    audience: "organization",
    permission: "products:view",
  });
}
