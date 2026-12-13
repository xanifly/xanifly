import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";

class BranchSchema extends Model {
  table = "branches";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    name: XQL.string(150).min(1),
    code: XQL.string(40).min(1).index(),
    email: XQL.email().nullable(),
    phone: XQL.string(30).nullable(),
    address: XQL.string(500).nullable(),
    city: XQL.string(100).nullable(),
    country: XQL.string(80).nullable(),
    timezone: XQL.string(64).default("UTC"),
    isMain: XQL.boolean().default(false),
    status: XQL.status(["active", "inactive"] as const).default("active").index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default BranchSchema;
