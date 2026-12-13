import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "./OrganizationSchema";
import BranchSchema from "./BranchSchema";

class UserOrganizationSchema extends Model {
  table = "user_organizations";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    permissions: XQL.array(XQL.string()).default(() => []),
    status: XQL.status(["active", "inactive", "suspended"] as const).default("active").index(),
    isDefault: XQL.boolean().default(false),
    joinedAt: XQL.date().now(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default UserOrganizationSchema;
