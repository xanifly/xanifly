import { Model, XQL } from "xansql";
import UserSchema from "./UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";
import BranchSchema from "../organization/BranchSchema";

class UserSessionSchema extends Model {
  table = "user_sessions";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    activeOrganization: XQL.one(OrganizationSchema).onDelete("SET NULL").nullable().index(),
    activeBranch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    token: XQL.token(64),
    ipAddress: XQL.string(64).nullable(),
    userAgent: XQL.string(512).nullable(),
    expiresAt: XQL.date(),
    revokedAt: XQL.date().nullable(),
    lastActiveAt: XQL.date().now(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default UserSessionSchema;
