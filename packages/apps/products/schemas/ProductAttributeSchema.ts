import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class ProductAttributeSchema extends Model {
  table = "product_attributes";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(120).min(1).index(),
    slug: XQL.string(140).min(1).index(),
    values: XQL.json<string[]>().default(() => []),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ProductAttributeSchema;
