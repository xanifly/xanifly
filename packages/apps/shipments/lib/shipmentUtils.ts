import { extractRelationId } from "xanos";
import type { ShipmentStatus } from "../db";

export type ShipmentRow = {
  id: number;
  organizationId: number;
  branchId: number;
  orderId: number | null;
  shipmentNumber: string;
  orderNumber: string | null;
  recipientName: string;
  recipientPhone: string | null;
  address: string | null;
  city: string | null;
  courierName: string | null;
  trackingCode: string | null;
  shippingFee: number;
  codAmount: number;
  status: ShipmentStatus;
  shippedAt: string | null;
  deliveredAt: string | null;
  note: string | null;
  createdById: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ShipmentOrderOption = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  customerCity: string | null;
  shippingFee: number;
  dueAmount: number;
  source: string;
  status: string;
};

export const SHIPMENT_COURIERS = [
  "Steadfast",
  "Pathao",
  "RedX",
  "eCourier",
  "Sundarban",
  "Self Delivery",
] as const;

export const SHIPMENT_STATUS_META: Record<
  ShipmentStatus,
  { label: string; tone: string; dot: string; bar: string }
> = {
  pending: {
    label: "Pending",
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  packed: {
    label: "Packed",
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
  },
  dispatched: {
    label: "Dispatched",
    tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
  },
  in_transit: {
    label: "In Transit",
    tone: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
    dot: "bg-purple-500",
    bar: "bg-purple-500",
  },
  delivered: {
    label: "Delivered",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  returned: {
    label: "Returned",
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
  cancelled: {
    label: "Cancelled",
    tone: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-400",
    dot: "bg-zinc-500",
    bar: "bg-zinc-500",
  },
};

export function unwrapMutationRow(result: any): any {
  if (!result) return null;
  if (Array.isArray(result)) return result[0] ?? null;
  if (Array.isArray(result.data)) return result.data[0] ?? null;
  if (result.data && typeof result.data === "object") return result.data;
  return result;
}

export function generateShipmentNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SHP-${yy}${mm}${dd}-${rand}`;
}

export function formatMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function mapShipmentRow(raw: any): ShipmentRow {
  return {
    id: Number(raw.id ?? 0),
    organizationId: extractRelationId(raw.organization),
    branchId: extractRelationId(raw.branch),
    orderId: raw.order ? extractRelationId(raw.order) || null : null,
    shipmentNumber: String(raw.shipmentNumber ?? ""),
    orderNumber: raw.orderNumber ? String(raw.orderNumber) : null,
    recipientName: String(raw.recipientName ?? "Recipient"),
    recipientPhone: raw.recipientPhone ? String(raw.recipientPhone) : null,
    address: raw.address ? String(raw.address) : null,
    city: raw.city ? String(raw.city) : null,
    courierName: raw.courierName ? String(raw.courierName) : null,
    trackingCode: raw.trackingCode ? String(raw.trackingCode) : null,
    shippingFee: Number(raw.shippingFee ?? 0),
    codAmount: Number(raw.codAmount ?? 0),
    status: (raw.status ?? "pending") as ShipmentStatus,
    shippedAt: raw.shippedAt ? String(raw.shippedAt) : null,
    deliveredAt: raw.deliveredAt ? String(raw.deliveredAt) : null,
    note: raw.note ? String(raw.note) : null,
    createdById: raw.createdBy ? extractRelationId(raw.createdBy) || null : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : "",
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : "",
  };
}
