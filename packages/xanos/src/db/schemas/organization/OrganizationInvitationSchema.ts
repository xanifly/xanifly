import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "./OrganizationSchema";
import BranchSchema from "./BranchSchema";

class OrganizationInvitationSchema extends Model {
  table = "organization_invitations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    invitedBy: XQL.one(UserSchema).onDelete("CASCADE").index(),
    email: XQL.email().nullable().index(),
    phone: XQL.string(30).nullable().index(),
    permissions: XQL.array(XQL.string()).default(() => []),
    token: XQL.token(64),
    status: XQL.status(["pending", "accepted", "expired", "revoked"] as const)
      .default("pending")
      .index(),
    expiresAt: XQL.date(),
    acceptedAt: XQL.date().nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationInvitationSchema;
