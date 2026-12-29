import db from "xanos/db";
import AttendanceSchema from "./schemas/AttendanceSchema";
import AttendanceShiftSchema from "./schemas/AttendanceShiftSchema";

export const AttendanceModel = db.model(AttendanceSchema);
export const AttendanceShiftModel = db.model(AttendanceShiftSchema);

export { AttendanceSchema, AttendanceShiftSchema };
export type { AttendanceStatus } from "./schemas/AttendanceSchema";

export default db;
