import { productsPermission } from "../../permission";

export default async function middleware() {
  return productsPermission.guard("edit");
}
