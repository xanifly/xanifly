import type { PurchasePaymentStatus, PurchaseStatus } from "../db";

export type PurchaseRow = {
  id: number;
  orgId: number;
  branchId: number;
  supplierId: number | null;
  poNumber: string;
  supplierName: string;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: PurchasePaymentStatus;
  status: PurchaseStatus;
  expectedDate: string | null;
  receivedAt: string | null;
  note: string | null;
  createdAt: string;
};

export type PurchaseItemRow = {
  id: number;
  purchaseId: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  variantTitle: string;
  sku: string | null;
  quantity: number;
  unitCost: number;
  lineTotal: number;
};

export const PURCHASE_STATUS_META: Record<
  PurchaseStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  draft: { label: "Draft", variant: "outline" },
  ordered: { label: "Ordered", variant: "secondary" },
  received: { label: "Received", variant: "default" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export const PURCHASE_PAYMENT_META: Record<
  PurchasePaymentStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  unpaid: { label: "Unpaid", variant: "destructive" },
  partial: { label: "Partial", variant: "outline" },
  paid: { label: "Paid", variant: "default" },
};

export function formatMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function generatePoNumber(): string {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PO-${ymd}-${rand}`;
}
