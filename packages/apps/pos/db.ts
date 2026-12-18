import db from "xanos/db";
import PosSaleItemSchema from "./schemas/PosSaleItemSchema";
import PosSaleSchema from "./schemas/PosSaleSchema";
import PosShiftSchema from "./schemas/PosShiftSchema";

export const PosShiftModel = db.model(PosShiftSchema);
export const PosSaleModel = db.model(PosSaleSchema);
export const PosSaleItemModel = db.model(PosSaleItemSchema);

export { PosSaleItemSchema, PosSaleSchema, PosShiftSchema };
export type { PosShiftStatus } from "./schemas/PosShiftSchema";
export type {
  PosDiscountType,
  PosPaymentEntry,
  PosPaymentMethod,
  PosSaleStatus,
} from "./schemas/PosSaleSchema";

export default db;
