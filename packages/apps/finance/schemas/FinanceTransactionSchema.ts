import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import FinanceAccountSchema from "./FinanceAccountSchema";
import FinanceCategorySchema from "./FinanceCategorySchema";

export type FinanceTransactionType = "income" | "expense" | "transfer";

class FinanceTransactionSchema extends Model {
  table = "finance_transactions";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    account: XQL.one(FinanceAccountSchema).onDelete("CASCADE").index(),
    toAccount: XQL.one(FinanceAccountSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    category: XQL.one(FinanceCategorySchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    type: XQL.enum(["income", "expense", "transfer"] as const)
      .default("expense")
      .index(),
    sourceApp: XQL.string(60).nullable().index(),
    sourceId: XQL.number().int().nullable().index(),
    sourceRef: XQL.string(100).nullable(),
    paymentMethod: XQL.string(40).nullable(),
    amount: XQL.number().decimal(14, 2).min(0.01),
    reference: XQL.string(100).nullable(),
    note: XQL.string(500).nullable(),
    occurredAt: XQL.date().index(),
    createdBy: XQL.one(UserSchema).nullable().onDelete("SET NULL"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default FinanceTransactionSchema;
