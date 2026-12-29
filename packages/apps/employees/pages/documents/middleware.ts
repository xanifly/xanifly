import { employeesPermission } from "../../permission";

export default async function middleware() {
  return employeesPermission.guard("documents");
}
