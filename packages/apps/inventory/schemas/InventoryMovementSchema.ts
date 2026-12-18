import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { ProductSchema, ProductVariantSchema } from "@xanos/products/db";

export type InventoryMovementType =
  | "opening"
  | "stock_in"
  | "adjustment"
  | "damage"
  | "lost"
  | "expired"
  | "transfer_out"
  | "transfer_in"
  | "sale"
  | "return";

export type InventoryReferenceType =
  | "manual"
  | "transfer"
  | "pos"
  | "order"
  | "purchase";

class InventoryMovementSchema extends Model {
  table = "inventory_movements";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("CASCADE").index(),
    variant: XQL.one(ProductVariantSchema).onDelete("CASCADE").index(),
    type: XQL.enum([
      "opening",
      "stock_in",
      "adjustment",
      "damage",
      "lost",
      "expired",
      "transfer_out",
      "transfer_in",
      "sale",
      "return",
    ] as const)
      .default("adjustment")
      .index(),
    quantityChange: XQL.number().decimal(14, 3),
    quantityBefore: XQL.number().decimal(14, 3).min(0).default(0),
    quantityAfter: XQL.number().decimal(14, 3).min(0).default(0),
    unitCost: XQL.number().decimal(14, 2).min(0).nullable(),
    reason: XQL.string(300).nullable(),
    referenceType: XQL.enum([
      "manual",
      "transfer",
      "pos",
      "order",
      "purchase",
    ] as const)
      .default("manual")
      .index(),
    referenceId: XQL.number().int().nullable().index(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
  };
}

export default InventoryMovementSchema;
