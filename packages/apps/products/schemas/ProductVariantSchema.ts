import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";
import ProductSchema from "./ProductSchema";

export type ProductVariantOptionValue = {
  name: string;
  value: string;
};

class ProductVariantSchema extends Model {
  table = "product_variants";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    product: XQL.one(ProductSchema).onDelete("CASCADE").index(),
    title: XQL.string(200).default("Default"),
    optionValues: XQL.json<ProductVariantOptionValue[]>().default(() => []),
    sku: XQL.string(100).nullable().index(),
    barcode: XQL.string(100).nullable().index(),
    costPrice: XQL.number().decimal(14, 2).min(0).default(0),
    sellingPrice: XQL.number().decimal(14, 2).min(0).default(0),
    regularPrice: XQL.number().decimal(14, 2).min(0).nullable(),
    weight: XQL.number().decimal(10, 3).min(0).nullable(),
    image: XQL.file(4 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl),
    isDefault: XQL.boolean().default(false),
    sortOrder: XQL.number().int().min(0).default(0),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ProductVariantSchema;
