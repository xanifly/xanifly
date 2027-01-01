import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import SupplierSchema from "./SupplierSchema";

class SupplierLinkSchema extends Model {
  table = "supplier_links";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    supplier: XQL.one(SupplierSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Linked supplier ID from suppliers table"),
    sourceApp: XQL.string(40)
      .index()
      .comment("Host app ID, e.g. 'products'"),
    entityType: XQL.string(60)
      .index()
      .comment("Target record type, e.g. 'product'"),
    entityId: XQL.number()
      .int()
      .index()
      .comment("Target record ID in the host app"),
    entityGroup: XQL.string(60)
      .nullable()
      .index()
      .comment("Optional sub-group key within the target entity"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SupplierLinkSchema;
