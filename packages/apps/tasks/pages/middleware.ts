import { tasksPermission } from "../permission";

export default async function middleware() {
  return tasksPermission.guard("view");
}
