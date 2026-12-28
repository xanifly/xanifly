import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";
import OrganizationTeamDepartmentSchema from "./OrganizationTeamDepartmentSchema";

class OrganizationTeamDesignationSchema extends Model {
  table = "organization_team_designations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    department: XQL.one(OrganizationTeamDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    title: XQL.string(120),
    description: XQL.string(300).nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationTeamDesignationSchema;
