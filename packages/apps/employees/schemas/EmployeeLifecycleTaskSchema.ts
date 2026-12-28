import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import EmployeeSchema from "./EmployeeSchema";

export type LifecycleType = "onboarding" | "offboarding";
export type LifecycleTaskStatus = "pending" | "in_progress" | "completed";

class EmployeeLifecycleTaskSchema extends Model {
  table = "employee_lifecycle_tasks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    employee: XQL.one(EmployeeSchema).onDelete("CASCADE").index(),
    type: XQL.enum(["onboarding", "offboarding"] as const)
      .default("onboarding")
      .index(),
    title: XQL.string(200),
    dueDate: XQL.string(10).nullable(),
    status: XQL.enum(["pending", "in_progress", "completed"] as const)
      .default("pending")
      .index(),
    note: XQL.string(300).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default EmployeeLifecycleTaskSchema;
