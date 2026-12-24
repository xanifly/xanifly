import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";

export type AiMemoryScope = "org" | "user" | "room";
export type AiMemoryCategory = "preference" | "rule" | "fact" | "goal";

class AiMemorySchema extends Model {
  table = "ai_memories";
  schema = {
    id: XQL.id(),
    agentId: XQL.string(80).default("workspace").index(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    user: XQL.one(UserSchema).onDelete("CASCADE").nullable().index(),
    room: XQL.string(100).nullable().index(),
    scope: XQL.enum(["org", "user", "room"] as const).default("org").index(),
    category: XQL.enum(["preference", "rule", "fact", "goal"] as const)
      .default("fact")
      .index(),
    key: XQL.string(100).min(1).index(),
    content: XQL.string(1000).min(1),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default AiMemorySchema;
