import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type WarrantyType = "brand" | "replacement" | "service";
export type WarrantyUnit = "days" | "months" | "years";

class WarrantySchema extends Model {
  table = "warranties";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),

    // Polymorphic link (matching @xanos/ratings & @xanos/tasks)
    sourceApp: XQL.string(40)
      .index()
      .comment("Host app ID, e.g. 'products', 'orders'"),
    entityType: XQL.string(60)
      .index()
      .comment("Target record type, e.g. 'product', 'order_item'"),
    entityId: XQL.number()
      .int()
      .index()
      .comment("Target record ID in the host app"),
    entityGroup: XQL.string(60)
      .nullable()
      .index()
      .comment("Optional sub-group key within the target entity"),

    // Warranty rule / snapshot
    durationValue: XQL.number()
      .int()
      .min(1)
      .comment("Original numeric duration entered by user, e.g. 12"),
    durationUnit: XQL.enum(["days", "months", "years"] as const)
      .default("months")
      .comment("Original unit entered by user: days, months, or years"),
    warrantyType: XQL.enum(["brand", "replacement", "service"] as const)
      .default("brand")
      .comment("Warranty type: brand, replacement, or service"),

    // Populated for sold items (e.g. order_item)
    startsAt: XQL.string(10)
      .nullable()
      .comment("Warranty start date (YYYY-MM-DD), e.g. order or delivery date"),
    expiresAt: XQL.string(10)
      .nullable()
      .index()
      .comment("Warranty expiry date (YYYY-MM-DD)"),
    note: XQL.string(300)
      .nullable()
      .comment("Optional warranty terms or note"),

    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default WarrantySchema;
