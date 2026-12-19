import db from "xanos/db";
import ShipmentSchema from "./schemas/ShipmentSchema";

export const ShipmentModel = db.model(ShipmentSchema);

export { ShipmentSchema };
export type { ShipmentStatus } from "./schemas/ShipmentSchema";

export default db;
