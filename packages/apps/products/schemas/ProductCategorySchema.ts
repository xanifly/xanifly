import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import { toPublicUploadUrl } from "xanos/db/utils";

class ProductCategorySchema extends Model {
  table = "product_categories";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    parent: XQL.one(ProductCategorySchema).onDelete("SET NULL").nullable().index(),
    name: XQL.string(120).min(1).index(),
    slug: XQL.string(140).min(1).index(),
    description: XQL.string(500).nullable(),
    image: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp", "image/svg+xml"])
      .nullable()
      .transform(toPublicUploadUrl),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ProductCategorySchema;
