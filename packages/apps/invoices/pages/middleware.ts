import { invoicesPermission } from "../permission";

export default async function middleware() {
  return invoicesPermission.guard("view");
}
