import db from "xanos/db";
import OrderItemSchema from "./schemas/OrderItemSchema";
import OrderSchema from "./schemas/OrderSchema";

export const OrderModel = db.model(OrderSchema);
export const OrderItemModel = db.model(OrderItemSchema);

export { OrderItemSchema, OrderSchema };
export type {
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderSource,
  OrderStatus,
} from "./schemas/OrderSchema";

export default db;
