import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import SupplierSchema from "./SupplierSchema";

export type SupplierLedgerType =
  | "purchase_bill"
  | "payment_made"
  | "credit_note"
  | "adjustment";

export type SupplierPaymentMethod =
  | "cash"
  | "bank"
  | "mobile_banking"
  | "cheque"
  | "adjustment";

class SupplierLedgerSchema extends Model {
  table = "supplier_ledger";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    supplier: XQL.one(SupplierSchema).onDelete("CASCADE").index(),
    type: XQL.enum([
      "purchase_bill",
      "payment_made",
      "credit_note",
      "adjustment",
    ] as const)
      .default("payment_made")
      .index(),
    amount: XQL.number().decimal(14, 2).min(0).default(0),
    payableBefore: XQL.number().decimal(14, 2).default(0),
    payableAfter: XQL.number().decimal(14, 2).default(0),
    paymentMethod: XQL.enum([
      "cash",
      "bank",
      "mobile_banking",
      "cheque",
      "adjustment",
    ] as const).default("bank"),
    referenceCode: XQL.string(80).nullable(),
    note: XQL.string(300).nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
  };
}

export default SupplierLedgerSchema;
