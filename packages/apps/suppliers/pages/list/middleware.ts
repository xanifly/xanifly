import { suppliersPermission } from "../../permission";

export default async function middleware() {
  return suppliersPermission.guard("view");
}
