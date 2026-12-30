import db from "xanos/db";
import WarrantyClaimSchema from "./schemas/WarrantyClaimSchema";
import WarrantySchema from "./schemas/WarrantySchema";

export const WarrantyModel = db.model(WarrantySchema);
export const WarrantyClaimModel = db.model(WarrantyClaimSchema);

export { WarrantySchema, WarrantyClaimSchema };
export type {
  WarrantyType,
  WarrantyUnit,
} from "./schemas/WarrantySchema";
export type {
  WarrantyDirection,
  WarrantyStatus,
} from "./schemas/WarrantyClaimSchema";

export default db;
