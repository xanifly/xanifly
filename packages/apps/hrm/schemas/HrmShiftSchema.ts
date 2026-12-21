import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class HrmShiftSchema extends Model {
  table = "hrm_shifts";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(100),
    startTime: XQL.string(10).default("09:00"), // HH:mm
    endTime: XQL.string(10).default("18:00"), // HH:mm
    graceMinutes: XQL.number().int().default(15),
    workDays: XQL.string(80).default("Sat,Sun,Mon,Tue,Wed,Thu"),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default HrmShiftSchema;
