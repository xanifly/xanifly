import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";
import BranchSchema from "../organization/BranchSchema";

class NotificationSchema extends Model {
  table = "notifications";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").nullable().index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    type: XQL.string(80).min(1).index(),
    channel: XQL.enum(["in_app", "email", "sms", "push"] as const)
      .default("in_app")
      .index(),
    title: XQL.string(180).min(1),
    message: XQL.string(1000).min(1),
    actionUrl: XQL.string(512).nullable(),
    readAt: XQL.date().nullable().index(),
    metadata: XQL.json<Record<string, unknown>>().default(() => ({})),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default NotificationSchema;
