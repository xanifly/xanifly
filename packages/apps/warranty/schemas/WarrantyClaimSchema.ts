import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";
import { CustomerSchema } from "@xanos/customers/db";
import { OrderSchema } from "@xanos/orders/db";
import { ProductSchema } from "@xanos/products/db";
import { SupplierSchema } from "@xanos/suppliers/db";

export type WarrantyDirection = "customer_claim" | "supplier_send";

export type WarrantyStatus =
  | "received"
  | "sent_to_supplier"
  | "in_service"
  | "repaired"
  | "replaced"
  | "rejected"
  | "delivered"
  | "cancelled";

class WarrantyClaimSchema extends Model {
  table = "warranty_claims";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    claimNo: XQL.string(40).unique(),
    direction: XQL.enum(["customer_claim", "supplier_send"] as const)
      .default("supplier_send")
      .index(),
    customer: XQL.one(CustomerSchema).onDelete("SET NULL").nullable().index(),
    supplier: XQL.one(SupplierSchema).onDelete("SET NULL").nullable().index(),
    order: XQL.one(OrderSchema).onDelete("SET NULL").nullable().index(),
    product: XQL.one(ProductSchema).onDelete("SET NULL").nullable().index(),
    productName: XQL.string(200),
    serialNumber: XQL.string(120).nullable().index(),
    quantity: XQL.number().int().default(1),
    issueNote: XQL.string(500).nullable(),
    givenDate: XQL.string(10).index(), // YYYY-MM-DD
    durationDays: XQL.number().int().default(15),
    expectedReturnDate: XQL.string(10).index(), // YYYY-MM-DD
    returnedDate: XQL.string(10).nullable(), // YYYY-MM-DD
    status: XQL.enum([
      "received",
      "sent_to_supplier",
      "in_service",
      "repaired",
      "replaced",
      "rejected",
      "delivered",
      "cancelled",
    ] as const)
      .default("received")
      .index(),
    resolutionNote: XQL.string(500).nullable(),
    serviceCost: XQL.number().default(0),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default WarrantyClaimSchema;
