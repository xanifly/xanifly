import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";

export type RatingStatus = "published" | "flagged" | "resolved";

class RatingSchema extends Model {
  table = "ratings";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    branch: XQL.one(BranchSchema)
      .nullable()
      .onDelete("SET NULL")
      .index()
      .comment("Branch where the rating was recorded"),
    rating: XQL.number()
      .int()
      .default(5)
      .index()
      .comment("Overall star score from 1 to 5"),
    title: XQL.string(180)
      .nullable()
      .comment("Optional short headline or review summary"),
    comment: XQL.string(2000)
      .nullable()
      .comment("Detailed written feedback or performance review note"),
    criteria: XQL.json()
      .nullable()
      .comment("Optional array of { label, score } sub-ratings (1-5)"),
    sourceApp: XQL.string(40)
      .default("ratings")
      .index()
      .comment("Originating app ID (e.g. employees, customers, orders, pos)"),
    entityType: XQL.string(60)
      .nullable()
      .index()
      .comment("Target record type (e.g. employee, customer, order, product)"),
    entityId: XQL.number()
      .int()
      .nullable()
      .index()
      .comment("Primary ID of the rated entity in the source app"),
    entityGroup: XQL.string(60)
      .nullable()
      .index()
      .comment("Optional sub-group key within the target entity"),
    entityName: XQL.string(160)
      .nullable()
      .comment("Cached display name of the rated entity for fast listing"),
    status: XQL.enum(["published", "flagged", "resolved"])
      .default("published")
      .index()
      .comment("Moderation or follow-up state of the rating"),
    ratedBy: XQL.one(UserSchema)
      .nullable()
      .onDelete("SET NULL")
      .index()
      .comment("User who submitted the rating (null for anonymous/external)"),
    ratedByName: XQL.string(120)
      .nullable()
      .comment("Display name of rater (useful for customer/external ratings)"),
    responseNote: XQL.string(2000)
      .nullable()
      .comment("Internal follow-up or public reply to the rating"),
    respondedBy: XQL.one(UserSchema)
      .nullable()
      .onDelete("SET NULL")
      .comment("Staff user who responded to or resolved the rating"),
    respondedAt: XQL.date()
      .nullable()
      .comment("Timestamp when responseNote was recorded"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default RatingSchema;
