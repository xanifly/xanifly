import { expensesPermission } from "../permission";

export default async function middleware() {
  return expensesPermission.guard("view");
}
