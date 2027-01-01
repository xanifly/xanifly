import { inventoryPermission } from "../../permission";

export default async function middleware() {
  return inventoryPermission.guard("print_labels");
}
