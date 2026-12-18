import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";
import StockTransferSchema from "./StockTransferSchema";

class StockTransferItemSchema extends Model {
  table = "inventory_transfer_items";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    transfer: XQL.one(StockTransferSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("CASCADE").index(),
    variant: XQL.one(ProductVariantSchema).onDelete("CASCADE").index(),
    quantity: XQL.number().decimal(14, 3).min(0).default(1),
    receivedQuantity: XQL.number().decimal(14, 3).min(0).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default StockTransferItemSchema;
