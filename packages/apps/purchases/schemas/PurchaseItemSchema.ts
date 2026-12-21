import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";
import PurchaseSchema from "./PurchaseSchema";

class PurchaseItemSchema extends Model {
  table = "purchase_items";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    purchase: XQL.one(PurchaseSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).nullable().onDelete("SET NULL").index(),
    variant: XQL.one(ProductVariantSchema).nullable().onDelete("SET NULL").index(),
    productName: XQL.string(200),
    variantTitle: XQL.string(180).default("Default"),
    sku: XQL.string(100).nullable(),
    quantity: XQL.number().decimal(14, 3).default(1),
    unitCost: XQL.number().decimal(14, 2).default(0),
    lineTotal: XQL.number().decimal(14, 2).default(0),
    createdAt: XQL.createdAt(),
  };
}

export default PurchaseItemSchema;
