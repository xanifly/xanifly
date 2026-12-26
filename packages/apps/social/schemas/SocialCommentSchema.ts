import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type SocialCommentStatus = "pending" | "replied" | "hidden" | "ignored";

class SocialCommentSchema extends Model {
  table = "social_comments";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).nullable().onDelete("SET NULL").index(),
    platform: XQL.enum(["facebook", "instagram", "tiktok", "youtube"] as const)
      .default("facebook")
      .index(),
    sourceId: XQL.string(120).index(),
    externalPostId: XQL.string(180).index(),
    externalCommentId: XQL.string(180).index(),
    parentCommentId: XQL.string(180).nullable(),
    authorId: XQL.string(120).nullable(),
    authorName: XQL.string(180).default("User"),
    message: XQL.string(5000),
    replyText: XQL.string(5000).nullable(),
    repliedBy: XQL.one(UserSchema).nullable().onDelete("SET NULL"),
    aiReplied: XQL.boolean().default(false),
    isHidden: XQL.boolean().default(false).index(),
    status: XQL.enum(["pending", "replied", "hidden", "ignored"] as const)
      .default("pending")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SocialCommentSchema;
