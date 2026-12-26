import { Model, XQL } from "xansql";
import { OrganizationSchema, toPublicUploadUrl } from "xanos/db";

export type FinanceAccountType = "cash" | "bank" | "mfs";

class FinanceAccountSchema extends Model {
  table = "finance_accounts";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(120),
    logo: XQL.photo().nullable().transform(toPublicUploadUrl),
    type: XQL.enum(["cash", "bank", "mfs"] as const)
      .default("cash")
      .index(),
    accountNumber: XQL.string(80).nullable(),
    openingBalance: XQL.number().decimal(14, 2).default(0),
    currentBalance: XQL.number().decimal(14, 2).default(0),
    isDefault: XQL.boolean().default(false),
    note: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default FinanceAccountSchema;
