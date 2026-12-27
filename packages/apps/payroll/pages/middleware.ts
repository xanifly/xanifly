import { payrollPermission } from "../permission";

export default async function middleware() {
  return payrollPermission.guard("view");
}
