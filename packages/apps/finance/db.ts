import db from "xanos/db";
import FinanceAccountSchema from "./schemas/FinanceAccountSchema";
import FinanceCategorySchema from "./schemas/FinanceCategorySchema";
import FinanceTransactionSchema from "./schemas/FinanceTransactionSchema";

export const FinanceAccountModel = db.model(FinanceAccountSchema);
export const FinanceCategoryModel = db.model(FinanceCategorySchema);
export const FinanceTransactionModel = db.model(FinanceTransactionSchema);

export {
  FinanceAccountSchema,
  FinanceCategorySchema,
  FinanceTransactionSchema,
};

export type { FinanceAccountType } from "./schemas/FinanceAccountSchema";
export type { FinanceCategoryType } from "./schemas/FinanceCategorySchema";
export type { FinanceTransactionType } from "./schemas/FinanceTransactionSchema";

export default db;
