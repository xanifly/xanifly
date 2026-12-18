import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";
import UserSchema from "../auth/UserSchema";

class OrganizationAppSchema extends Model {
  table = "organization_apps";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    app: XQL.string(60).min(1).index(),
    installedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    installedAt: XQL.date().now(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationAppSchema;
