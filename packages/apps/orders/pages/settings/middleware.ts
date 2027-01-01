import { ordersPermission } from "../../permission";

export default async function middleware() {
  return ordersPermission.guard("manage_settings");
}
