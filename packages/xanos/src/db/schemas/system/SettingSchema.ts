import { Model, XQL } from "xansql";
import OrganizationSchema from "../organization/OrganizationSchema";

class SettingSchema extends Model {
  table = "settings";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .nullable()
      .index(),
    namespace: XQL.string(80).min(1).index(),
    key: XQL.string(120).min(1).index(),
    value: XQL.json<Record<string, unknown>>().nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SettingSchema;
