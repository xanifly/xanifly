import { ordersPermission } from "../../permission";

export default async function middleware() {
  return ordersPermission.guard("view_reports");
}
