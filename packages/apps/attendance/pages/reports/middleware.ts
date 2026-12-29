import { attendancePermission } from "../../permission";

export default async function middleware() {
  return attendancePermission.guard("reports");
}
