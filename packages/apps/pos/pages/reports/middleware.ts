import { posPermission } from "../../permission";

export default async function middleware() {
  return posPermission.guard("view");
}
