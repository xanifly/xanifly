import { extractRelationId } from "xanos";
import type {
  InventoryMovementType,
  InventoryReferenceType,
  StockAuditStatus,
  StockTransferStatus,
} from "../db";

export type BranchOption = {
  id: number;
  bid: string;
  name: string;
  isMain: boolean;
  status: "active" | "inactive";
};

export type UserSummary = {
  id: number;
  name: string;
  email: string;
};

export type TrackedVariantMeta = {
  variantId: number;
  productId: number;
  productName: string;
  productSlug: string;
  variantTitle: string;
  hasVariants: boolean;
  sku: string | null;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  thumbnail: string | null;
  variantImage: string | null;
  categoryId: number | null;
  categoryName: string | null;
  unitShortName: string;
  allowDecimal: boolean;
};

export type InventoryStockRow = {
  id: number;
  branchId: number;
  productId: number;
  variantId: number;
  quantity: number;
  reserved: number;
  reorderPoint: number;
  binLocation: string | null;
  updatedAt: string | null;
};

export type StockHealthStatus = "in_stock" | "low_stock" | "out_of_stock";

export type StockViewRow = {
  key: string;
  stockId: number | null;
  branchId: number | null;
  branchName: string;
  productId: number;
  variantId: number;
  productName: string;
  variantTitle: string;
  hasVariants: boolean;
  sku: string | null;
  barcode: string | null;
  thumbnail: string | null;
  categoryId: number | null;
  categoryName: string | null;
  unitShortName: string;
  allowDecimal: boolean;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  reserved: number;
  available: number;
  reorderPoint: number;
  binLocation: string | null;
  updatedAt: string | null;
  healthStatus: StockHealthStatus;
};

export type InventoryMovementRow = {
  id: number;
  branchId: number;
  productId: number;
  variantId: number;
  type: InventoryMovementType;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost: number | null;
  reason: string | null;
  referenceType: InventoryReferenceType;
  referenceId: number | null;
  createdById: number | null;
  createdAt: string | null;
};

export type StockTransferRow = {
  id: number;
  fromBranchId: number;
  toBranchId: number;
  transferNumber: string;
  status: StockTransferStatus;
  note: string | null;
  dispatchedAt: string | null;
  receivedAt: string | null;
  createdById: number | null;
  createdAt: string | null;
};

export type StockTransferItemRow = {
  id: number;
  transferId: number;
  productId: number;
  variantId: number;
  quantity: number;
  receivedQuantity: number | null;
};

export type StockAuditRow = {
  id: number;
  branchId: number;
  auditNumber: string;
  scopeLabel: string;
  status: StockAuditStatus;
  note: string | null;
  completedAt: string | null;
  createdById: number | null;
  createdAt: string | null;
};

export type StockAuditItemRow = {
  id: number;
  auditId: number;
  productId: number;
  variantId: number;
  expectedQty: number;
  countedQty: number | null;
  unitCost: number;
};

export const AUDIT_STATUS_META: Record<
  StockAuditStatus,
  {
    label: string;
    variant: "default" | "secondary" | "success" | "destructive";
  }
> = {
  in_progress: { label: "In Progress", variant: "default" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export const MOVEMENT_TYPE_META: Record<
  InventoryMovementType,
  {
    label: string;
    variant:
      | "default"
      | "secondary"
      | "outline"
      | "destructive"
      | "success"
      | "warning";
  }
> = {
  opening: { label: "Opening", variant: "secondary" },
  stock_in: { label: "Stock In", variant: "success" },
  adjustment: { label: "Adjustment", variant: "secondary" },
  damage: { label: "Damaged", variant: "destructive" },
  lost: { label: "Lost / Missing", variant: "destructive" },
  expired: { label: "Expired", variant: "warning" },
  transfer_out: { label: "Transfer Out", variant: "warning" },
  transfer_in: { label: "Transfer In", variant: "success" },
  sale: { label: "Sale", variant: "outline" },
  return: { label: "Return", variant: "secondary" },
};

export const TRANSFER_STATUS_META: Record<
  StockTransferStatus,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
  }
> = {
  draft: { label: "Draft", variant: "secondary" },
  in_transit: { label: "In Transit", variant: "default" },
  received: { label: "Received", variant: "outline" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export function computeStockHealth(
  available: number,
  reorderPoint: number,
): StockHealthStatus {
  if (available <= 0) return "out_of_stock";
  if (available <= reorderPoint) return "low_stock";
  return "in_stock";
}

export function formatQty(value: number, allowDecimal = false): string {
  const num = Number.isFinite(value) ? value : 0;
  if (!allowDecimal && Number.isInteger(num)) {
    return String(num);
  }
  return Number(num.toFixed(3)).toString();
}

export function formatMoney(amount: number, currency = "USD"): string {
  const num = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function generateTransferNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TRF-${y}${m}${d}-${rand}`;
}

export function generateAuditNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `AUD-${y}${m}${d}-${rand}`;
}

export function unwrapMutationRow(result: unknown): Record<string, any> | null {
  if (Array.isArray(result)) {
    const first = result[0];
    return first && typeof first === "object" ? first : null;
  }
  if (result && typeof result === "object") {
    return result as Record<string, any>;
  }
  return null;
}

export function mapBranchOption(raw: any): BranchOption {
  return {
    id: Number(raw.id),
    bid: String(raw.bid ?? ""),
    name: String(raw.name ?? "Branch"),
    isMain: Boolean(raw.isMain),
    status: raw.status === "inactive" ? "inactive" : "active",
  };
}

export function mapStockRow(raw: any): InventoryStockRow {
  return {
    id: Number(raw.id),
    branchId: extractRelationId(raw.branch),
    productId: extractRelationId(raw.product),
    variantId: extractRelationId(raw.variant),
    quantity: Number(raw.quantity ?? 0),
    reserved: Number(raw.reserved ?? 0),
    reorderPoint: Number(raw.reorderPoint ?? 5),
    binLocation: raw.binLocation ? String(raw.binLocation) : null,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : null,
  };
}

export function mapMovementRow(raw: any): InventoryMovementRow {
  return {
    id: Number(raw.id),
    branchId: extractRelationId(raw.branch),
    productId: extractRelationId(raw.product),
    variantId: extractRelationId(raw.variant),
    type: raw.type ?? "adjustment",
    quantityChange: Number(raw.quantityChange ?? 0),
    quantityBefore: Number(raw.quantityBefore ?? 0),
    quantityAfter: Number(raw.quantityAfter ?? 0),
    unitCost:
      raw.unitCost !== null && raw.unitCost !== undefined
        ? Number(raw.unitCost)
        : null,
    reason: raw.reason ? String(raw.reason) : null,
    referenceType: raw.referenceType ?? "manual",
    referenceId:
      raw.referenceId !== null && raw.referenceId !== undefined
        ? Number(raw.referenceId)
        : null,
    createdById: raw.createdBy ? extractRelationId(raw.createdBy) || null : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function mapTransferRow(raw: any): StockTransferRow {
  return {
    id: Number(raw.id),
    fromBranchId: extractRelationId(raw.fromBranch),
    toBranchId: extractRelationId(raw.toBranch),
    transferNumber: String(raw.transferNumber ?? ""),
    status: raw.status ?? "draft",
    note: raw.note ? String(raw.note) : null,
    dispatchedAt: raw.dispatchedAt ? String(raw.dispatchedAt) : null,
    receivedAt: raw.receivedAt ? String(raw.receivedAt) : null,
    createdById: raw.createdBy ? extractRelationId(raw.createdBy) || null : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function mapTransferItemRow(raw: any): StockTransferItemRow {
  return {
    id: Number(raw.id),
    transferId: extractRelationId(raw.transfer),
    productId: extractRelationId(raw.product),
    variantId: extractRelationId(raw.variant),
    quantity: Number(raw.quantity ?? 0),
    receivedQuantity:
      raw.receivedQuantity !== null && raw.receivedQuantity !== undefined
        ? Number(raw.receivedQuantity)
        : null,
  };
}

export function mapAuditRow(raw: any): StockAuditRow {
  return {
    id: Number(raw.id),
    branchId: extractRelationId(raw.branch),
    auditNumber: String(raw.auditNumber ?? ""),
    scopeLabel: String(raw.scopeLabel ?? "All Items"),
    status: raw.status ?? "in_progress",
    note: raw.note ? String(raw.note) : null,
    completedAt: raw.completedAt ? String(raw.completedAt) : null,
    createdById: raw.createdBy ? extractRelationId(raw.createdBy) || null : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function mapAuditItemRow(raw: any): StockAuditItemRow {
  return {
    id: Number(raw.id),
    auditId: extractRelationId(raw.audit),
    productId: extractRelationId(raw.product),
    variantId: extractRelationId(raw.variant),
    expectedQty: Number(raw.expectedQty ?? 0),
    countedQty:
      raw.countedQty !== null && raw.countedQty !== undefined
        ? Number(raw.countedQty)
        : null,
    unitCost: Number(raw.unitCost ?? 0),
  };
}

/** Match whitespace-separated tokens across product name, variant title, SKU, barcode, and category. */
export function matchesVariantSearch(
  v: Pick<
    TrackedVariantMeta,
    "productName" | "variantTitle" | "sku" | "barcode" | "categoryName"
  >,
  rawQuery: string,
): boolean {
  const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [
    v.productName,
    v.variantTitle,
    v.sku ?? "",
    v.barcode ?? "",
    v.categoryName ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}
