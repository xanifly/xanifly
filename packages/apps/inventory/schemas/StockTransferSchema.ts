import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type StockTransferStatus =
  | "draft"
  | "in_transit"
  | "received"
  | "cancelled";

class StockTransferSchema extends Model {
  table = "inventory_transfers";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    fromBranch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    toBranch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    transferNumber: XQL.string(60).min(1).index(),
    status: XQL.enum([
      "draft",
      "in_transit",
      "received",
      "cancelled",
    ] as const)
      .default("draft")
      .index(),
    note: XQL.string(500).nullable(),
    dispatchedAt: XQL.date().nullable(),
    receivedAt: XQL.date().nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default StockTransferSchema;
