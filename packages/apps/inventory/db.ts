import db from "xanos/db";
import InventoryMovementSchema from "./schemas/InventoryMovementSchema";
import InventoryStockSchema from "./schemas/InventoryStockSchema";
import StockTransferItemSchema from "./schemas/StockTransferItemSchema";
import StockTransferSchema from "./schemas/StockTransferSchema";

export const InventoryStockModel = db.model(InventoryStockSchema);
export const InventoryMovementModel = db.model(InventoryMovementSchema);
export const StockTransferModel = db.model(StockTransferSchema);
export const StockTransferItemModel = db.model(StockTransferItemSchema);

export {
  InventoryMovementSchema,
  InventoryStockSchema,
  StockTransferItemSchema,
  StockTransferSchema,
};
export type {
  InventoryMovementType,
  InventoryReferenceType,
} from "./schemas/InventoryMovementSchema";
export type { StockTransferStatus } from "./schemas/StockTransferSchema";

export default db;
