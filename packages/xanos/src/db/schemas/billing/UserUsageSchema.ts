import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";
import BranchSchema from "../organization/BranchSchema";
import { USAGE_TYPES } from "./constants";

class UserUsageSchema extends Model {
  table = "user_usages";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    organization: XQL.one(OrganizationSchema).onDelete("SET NULL").nullable().index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    type: XQL.enum(USAGE_TYPES).index(),
    model: XQL.string(80).nullable().index(),
    quantity: XQL.number().int().min(0).default(0),
    unitSize: XQL.number().int().min(1).default(1),
    unitPrice: XQL.number().decimal(14, 6).min(0).default(0),
    cost: XQL.number().decimal(14, 6).min(0).default(0),
    currency: XQL.string(10).default("USD"),
    windowStart: XQL.date().index(),
    windowEnd: XQL.date().index(),
    metadata: XQL.json<Record<string, unknown>>().default(() => ({})),
    createdAt: XQL.createdAt(),
  };
}

export default UserUsageSchema;
