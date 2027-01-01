import { reviewsPermission } from "../permission";

export default async function middleware() {
  return reviewsPermission.guard("view");
}
