import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { OrderSchema } from "@xanos/orders/db";

export type ShipmentStatus =
  | "pending"
  | "packed"
  | "dispatched"
  | "in_transit"
  | "delivered"
  | "returned"
  | "cancelled";

class ShipmentSchema extends Model {
  table = "shipments";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    order: XQL.one(OrderSchema).onDelete("SET NULL").nullable().index(),
    shipmentNumber: XQL.string(60).min(1).index(),
    orderNumber: XQL.string(60).nullable().index(),
    recipientName: XQL.string(180).min(1),
    recipientPhone: XQL.string(40).nullable().index(),
    address: XQL.string(400).nullable(),
    city: XQL.string(100).nullable(),
    courierName: XQL.string(100).nullable().index(),
    trackingCode: XQL.string(120).nullable().index(),
    shippingFee: XQL.number().decimal(14, 2).min(0).default(0),
    codAmount: XQL.number().decimal(14, 2).min(0).default(0),
    status: XQL.enum([
      "pending",
      "packed",
      "dispatched",
      "in_transit",
      "delivered",
      "returned",
      "cancelled",
    ] as const)
      .default("pending")
      .index(),
    shippedAt: XQL.date().nullable(),
    deliveredAt: XQL.date().nullable(),
    note: XQL.string(500).nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ShipmentSchema;
