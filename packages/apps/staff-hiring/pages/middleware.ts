import { staffHiringPermission } from "../permission";

export default async function middleware() {
  return staffHiringPermission.guard("view");
}
