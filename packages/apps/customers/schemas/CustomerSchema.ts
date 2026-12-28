import { Model, XQL } from "xansql";
import {
  BranchSchema,
  OrganizationSchema,
  UserSchema,
  toPublicUploadUrl,
} from "xanos/db";

export type CustomerType = "retail" | "wholesale" | "vip" | "member" | "student";
export type CustomerStatus = "active" | "blocked" | "inactive";

class CustomerSchema extends Model {
  table = "customers";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("SET NULL").nullable().index(),
    code: XQL.string(40).nullable().index(),
    name: XQL.string(180).min(1).index(),
    avatar: XQL.photo().nullable().transform(toPublicUploadUrl),
    phone: XQL.string(40).nullable().index(),
    email: XQL.string(180).nullable().index(),
    company: XQL.string(180).nullable(),
    taxId: XQL.string(80).nullable(),
    customerType: XQL.enum([
      "retail",
      "wholesale",
      "vip",
      "member",
      "student",
    ] as const)
      .default("retail")
      .index(),
    address: XQL.string(400).nullable(),
    city: XQL.string(100).nullable(),
    creditLimit: XQL.number().decimal(14, 2).min(0).default(0),
    dueBalance: XQL.number().decimal(14, 2).default(0),
    loyaltyPoints: XQL.number().decimal(14, 2).default(0),
    totalSpent: XQL.number().decimal(14, 2).min(0).default(0),
    ordersCount: XQL.number().int().min(0).default(0),
    lastOrderAt: XQL.date().nullable(),
    tags: XQL.array(XQL.string()).default(() => []),
    note: XQL.string(1000).nullable(),
    status: XQL.status(["active", "blocked", "inactive"] as const)
      .default("active")
      .index(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default CustomerSchema;
