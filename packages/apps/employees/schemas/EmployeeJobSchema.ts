import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import EmployeeDepartmentSchema from "./EmployeeDepartmentSchema";
import EmployeeDesignationSchema from "./EmployeeDesignationSchema";

export type JobStatus = "open" | "paused" | "closed";

class EmployeeJobSchema extends Model {
  table = "employee_jobs";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    department: XQL.one(EmployeeDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    designation: XQL.one(EmployeeDesignationSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    title: XQL.string(160),
    location: XQL.string(120).nullable(),
    employmentType: XQL.enum([
      "full_time",
      "part_time",
      "contract",
      "intern",
    ] as const).default("full_time"),
    openings: XQL.number().int().default(1),
    description: XQL.string(800).nullable(),
    status: XQL.enum(["open", "paused", "closed"] as const)
      .default("open")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeJobSchema;
