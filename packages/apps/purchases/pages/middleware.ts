import { purchasesPermission } from "../permission";

export default async function middleware() {
  return purchasesPermission.guard("view");
}
