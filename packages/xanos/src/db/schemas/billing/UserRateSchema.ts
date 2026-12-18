import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import { USAGE_TYPES } from "./constants";

class UserRateSchema extends Model {
  table = "user_rates";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").nullable().index(),
    type: XQL.enum(USAGE_TYPES).index(),
    model: XQL.string(80).nullable().index(),
    label: XQL.string(100).min(1),
    unitName: XQL.string(40).min(1),
    unitSize: XQL.number().int().min(1).default(1),
    unitPrice: XQL.number().decimal(14, 6).min(0),
    currency: XQL.string(10).default("USD"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default UserRateSchema;
