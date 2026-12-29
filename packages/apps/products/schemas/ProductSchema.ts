import { Model, XQL } from "xansql";
import { OrganizationSchema, UserSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";
import { SupplierSchema } from "@xanos/suppliers/db";
import ProductBrandSchema from "./ProductBrandSchema";
import ProductCategorySchema from "./ProductCategorySchema";
import ProductUnitSchema from "./ProductUnitSchema";

export type ProductOptionGroup = {
  name: string;
  values: string[];
};

export type ProductWarrantyType = "none" | "brand" | "replacement" | "service";

class ProductSchema extends Model {
  table = "products";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    category: XQL.one(ProductCategorySchema).onDelete("SET NULL").nullable().index(),
    brand: XQL.one(ProductBrandSchema).onDelete("SET NULL").nullable().index(),
    supplier: XQL.one(SupplierSchema)
      .onDelete("SET NULL")
      .nullable()
      .index()
      .comment("Default supplier for this product"),
    unit: XQL.one(ProductUnitSchema).onDelete("SET NULL").nullable().index(),
    name: XQL.string(200).min(1).index(),
    slug: XQL.string(220).min(1).index(),
    shortDescription: XQL.string(500).nullable(),
    description: XQL.string(5000).nullable(),
    productType: XQL.enum(["physical", "digital", "service"] as const)
      .default("physical")
      .index(),
    hasVariants: XQL.boolean().default(false),
    trackInventory: XQL.boolean().default(true),
    taxRate: XQL.number().decimal(5, 2).min(0).default(0),
    warrantyDays: XQL.number()
      .int()
      .min(0)
      .default(0)
      .comment("Default warranty duration in days (0 = no warranty)"),
    warrantyType: XQL.enum([
      "none",
      "brand",
      "replacement",
      "service",
    ] as const)
      .default("none")
      .comment("Default warranty type: none, brand, replacement, or service"),
    tags: XQL.array(XQL.string()).default(() => []),
    options: XQL.json<ProductOptionGroup[]>().default(() => []),
    thumbnail: XQL.file(4 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl),
    imageDescription: XQL.string(500).nullable(),
    status: XQL.status(["active", "draft", "archived"] as const)
      .default("active")
      .index(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ProductSchema;
