import { staffPerformancePermission } from "../permission";

export default async function middleware() {
  return staffPerformancePermission.guard("view");
}
