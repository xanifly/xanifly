import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import EmployeeDepartmentSchema from "./EmployeeDepartmentSchema";

class EmployeeDesignationSchema extends Model {
  table = "employee_designations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    department: XQL.one(EmployeeDepartmentSchema)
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

export default EmployeeDesignationSchema;
