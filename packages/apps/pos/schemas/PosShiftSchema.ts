import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type PosShiftStatus = "open" | "closed";

class PosShiftSchema extends Model {
  table = "pos_shifts";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    shiftNumber: XQL.string(60).min(1).index(),
    status: XQL.enum(["open", "closed"] as const).default("open").index(),
    openingCash: XQL.number().decimal(14, 2).min(0).default(0),
    expectedCash: XQL.number().decimal(14, 2).default(0),
    countedCash: XQL.number().decimal(14, 2).nullable(),
    cashVariance: XQL.number().decimal(14, 2).nullable(),
    totalSales: XQL.number().decimal(14, 2).min(0).default(0),
    cashSales: XQL.number().decimal(14, 2).min(0).default(0),
    cardSales: XQL.number().decimal(14, 2).min(0).default(0),
    mobileSales: XQL.number().decimal(14, 2).min(0).default(0),
    dueSales: XQL.number().decimal(14, 2).min(0).default(0),
    salesCount: XQL.number().int().min(0).default(0),
    note: XQL.string(400).nullable(),
    openedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    closedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    openedAt: XQL.createdAt(),
    closedAt: XQL.date().nullable(),
  };
}

export default PosShiftSchema;
