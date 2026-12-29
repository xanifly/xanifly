import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";
import OrderSchema from "./OrderSchema";

class OrderItemSchema extends Model {
  table = "order_items";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    order: XQL.one(OrderSchema).onDelete("CASCADE").index(),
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
    warrantyDays: XQL.number()
      .int()
      .min(0)
      .default(0)
      .comment("Snapshotted warranty duration in days from product at order time"),
    warrantyType: XQL.enum([
      "none",
      "brand",
      "replacement",
      "service",
    ] as const)
      .default("none")
      .comment("Snapshotted warranty type at order time"),
    warrantyExpiresAt: XQL.string(10)
      .nullable()
      .comment("Calculated warranty expiry date (YYYY-MM-DD)"),
    lineTotal: XQL.number().decimal(14, 2).min(0).default(0),
    createdAt: XQL.createdAt(),
  };
}

export default OrderItemSchema;
