import { ratingsPermission } from "../permission";

export default async function middleware() {
  return ratingsPermission.guard("view");
}
