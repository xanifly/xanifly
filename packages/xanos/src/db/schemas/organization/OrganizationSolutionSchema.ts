import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";
import UserSchema from "../auth/UserSchema";

class OrganizationSolutionSchema extends Model {
  table = "organization_solutions";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    solution: XQL.string(64).min(1).index(),
    isPrimary: XQL.boolean().default(false),
    installedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    installedAt: XQL.date().now(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationSolutionSchema;
