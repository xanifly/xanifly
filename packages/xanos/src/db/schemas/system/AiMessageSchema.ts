import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";

export type AiMessageRole = "user" | "assistant";

class AiMessageSchema extends Model {
  table = "ai_messages";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    user: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    room: XQL.string(100).min(1).index(),
    role: XQL.enum(["user", "assistant"] as const).default("user"),
    content: XQL.string(5000).min(1),
    card: XQL.json<Record<string, unknown>>().nullable(),
    createdAt: XQL.createdAt(),
  };
}

export default AiMessageSchema;
