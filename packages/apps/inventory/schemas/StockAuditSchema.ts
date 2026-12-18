import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type StockAuditStatus = "in_progress" | "completed" | "cancelled";

class StockAuditSchema extends Model {
  table = "inventory_audits";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    auditNumber: XQL.string(60).min(1).index(),
    scopeLabel: XQL.string(120).default("All Items"),
    status: XQL.enum(["in_progress", "completed", "cancelled"] as const)
      .default("in_progress")
      .index(),
    note: XQL.string(500).nullable(),
    completedAt: XQL.date().nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default StockAuditSchema;
