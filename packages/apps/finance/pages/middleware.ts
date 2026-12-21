import { financePermission } from "../permission";

export default async function middleware() {
  return financePermission.guard("view");
}
