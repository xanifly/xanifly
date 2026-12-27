import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import HrmDepartmentSchema from "./HrmDepartmentSchema";

class HrmDesignationSchema extends Model {
  table = "hrm_designations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    department: XQL.one(HrmDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    title: XQL.string(120),
    description: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmDesignationSchema;
