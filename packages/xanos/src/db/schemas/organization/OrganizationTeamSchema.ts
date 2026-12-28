import { Model, XQL } from "xansql";
import { toPublicUploadUrl } from "../../utils";
import BranchSchema from "./BranchSchema";
import OrganizationSchema from "./OrganizationSchema";
import OrganizationTeamDepartmentSchema from "./OrganizationTeamDepartmentSchema";
import OrganizationTeamDesignationSchema from "./OrganizationTeamDesignationSchema";
import UserOrganizationSchema from "./UserOrganizationSchema";

export type OrganizationTeamStatus =
  | "active"
  | "on_leave"
  | "inactive"
  | "terminated";

class OrganizationTeamSchema extends Model {
  table = "organization_teams";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).nullable().onDelete("SET NULL").index(),
    // Linked to user_organizations when this team member has login access; null for non-login staff.
    member: XQL.one(UserOrganizationSchema)
      .nullable()
      .unique()
      .onDelete("SET NULL")
      .index(),
    department: XQL.one(OrganizationTeamDepartmentSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    designation: XQL.one(OrganizationTeamDesignationSchema)
      .nullable()
      .onDelete("SET NULL")
      .index(),
    managerId: XQL.number().int().nullable(),
    name: XQL.string(160),
    phone: XQL.string(40).nullable(),
    email: XQL.string(180).nullable(),
    avatar: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp"])
      .nullable()
      .transform(toPublicUploadUrl),
    status: XQL.enum(["active", "on_leave", "inactive", "terminated"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationTeamSchema;
