import { Model, XQL } from "xansql";
import { toPublicUploadUrl } from "../../utils";
import UserSchema from "../auth/UserSchema";
import BranchSchema from "./BranchSchema";
import OrganizationSchema from "./OrganizationSchema";

const getIntegrationSecret = () =>
  typeof process !== "undefined"
    ? process.env.XANSQL_SECRET || process.env.SESSION_SECRET || ""
    : "";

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
    logo: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp", "image/svg+xml"])
      .nullable()
      .transform(toPublicUploadUrl),
    config: XQL.secret({
      secret: getIntegrationSecret,
      deterministic: false,
    }).default(() => "{}"),
    sandbox: XQL.boolean().default(false),
    status: XQL.status(["active", "inactive", "error"] as const)
      .default("active")
      .index(),
    connectedBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationIntegrationSchema;
