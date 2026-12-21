import db from "xanos/db";
import PurchaseSchema from "./schemas/PurchaseSchema";
import PurchaseItemSchema from "./schemas/PurchaseItemSchema";

export const PurchaseModel = db.model(PurchaseSchema);
export const PurchaseItemModel = db.model(PurchaseItemSchema);

export { PurchaseSchema, PurchaseItemSchema };
export type {
  PurchaseStatus,
  PurchasePaymentStatus,
} from "./schemas/PurchaseSchema";

export default db;
