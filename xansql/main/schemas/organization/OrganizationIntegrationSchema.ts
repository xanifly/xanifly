import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import BranchSchema from "./BranchSchema";
import OrganizationSchema from "./OrganizationSchema";

class OrganizationIntegrationSchema extends Model {
  table = "organization_integrations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").nullable().index(),
    integration: XQL.string(60).min(1).index(),
    category: XQL.enum([
      "channel",
      "payment-gateway",
      "courier",
    ] as const).index(),
    label: XQL.string(150).nullable(),
    identifier: XQL.string(255).nullable().index(),
    config: XQL.json<Record<string, unknown>>().default(() => ({})),
    sandbox: XQL.boolean().default(false),
    aiEnabled: XQL.boolean().default(false),
    status: XQL.status(["active", "inactive", "error"] as const)
      .default("active")
      .index(),
    connectedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    connectedAt: XQL.date().now(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationIntegrationSchema;
