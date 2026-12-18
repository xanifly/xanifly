import { perm } from "xanos";

export default async function middleware() {
  return perm.guard({
    app: "expenses",
    audience: "organization",
    permission: "expenses:view",
  });
}
