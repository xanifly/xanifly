import db from "xanos/db";
import PosShiftSchema from "./schemas/PosShiftSchema";

export const PosShiftModel = db.model(PosShiftSchema);

export { PosShiftSchema };
export type { PosShiftStatus } from "./schemas/PosShiftSchema";

export type PosSaleStatus = "completed" | "refunded";
export type PosDiscountType = "flat" | "percent";
export type PosPaymentMethod =
  | "cash"
  | "card"
  | "mobile_banking"
  | "split"
  | "due";

export type PosPaymentEntry = {
  method: "cash" | "card" | "mobile_banking";
  amount: number;
  reference?: string;
};

export default db;
