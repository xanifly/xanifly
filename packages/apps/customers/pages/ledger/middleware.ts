import { customersPermission } from "../../permission";

export default async function middleware() {
  return customersPermission.guard("view");
}
