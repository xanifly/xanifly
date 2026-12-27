import db from "xanos/db";
import HrmPerformanceSchema from "./schemas/HrmPerformanceSchema";

export const HrmPerformanceModel = db.model(HrmPerformanceSchema);
export { HrmPerformanceSchema };
export default db;
