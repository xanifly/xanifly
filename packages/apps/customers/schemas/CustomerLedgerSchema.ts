import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import CustomerSchema from "./CustomerSchema";

export type CustomerLedgerType =
  | "sale_due"
  | "payment_received"
  | "store_credit"
  | "credit_used"
  | "points_earned"
  | "points_redeemed"
  | "adjustment";

export type CustomerPaymentMethod =
  | "cash"
  | "card"
  | "bank"
  | "mobile_banking"
  | "adjustment";

export type CustomerReferenceType = "manual" | "pos" | "order" | "invoice";

class CustomerLedgerSchema extends Model {
  table = "customer_ledger";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    customer: XQL.one(CustomerSchema).onDelete("CASCADE").index(),
    type: XQL.enum([
      "sale_due",
      "payment_received",
      "store_credit",
      "credit_used",
      "points_earned",
      "points_redeemed",
      "adjustment",
    ] as const)
      .default("payment_received")
      .index(),
    amount: XQL.number().decimal(14, 2).min(0).default(0),
    dueBefore: XQL.number().decimal(14, 2).default(0),
    dueAfter: XQL.number().decimal(14, 2).default(0),
    pointsBefore: XQL.number().decimal(14, 2).default(0),
    pointsAfter: XQL.number().decimal(14, 2).default(0),
    paymentMethod: XQL.enum([
      "cash",
      "card",
      "bank",
      "mobile_banking",
      "adjustment",
    ] as const).default("cash"),
    referenceType: XQL.enum(["manual", "pos", "order", "invoice"] as const).default(
      "manual",
    ),
    referenceId: XQL.number().int().nullable(),
    referenceCode: XQL.string(80).nullable(),
    note: XQL.string(300).nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
  };
}

export default CustomerLedgerSchema;
