import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class ProductUnitSchema extends Model {
  table = "product_units";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(80).min(1).index(),
    shortName: XQL.string(24).min(1),
    allowDecimal: XQL.boolean().default(false),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ProductUnitSchema;
