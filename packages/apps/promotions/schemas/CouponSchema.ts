import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type CouponType = "percent" | "flat";

class CouponSchema extends Model {
  table = "coupons";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    code: XQL.string(50).index(),
    title: XQL.string(150),
    type: XQL.enum(["percent", "flat"] as const).default("percent"),
    value: XQL.number().decimal(14, 2).default(0),
    minOrderAmount: XQL.number().decimal(14, 2).default(0),
    usageLimit: XQL.number().int().nullable(),
    usedCount: XQL.number().int().default(0),
    startsAt: XQL.date().nullable(),
    expiresAt: XQL.date().nullable(),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default CouponSchema;
