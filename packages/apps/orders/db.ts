import db from "xanos/db";
import OrderItemSchema from "./schemas/OrderItemSchema";
import OrderItemSerialSchema from "./schemas/OrderItemSerialSchema";
import OrderSchema from "./schemas/OrderSchema";

export const OrderModel = db.model(OrderSchema);
export const OrderItemModel = db.model(OrderItemSchema);
export const OrderItemSerialModel = db.model(OrderItemSerialSchema);

export { OrderItemSchema, OrderItemSerialSchema, OrderSchema };
export type {
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderSource,
  OrderStatus,
} from "./schemas/OrderSchema";

export default db;
