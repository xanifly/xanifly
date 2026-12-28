import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";

class OrganizationTeamDepartmentSchema extends Model {
  table = "organization_team_departments";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(120),
    description: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationTeamDepartmentSchema;
