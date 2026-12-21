import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type FinanceCategoryType = "income" | "expense";

class FinanceCategorySchema extends Model {
  table = "finance_categories";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(100),
    type: XQL.enum(["income", "expense"] as const)
      .default("expense")
      .index(),
    color: XQL.string(30).nullable(),
    icon: XQL.string(40).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default FinanceCategorySchema;
