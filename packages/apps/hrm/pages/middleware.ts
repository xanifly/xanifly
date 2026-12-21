import { hrmPermission } from "../permission";

export default async function middleware() {
  return hrmPermission.guard("view");
}
