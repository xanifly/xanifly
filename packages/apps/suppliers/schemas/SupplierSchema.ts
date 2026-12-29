import { Model, XQL } from "xansql";
import { OrganizationSchema, UserSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";

export type SupplierPaymentTerms =
  | "due_on_receipt"
  | "net_7"
  | "net_15"
  | "net_30"
  | "net_60"
  | "prepaid";

export type SupplierStatus = "active" | "inactive";

class SupplierSchema extends Model {
  table = "suppliers";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    code: XQL.string(40).nullable().index(),
    name: XQL.string(180).min(1).index(),
    logo: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl)
      .comment("Supplier logo image"),
    contactPerson: XQL.string(140).nullable(),
    phone: XQL.string(40).nullable().index(),
    email: XQL.string(180).nullable().index(),
    website: XQL.string(220).nullable(),
    taxId: XQL.string(80).nullable(),
    address: XQL.string(400).nullable(),
    city: XQL.string(100).nullable(),
    paymentTerms: XQL.enum([
      "due_on_receipt",
      "net_7",
      "net_15",
      "net_30",
      "net_60",
      "prepaid",
    ] as const).default("due_on_receipt"),
    leadTimeDays: XQL.number().int().min(0).default(3),
    payableBalance: XQL.number().decimal(14, 2).default(0),
    totalPurchased: XQL.number().decimal(14, 2).min(0).default(0),
    totalPaid: XQL.number().decimal(14, 2).min(0).default(0),
    lastPurchaseAt: XQL.date().nullable(),
    bankDetails: XQL.string(500).nullable(),
    note: XQL.string(1000).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SupplierSchema;
