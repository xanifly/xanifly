import db from "xanos/db";
import HrmPayrollSchema from "./schemas/HrmPayrollSchema";
import HrmSalaryStructureSchema from "./schemas/HrmSalaryStructureSchema";

export const HrmPayrollModel = db.model(HrmPayrollSchema);
export const HrmSalaryStructureModel = db.model(HrmSalaryStructureSchema);

export { HrmPayrollSchema, HrmSalaryStructureSchema };
export type { PayrollStatus } from "./schemas/HrmPayrollSchema";

export default db;
