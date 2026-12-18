import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { CustomerSchema } from "@xanos/customers/db";
import PosShiftSchema from "./PosShiftSchema";

export type PosSaleStatus = "completed" | "refunded";
export type PosDiscountType = "flat" | "percent";
export type PosPaymentMethod =
  | "cash"
  | "card"
  | "mobile_banking"
  | "split"
  | "due";

export type PosPaymentEntry = {
  method: "cash" | "card" | "mobile_banking";
  amount: number;
  reference?: string;
};

class PosSaleSchema extends Model {
  table = "pos_sales";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    shift: XQL.one(PosShiftSchema).onDelete("SET NULL").nullable().index(),
    customer: XQL.one(CustomerSchema).onDelete("SET NULL").nullable().index(),
    receiptNumber: XQL.string(60).min(1).index(),
    customerName: XQL.string(180).default("Walk-in Customer"),
    customerPhone: XQL.string(40).nullable(),
    subtotal: XQL.number().decimal(14, 2).min(0).default(0),
    discountType: XQL.enum(["flat", "percent"] as const).default("flat"),
    discountValue: XQL.number().decimal(14, 2).min(0).default(0),
    discountAmount: XQL.number().decimal(14, 2).min(0).default(0),
    taxAmount: XQL.number().decimal(14, 2).min(0).default(0),
    grandTotal: XQL.number().decimal(14, 2).min(0).default(0),
    paidAmount: XQL.number().decimal(14, 2).min(0).default(0),
    dueAmount: XQL.number().decimal(14, 2).min(0).default(0),
    changeAmount: XQL.number().decimal(14, 2).min(0).default(0),
    paymentMethod: XQL.enum([
      "cash",
      "card",
      "mobile_banking",
      "split",
      "due",
    ] as const)
      .default("cash")
      .index(),
    payments: XQL.json<PosPaymentEntry[]>().default(() => []),
    itemsCount: XQL.number().int().min(0).default(0),
    status: XQL.enum(["completed", "refunded"] as const)
      .default("completed")
      .index(),
    note: XQL.string(400).nullable(),
    cashier: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default PosSaleSchema;
