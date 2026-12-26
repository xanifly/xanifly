import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type SocialPlatform = "facebook" | "instagram" | "tiktok" | "youtube";
export type SocialPostStatus = "draft" | "scheduled" | "published" | "failed";

class SocialPostSchema extends Model {
  table = "social_posts";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).nullable().onDelete("SET NULL").index(),
    platform: XQL.enum(["facebook", "instagram", "tiktok", "youtube"] as const)
      .default("facebook")
      .index(),
    sourceId: XQL.string(120).index(),
    sourceLabel: XQL.string(180).nullable(),
    externalPostId: XQL.string(180).nullable().index(),
    message: XQL.string(5000),
    mediaUrl: XQL.string(1000).nullable(),
    linkUrl: XQL.string(1000).nullable(),
    status: XQL.enum(["draft", "scheduled", "published", "failed"] as const)
      .default("draft")
      .index(),
    scheduledAt: XQL.date().nullable(),
    publishedAt: XQL.date().nullable(),
    errorMessage: XQL.string(500).nullable(),
    createdBy: XQL.one(UserSchema).nullable().onDelete("SET NULL"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SocialPostSchema;
