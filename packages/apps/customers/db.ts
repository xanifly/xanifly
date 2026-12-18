import db from "xanos/db";
import CustomerLedgerSchema from "./schemas/CustomerLedgerSchema";
import CustomerSchema from "./schemas/CustomerSchema";

export const CustomerModel = db.model(CustomerSchema);
export const CustomerLedgerModel = db.model(CustomerLedgerSchema);

export { CustomerLedgerSchema, CustomerSchema };
export type {
  CustomerStatus,
  CustomerType,
} from "./schemas/CustomerSchema";
export type {
  CustomerLedgerType,
  CustomerPaymentMethod,
  CustomerReferenceType,
} from "./schemas/CustomerLedgerSchema";

export default db;
