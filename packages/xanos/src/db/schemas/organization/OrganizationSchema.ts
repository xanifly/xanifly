import { Model, XQL } from "xansql";
import UserSchema from "../auth/UserSchema";
import { generateOrgId, toPublicUploadUrl } from "../../utils";

class OrganizationSchema extends Model {
  table = "organizations";
  schema = {
    id: XQL.id(),
    oid: XQL.string(32)
      .min(4)
      .unique()
      .default(() => generateOrgId()),
    name: XQL.string(150).min(1),
    tagline: XQL.string(500).nullable(),
    businessType: XQL.string(60).min(1).index(),
    email: XQL.email().nullable(),
    phone: XQL.string(30).nullable(),
    website: XQL.string(255).nullable(),
    logo: XQL.file(2 * 1024 * 1024)
      .mime(["image/jpeg", "image/png", "image/webp", "image/svg+xml"])
      .nullable()
      .transform(toPublicUploadUrl),
    brandColor: XQL.string(32).default("#2563eb"),
    address: XQL.string(500).nullable(),
    city: XQL.string(100).nullable(),
    postalCode: XQL.string(30).nullable(),
    country: XQL.string(80).nullable(),
    currency: XQL.string(10).default("USD"),
    timezone: XQL.string(64).default("UTC"),
    dateFormat: XQL.string(20).default("DD/MM/YYYY"),
    taxId: XQL.string(80).nullable(),
    taxRate: XQL.number().decimal(6, 2).min(0).default(0),
    owner: XQL.one(UserSchema).onDelete("RESTRICT").index(),
    status: XQL.status(["active", "inactive", "suspended"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrganizationSchema;
