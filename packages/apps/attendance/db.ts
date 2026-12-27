import db from "xanos/db";
import HrmAttendanceSchema from "./schemas/HrmAttendanceSchema";
import HrmShiftSchema from "./schemas/HrmShiftSchema";

export const HrmAttendanceModel = db.model(HrmAttendanceSchema);
export const HrmShiftModel = db.model(HrmShiftSchema);

export { HrmAttendanceSchema, HrmShiftSchema };
export type { AttendanceStatus } from "./schemas/HrmAttendanceSchema";

export default db;
