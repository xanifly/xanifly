import db from "xanos/db";
import InventoryMovementSchema from "./schemas/InventoryMovementSchema";
import InventoryStockSchema from "./schemas/InventoryStockSchema";
import StockAuditItemSchema from "./schemas/StockAuditItemSchema";
import StockAuditSchema from "./schemas/StockAuditSchema";
import StockTransferItemSchema from "./schemas/StockTransferItemSchema";
import StockTransferSchema from "./schemas/StockTransferSchema";

export const InventoryStockModel = db.model(InventoryStockSchema);
export const InventoryMovementModel = db.model(InventoryMovementSchema);
export const StockTransferModel = db.model(StockTransferSchema);
export const StockTransferItemModel = db.model(StockTransferItemSchema);
export const StockAuditModel = db.model(StockAuditSchema);
export const StockAuditItemModel = db.model(StockAuditItemSchema);

export {
  InventoryMovementSchema,
  InventoryStockSchema,
  StockAuditItemSchema,
  StockAuditSchema,
  StockTransferItemSchema,
  StockTransferSchema,
};
export type {
  InventoryMovementType,
  InventoryReferenceType,
} from "./schemas/InventoryMovementSchema";
export type { StockTransferStatus } from "./schemas/StockTransferSchema";
export type { StockAuditStatus } from "./schemas/StockAuditSchema";

export default db;
