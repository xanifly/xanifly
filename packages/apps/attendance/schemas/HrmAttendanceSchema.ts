import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";
import { HrmEmployeeSchema } from "@xanos/employees/db";

export type AttendanceStatus = "present" | "absent" | "late" | "leave";

class HrmAttendanceSchema extends Model {
  table = "hrm_attendance";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    employee: XQL.one(HrmEmployeeSchema).onDelete("CASCADE").index(),
    date: XQL.string(10).index(), // YYYY-MM-DD
    status: XQL.enum(["present", "absent", "late", "leave"] as const)
      .default("present")
      .index(),
    note: XQL.string(250).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmAttendanceSchema;
