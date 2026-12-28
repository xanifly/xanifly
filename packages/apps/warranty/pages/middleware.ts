import { warrantyPermission } from "../permission";

export default async function middleware() {
  return warrantyPermission.guard("view");
}
