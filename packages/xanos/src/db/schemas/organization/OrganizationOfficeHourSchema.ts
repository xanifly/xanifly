import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";

class OrganizationOfficeHourSchema extends Model {
  table = "organization_office_hours";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    dayOfWeek: XQL.number()
      .int()
      .index()
      .comment("0=Sunday, 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday"),
    isClosed: XQL.boolean()
      .default(false)
      .comment("True when the organization is closed on this day"),
    openTime: XQL.string(10)
      .default("09:00")
      .comment("Opening time in 24h HH:mm format"),
    closeTime: XQL.string(10)
      .default("19:00")
      .comment("Closing time in 24h HH:mm format (used for auto check-out & business hours)"),
    graceMinutes: XQL.number()
      .int()
      .default(15)
      .comment("Allowed minutes after openTime before marking Late"),
    autoCheckout: XQL.boolean()
      .default(true)
      .comment("Automatically check out open attendance entries when closing time passes"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationOfficeHourSchema;
