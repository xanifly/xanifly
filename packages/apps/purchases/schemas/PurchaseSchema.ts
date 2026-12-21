import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { SupplierSchema } from "@xanos/suppliers/db";

export type PurchaseStatus =
  | "draft"
  | "ordered"
  | "received"
  | "cancelled";

export type PurchasePaymentStatus = "unpaid" | "partial" | "paid";

class PurchaseSchema extends Model {
  table = "purchases";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    supplier: XQL.one(SupplierSchema).nullable().onDelete("SET NULL").index(),
    poNumber: XQL.string(60).index(),
    supplierName: XQL.string(180).default("Unknown Supplier"),
    subtotal: XQL.number().decimal(14, 2).default(0),
    discountAmount: XQL.number().decimal(14, 2).default(0),
    shippingCost: XQL.number().decimal(14, 2).default(0),
    totalAmount: XQL.number().decimal(14, 2).default(0),
    paidAmount: XQL.number().decimal(14, 2).default(0),
    dueAmount: XQL.number().decimal(14, 2).default(0),
    paymentStatus: XQL.enum(["unpaid", "partial", "paid"] as const)
      .default("unpaid")
      .index(),
    status: XQL.enum(["draft", "ordered", "received", "cancelled"] as const)
      .default("ordered")
      .index(),
    expectedDate: XQL.date().nullable(),
    receivedAt: XQL.date().nullable(),
    note: XQL.string(500).nullable(),
    createdBy: XQL.one(UserSchema).nullable().onDelete("SET NULL"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default PurchaseSchema;
