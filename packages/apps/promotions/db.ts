import db from "xanos/db";
import CouponSchema from "./schemas/CouponSchema";

export const CouponModel = db.model(CouponSchema);
export { CouponSchema };
export type { CouponType } from "./schemas/CouponSchema";

export default db;
