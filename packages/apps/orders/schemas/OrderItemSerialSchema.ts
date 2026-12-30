import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import OrderItemSchema from "./OrderItemSchema";
import OrderSchema from "./OrderSchema";

class OrderItemSerialSchema extends Model {
  table = "order_item_serials";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Owning organization ID"),
    order: XQL.one(OrderSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Parent order ID"),
    orderItem: XQL.one(OrderItemSchema)
      .onDelete("CASCADE")
      .index()
      .comment("Parent order item line ID"),
    serialNumber: XQL.string(120)
      .min(1)
      .index()
      .comment("Unit serial or IMEI number"),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default OrderItemSerialSchema;
