import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type EmployeeStatus = "active" | "on_leave" | "terminated";

class HrmEmployeeSchema extends Model {
  table = "hrm_employees";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    user: XQL.one(UserSchema).nullable().onDelete("SET NULL").index(),
    name: XQL.string(160),
    phone: XQL.string(40).nullable(),
    email: XQL.string(180).nullable(),
    roleTitle: XQL.string(100).default("Staff"),
    department: XQL.string(100).nullable(),
    managerId: XQL.number().int().nullable(),
    baseSalary: XQL.number().decimal(14, 2).default(0),
    joinedAt: XQL.date().nullable(),
    status: XQL.enum(["active", "on_leave", "terminated"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmEmployeeSchema;
