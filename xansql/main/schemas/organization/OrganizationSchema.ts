import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";

class OrganizationSchema extends Model {
  table = "organizations";
  schema = {
    id: XQL.id(),
    name: XQL.string(150).min(1),
    slug: XQL.slug().max(120).unique(),
    businessType: XQL.string(60).min(1).index(),
    email: XQL.email().nullable(),
    phone: XQL.string(30).nullable(),
    logo: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp", "image/svg+xml"])
      .nullable(),
    address: XQL.string(500).nullable(),
    country: XQL.string(80).nullable(),
    currency: XQL.string(10).default("USD"),
    timezone: XQL.string(64).default("UTC"),
    owner: XQL.one(UserSchema).onDelete("RESTRICT").index(),
    status: XQL.status(["active", "inactive", "suspended"] as const).default("active").index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationSchema;
