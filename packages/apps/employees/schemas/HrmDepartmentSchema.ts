import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class HrmDepartmentSchema extends Model {
  table = "hrm_departments";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(120),
    description: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmDepartmentSchema;
