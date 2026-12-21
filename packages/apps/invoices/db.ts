import db from "xanos/db";
import InvoiceSchema from "./schemas/InvoiceSchema";

export const InvoiceModel = db.model(InvoiceSchema);
export { InvoiceSchema };
export type { InvoiceDocType, InvoiceStatus } from "./schemas/InvoiceSchema";

export default db;
