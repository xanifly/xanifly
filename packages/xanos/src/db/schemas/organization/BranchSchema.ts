import { Model, XQL } from "xansql";
import OrganizationSchema from "./OrganizationSchema";
import { generateBranchId } from "../../utils";

class BranchSchema extends Model {
  table = "branches";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    bid: XQL.string(32)
      .min(4)
      .unique()
      .default(() => generateBranchId()),
    name: XQL.string(150).min(1),
    email: XQL.email().nullable(),
    phone: XQL.string(30).nullable(),
    address: XQL.string(500).nullable(),
    state: XQL.string(100).nullable(),
    country: XQL.string(80).nullable(),
    timezone: XQL.string(64).default("UTC"),
    isMain: XQL.boolean().default(false),
    status: XQL.status(["active", "inactive"] as const)
      .default("active")
      .index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default BranchSchema;
