import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";

class WalletSchema extends Model {
  table = "wallets";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").unique(),
    balance: XQL.number().decimal(14, 6).default(0),
    currency: XQL.string(10).default("USD"),
    lowBalanceThreshold: XQL.number().decimal(14, 6).min(0).default(2),
    lowBalanceNotifiedAt: XQL.date().nullable(),
    totalRecharged: XQL.number().decimal(14, 6).min(0).default(0),
    totalSpent: XQL.number().decimal(14, 6).min(0).default(0),
    status: XQL.status(["active", "low", "empty"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default WalletSchema;
