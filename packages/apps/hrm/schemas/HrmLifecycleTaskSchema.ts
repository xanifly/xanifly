import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import HrmEmployeeSchema from "./HrmEmployeeSchema";

export type LifecycleType = "onboarding" | "offboarding";
export type LifecycleTaskStatus = "pending" | "in_progress" | "completed";

class HrmLifecycleTaskSchema extends Model {
  table = "hrm_lifecycle_tasks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    employee: XQL.one(HrmEmployeeSchema).onDelete("CASCADE").index(),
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

export default HrmLifecycleTaskSchema;
