import db from "xanos/db";
import HrmExpenseClaimSchema from "./schemas/HrmExpenseClaimSchema";

export const HrmExpenseClaimModel = db.model(HrmExpenseClaimSchema);

export { HrmExpenseClaimSchema };
export type { ExpenseClaimStatus } from "./schemas/HrmExpenseClaimSchema";

export default db;
