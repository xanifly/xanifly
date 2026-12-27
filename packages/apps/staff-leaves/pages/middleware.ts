import { staffLeavesPermission } from "../permission";

export default async function middleware() {
  return staffLeavesPermission.guard("view");
}
