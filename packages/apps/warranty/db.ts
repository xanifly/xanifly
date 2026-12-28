import db from "xanos/db";
import WarrantyClaimSchema from "./schemas/WarrantyClaimSchema";

export const WarrantyClaimModel = db.model(WarrantyClaimSchema);

export { WarrantyClaimSchema };
export type {
  WarrantyDirection,
  WarrantyStatus,
} from "./schemas/WarrantyClaimSchema";

export default db;
