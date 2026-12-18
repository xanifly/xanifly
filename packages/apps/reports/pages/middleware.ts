import { reportsPermission } from "../permission";

export default async function middleware() {
  return reportsPermission.guard("view");
}
