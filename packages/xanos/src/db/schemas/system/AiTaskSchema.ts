import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";
import BranchSchema from "../organization/BranchSchema";

export type AiTaskType = "email" | "reminder" | "action";
export type AiTaskStatus =
  | "pending"
  | "processing"
  | "done"
  | "failed"
  | "cancelled";

class AiTaskSchema extends Model {
  table = "ai_tasks";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    type: XQL.enum(["email", "reminder", "action"] as const)
      .default("reminder")
      .index(),
    title: XQL.string(200).min(1),
    payload: XQL.json<Record<string, unknown>>().default(() => ({})),
    runAt: XQL.date().index(),
    status: XQL.enum([
      "pending",
      "processing",
      "done",
      "failed",
      "cancelled",
    ] as const)
      .default("pending")
      .index(),
    result: XQL.string(1000).nullable(),
    executedAt: XQL.date().nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default AiTaskSchema;
