import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { CustomerSchema } from "@xanos/customers/db";

export type InvoiceDocType = "invoice" | "quotation";
export type InvoiceStatus =
  | "draft"
  | "sent"
  | "partial"
  | "paid"
  | "overdue"
  | "cancelled";

class InvoiceSchema extends Model {
  table = "invoices";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    customer: XQL.one(CustomerSchema).nullable().onDelete("SET NULL").index(),
    invoiceNumber: XQL.string(60).index(),
    docType: XQL.enum(["invoice", "quotation"] as const)
      .default("invoice")
      .index(),
    customerName: XQL.string(180).default("Client"),
    customerEmail: XQL.string(180).nullable(),
    customerPhone: XQL.string(40).nullable(),
    itemsJson: XQL.json<
      { description: string; quantity: number; unitPrice: number; total: number }[]
    >().default(() => []),
    subtotal: XQL.number().decimal(14, 2).default(0),
    discountAmount: XQL.number().decimal(14, 2).default(0),
    taxAmount: XQL.number().decimal(14, 2).default(0),
    totalAmount: XQL.number().decimal(14, 2).default(0),
    paidAmount: XQL.number().decimal(14, 2).default(0),
    dueAmount: XQL.number().decimal(14, 2).default(0),
    status: XQL.enum([
      "draft",
      "sent",
      "partial",
      "paid",
      "overdue",
      "cancelled",
    ] as const)
      .default("draft")
      .index(),
    issueDate: XQL.date(),
    dueDate: XQL.date().nullable(),
    note: XQL.string(500).nullable(),
    createdBy: XQL.one(UserSchema).nullable().onDelete("SET NULL"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default InvoiceSchema;
