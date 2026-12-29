import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class AttendanceShiftSchema extends Model {
  table = "attendance_shifts";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    name: XQL.string(100).comment("Shift display name (e.g. Morning Shift)"),
    startTime: XQL.string(10)
      .default("09:00")
      .comment("Scheduled start time in 24h HH:mm format"),
    endTime: XQL.string(10)
      .default("18:00")
      .comment("Scheduled end time in 24h HH:mm format"),
    graceMinutes: XQL.number()
      .int()
      .default(15)
      .comment("Allowed minutes after startTime before marking Late"),
    workDays: XQL.string(80)
      .default("Sat,Sun,Mon,Tue,Wed,Thu")
      .comment("Comma-separated working days"),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default AttendanceShiftSchema;
