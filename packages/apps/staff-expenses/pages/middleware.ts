import { staffExpensesPermission } from "../permission";

export default async function middleware() {
  return staffExpensesPermission.guard("view");
}
