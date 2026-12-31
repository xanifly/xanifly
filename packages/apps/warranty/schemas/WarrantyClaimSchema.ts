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
  | "completed"
  | "cancelled";

class WarrantyClaimSchema extends Model {
  table = "warranty_claims";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    branch: XQL.one(BranchSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Branch handling this warranty claim"),
    claimNo: XQL.string(40)
      .unique()
      .comment("Unique claim reference number (e.g. WRN-YYYYMMDD-XXXX)"),
    direction: XQL.enum(["customer_claim", "supplier_send"] as const)
      .default("supplier_send")
      .index()
      .comment("Claim direction: customer_claim or supplier_send"),
    customer: XQL.one(CustomerSchema)
      .onDelete("SET NULL")
      .nullable()
      .index()
      .comment("Linked customer for customer warranty claims"),
    supplier: XQL.one(SupplierSchema)
      .onDelete("SET NULL")
      .nullable()
      .index()
      .comment("Linked supplier/service center for supplier returns"),
    order: XQL.one(OrderSchema)
      .onDelete("SET NULL")
      .nullable()
      .index()
      .comment("Original sales order reference if available"),
    product: XQL.one(ProductSchema)
      .onDelete("SET NULL")
      .nullable()
      .index()
      .comment("Linked catalog product ID if available"),
    productName: XQL.string(200).comment("Product name recorded at claim time"),
    serialNumber: XQL.string(120)
      .nullable()
      .index()
      .comment("Product serial/IMEI number"),
    quantity: XQL.number()
      .int()
      .default(1)
      .comment("Quantity of units under warranty claim"),
    issueNote: XQL.string(500)
      .nullable()
      .comment("Reported fault or defect description"),
    givenDate: XQL.string(10)
      .index()
      .comment("Date item was received or sent (YYYY-MM-DD)"),
    durationDays: XQL.number()
      .int()
      .default(15)
      .comment("Promised turnaround window in days"),
    expectedReturnDate: XQL.string(10)
      .index()
      .comment("Expected return deadline (YYYY-MM-DD)"),
    returnedDate: XQL.string(10)
      .nullable()
      .comment("Actual return/delivery date (YYYY-MM-DD)"),
    status: XQL.enum([
      "received",
      "sent_to_supplier",
      "in_service",
      "repaired",
      "replaced",
      "rejected",
      "completed",
      "cancelled",
    ] as const)
      .default("received")
      .index()
      .comment("Current lifecycle status of the warranty claim"),
    resolutionNote: XQL.string(500)
      .nullable()
      .comment("Repair/replacement outcome or rejection remark"),
    serviceCost: XQL.number()
      .default(0)
      .comment("Repair or handling cost incurred"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default WarrantyClaimSchema;
