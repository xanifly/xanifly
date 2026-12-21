import { promotionsPermission } from "../permission";

export default async function middleware() {
  return promotionsPermission.guard("view");
}
