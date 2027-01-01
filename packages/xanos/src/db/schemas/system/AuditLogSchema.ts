import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";
import BranchSchema from "../organization/BranchSchema";

class AuditLogSchema extends Model {
  table = "audit_logs";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").nullable().index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    action: XQL.string(120).min(1).index(),
    entity: XQL.string(80).min(1).index(),
    entityId: XQL.string(80).nullable().index(),
    entityGroup: XQL.string(60).nullable().index(),
    metadata: XQL.json<Record<string, unknown>>().default(() => ({})),
    ipAddress: XQL.string(64).nullable(),
    userAgent: XQL.string(512).nullable(),
    createdAt: XQL.createdAt(),
  };
}

export default AuditLogSchema;
