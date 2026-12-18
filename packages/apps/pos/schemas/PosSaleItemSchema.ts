import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";
import PosSaleSchema from "./PosSaleSchema";

class PosSaleItemSchema extends Model {
  table = "pos_sale_items";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    sale: XQL.one(PosSaleSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("SET NULL").nullable().index(),
    variant: XQL.one(ProductVariantSchema).onDelete("SET NULL").nullable().index(),
    productName: XQL.string(200).min(1),
    variantTitle: XQL.string(180).default("Default"),
    sku: XQL.string(100).nullable(),
    unitShortName: XQL.string(30).default("pcs"),
    quantity: XQL.number().decimal(14, 3).min(0).default(1),
    unitPrice: XQL.number().decimal(14, 2).min(0).default(0),
    unitCost: XQL.number().decimal(14, 2).min(0).default(0),
    taxRate: XQL.number().decimal(5, 2).min(0).default(0),
    lineTotal: XQL.number().decimal(14, 2).min(0).default(0),
    createdAt: XQL.createdAt(),
  };
}

export default PosSaleItemSchema;
