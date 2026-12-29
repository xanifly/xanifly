import { attendancePermission } from "../../permission";

export default async function middleware() {
  if (attendancePermission.has("manage") || attendancePermission.has("reports")) {
    return true;
  }
  return attendancePermission.guard("manage");
}
