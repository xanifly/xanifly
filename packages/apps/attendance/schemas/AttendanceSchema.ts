import { Model, XQL } from "xansql";
import {
  BranchSchema,
  OrganizationSchema,
  OrganizationTeamSchema,
  UserSchema,
} from "xanos/db";
import AttendanceShiftSchema from "./AttendanceShiftSchema";

export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "leave";

class AttendanceSchema extends Model {
  table = "attendance";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    branch: XQL.one(BranchSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Branch where attendance was logged"),
    employee: XQL.one(OrganizationTeamSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Canonical staff ID from organization_teams"),
    shift: XQL.one(AttendanceShiftSchema)
      .nullable()
      .onDelete("SET NULL")
      .index()
      .comment("Assigned work shift for this day"),
    date: XQL.string(10)
      .index()
      .comment("Attendance date in YYYY-MM-DD format"),
    checkInTime: XQL.string(10)
      .nullable()
      .comment("Actual check-in time in 24h HH:mm format"),
    checkOutTime: XQL.string(10)
      .nullable()
      .comment("Actual check-out time in 24h HH:mm format"),
    workMinutes: XQL.number()
      .int()
      .default(0)
      .comment("Total worked duration in minutes computed from check-in/out"),
    lateMinutes: XQL.number()
      .int()
      .default(0)
      .comment("Minutes arrived after shift startTime + graceMinutes"),
    status: XQL.enum([
      "present",
      "late",
      "absent",
      "leave",
    ] as const)
      .default("present")
      .index()
      .comment("Daily attendance status"),
    note: XQL.string(250)
      .nullable()
      .comment("Optional remark or exception note"),
    markedBy: XQL.one(UserSchema)
      .nullable()
      .onDelete("SET NULL")
      .comment("Logged-in user who recorded or updated this entry"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default AttendanceSchema;
