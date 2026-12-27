import db from "xanos/db";
import HrmLeaveSchema from "./schemas/HrmLeaveSchema";

export const HrmLeaveModel = db.model(HrmLeaveSchema);

export { HrmLeaveSchema };
export type { LeaveType, LeaveStatus } from "./schemas/HrmLeaveSchema";

export default db;
