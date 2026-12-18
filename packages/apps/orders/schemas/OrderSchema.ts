import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema, UserSchema } from "xanos/db";
import { CustomerSchema } from "@xanos/customers/db";

export type OrderSource =
  | "manual"
  | "online"
  | "phone"
  | "facebook"
  | "instagram"
  | "pos"
  | (string & {});

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type OrderPaymentStatus = "unpaid" | "partial" | "paid" | "refunded";

export type OrderPaymentMethod =
  | "cod"
  | "cash"
  | "card"
  | "bank"
  | "mobile_banking"
  | "split"
  | "due";

class OrderSchema extends Model {
  table = "orders";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    customer: XQL.one(CustomerSchema).onDelete("SET NULL").nullable().index(),
    orderNumber: XQL.string(60).min(1).index(),
    source: XQL.string(60).default("manual").index(),
    customerName: XQL.string(180).default("Walk-in Customer"),
    customerPhone: XQL.string(40).nullable(),
    shippingAddress: XQL.string(400).nullable(),
    shippingCity: XQL.string(100).nullable(),
    subtotal: XQL.number().decimal(14, 2).min(0).default(0),
    discountAmount: XQL.number().decimal(14, 2).min(0).default(0),
    shippingFee: XQL.number().decimal(14, 2).min(0).default(0),
    taxAmount: XQL.number().decimal(14, 2).min(0).default(0),
    grandTotal: XQL.number().decimal(14, 2).min(0).default(0),
    paidAmount: XQL.number().decimal(14, 2).min(0).default(0),
    dueAmount: XQL.number().decimal(14, 2).min(0).default(0),
    paymentStatus: XQL.enum(["unpaid", "partial", "paid", "refunded"] as const)
      .default("unpaid")
      .index(),
    paymentMethod: XQL.enum([
      "cod",
      "cash",
      "card",
      "bank",
      "mobile_banking",
      "split",
      "due",
    ] as const).default("cod"),
    status: XQL.enum([
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
      "returned",
    ] as const)
      .default("pending")
      .index(),
    courierName: XQL.string(100).nullable(),
    trackingCode: XQL.string(100).nullable().index(),
    stockReserved: XQL.boolean().default(false),
    stockDeducted: XQL.boolean().default(false),
    posSaleId: XQL.number().int().nullable().index(),
    itemsCount: XQL.number().int().min(0).default(0),
    note: XQL.string(500).nullable(),
    createdBy: XQL.one(UserSchema).onDelete("SET NULL").nullable().index(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrderSchema;
