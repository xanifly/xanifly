import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";
import { HrmEmployeeSchema } from "@xanos/employees/db";

export type LeaveType = "casual" | "sick" | "annual" | "unpaid" | "emergency";
export type LeaveStatus = "pending" | "approved" | "rejected";

class HrmLeaveSchema extends Model {
  table = "hrm_leaves";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    employee: XQL.one(HrmEmployeeSchema).onDelete("CASCADE").index(),
    type: XQL.enum(["casual", "sick", "annual", "unpaid", "emergency"] as const)
      .default("casual")
      .index(),
    startDate: XQL.string(10), // YYYY-MM-DD
    endDate: XQL.string(10), // YYYY-MM-DD
    days: XQL.number().int().default(1),
    reason: XQL.string(400).nullable(),
    status: XQL.enum(["pending", "approved", "rejected"] as const)
      .default("pending")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmLeaveSchema;
