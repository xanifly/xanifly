import { staffTrainingPermission } from "../permission";

export default async function middleware() {
  return staffTrainingPermission.guard("view");
}
