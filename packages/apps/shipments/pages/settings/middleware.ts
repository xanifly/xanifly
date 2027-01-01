import { shipmentsPermission } from "../../permission";

export default async function middleware() {
  return shipmentsPermission.guard("manage");
}
