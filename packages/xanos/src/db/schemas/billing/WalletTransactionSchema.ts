import { Model, XQL } from "xansql";
import WalletSchema from "./WalletSchema";
import UserSchema from "../auth/UserSchema";
import OrganizationSchema from "../organization/OrganizationSchema";

class WalletTransactionSchema extends Model {
  table = "wallet_transactions";
  schema = {
    id: XQL.id(),
    wallet: XQL.one(WalletSchema).onDelete("CASCADE").index(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    organization: XQL.one(OrganizationSchema).onDelete("SET NULL").nullable().index(),
    type: XQL.enum([
      "recharge",
      "usage",
      "bonus",
      "refund",
      "adjustment",
    ] as const).index(),
    amount: XQL.number().decimal(14, 6),
    balanceAfter: XQL.number().decimal(14, 6),
    currency: XQL.string(10).default("USD"),
    status: XQL.status(["pending", "completed", "failed"] as const)
      .default("completed")
      .index(),
    provider: XQL.string(40).nullable().index(),
    providerTxId: XQL.string(191).nullable().index(),
    referenceId: XQL.string(191).nullable().index(),
    description: XQL.string(255).nullable(),
    metadata: XQL.json<Record<string, unknown>>().default(() => ({})),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default WalletTransactionSchema;
