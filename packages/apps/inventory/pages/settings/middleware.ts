import { inventoryPermission } from "../../permission";

export default async function middleware() {
  return inventoryPermission.guard("manage_settings");
}
