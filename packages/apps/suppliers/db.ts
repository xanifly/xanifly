import db from "xanos/db";
import SupplierLedgerSchema from "./schemas/SupplierLedgerSchema";
import SupplierSchema from "./schemas/SupplierSchema";

export const SupplierModel = db.model(SupplierSchema);
export const SupplierLedgerModel = db.model(SupplierLedgerSchema);

export { SupplierLedgerSchema, SupplierSchema };
export type {
  SupplierPaymentTerms,
  SupplierStatus,
} from "./schemas/SupplierSchema";
export type {
  SupplierLedgerType,
  SupplierPaymentMethod,
} from "./schemas/SupplierLedgerSchema";

export default db;
