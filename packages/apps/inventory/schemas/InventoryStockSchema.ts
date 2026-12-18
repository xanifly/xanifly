import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";

class InventoryStockSchema extends Model {
  table = "inventory_stocks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("CASCADE").index(),
    variant: XQL.one(ProductVariantSchema).onDelete("CASCADE").index(),
    quantity: XQL.number().decimal(14, 3).min(0).default(0),
    reserved: XQL.number().decimal(14, 3).min(0).default(0),
    reorderPoint: XQL.number().decimal(14, 3).min(0).default(5),
    binLocation: XQL.string(80).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default InventoryStockSchema;
