import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";
import StockAuditSchema from "./StockAuditSchema";

class StockAuditItemSchema extends Model {
  table = "inventory_audit_items";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    audit: XQL.one(StockAuditSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("CASCADE").index(),
    variant: XQL.one(ProductVariantSchema).onDelete("CASCADE").index(),
    expectedQty: XQL.number().decimal(14, 3).min(0).default(0),
    countedQty: XQL.number().decimal(14, 3).min(0).nullable(),
    unitCost: XQL.number().decimal(14, 2).min(0).default(0),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default StockAuditItemSchema;
