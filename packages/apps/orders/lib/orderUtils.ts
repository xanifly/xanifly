import { extractRelationId } from "xanos";
import type {
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderSource,
  OrderStatus,
} from "../db";

export type OrderRow = {
  id: number;
  organizationId: number;
  branchId: number;
  customerId: number | null;
  orderNumber: string;
  source: OrderSource;
  customerName: string;
  customerPhone: string | null;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: OrderPaymentMethod;
  status: OrderStatus;
  stockReserved: boolean;
  stockDeducted: boolean;
  itemsCount: number;
  note: string | null;
  createdById: number | null;
  createdAt: string;
  updatedAt: string;
};

export type OrderItemRow = {
  id: number;
  orderId: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  variantTitle: string;
  sku: string | null;
  unitShortName: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  unitCost: number;
  taxRate: number;
  serialNumbers: string[];
  note: string | null;
  lineTotal: number;
};

export type OrderCatalogItem = {
  productId: number;
  variantId: number;
  productName: string;
  variantTitle: string;
  hasVariants: boolean;
  trackInventory: boolean;
  categoryName: string | null;
  unitShortName: string;
  sku: string | null;
  barcode: string | null;
  sellingPrice: number;
  costPrice: number;
  taxRate: number;
  availableStock: number;
};

export type OrderCustomerOption = {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  customerType: "retail" | "wholesale" | "vip";
  dueBalance: number;
  creditLimit: number;
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    shortLabel: string;
    tone: string;
    dot: string;
    bar: string;
  }
> = {
  pending: {
    label: "Pending",
    shortLabel: "Pending",
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  no_response: {
    label: "No Response",
    shortLabel: "No Resp.",
    tone: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
    dot: "bg-orange-500",
    bar: "bg-orange-500",
  },
  on_hold: {
    label: "On Hold",
    shortLabel: "On Hold",
    tone: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
    dot: "bg-yellow-500",
    bar: "bg-yellow-500",
  },
  confirmed: {
    label: "Confirmed",
    shortLabel: "Confirmed",
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
  },
  processing: {
    label: "Processing",
    shortLabel: "Packing",
    tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
    dot: "bg-indigo-500",
    bar: "bg-indigo-500",
  },
  shipped: {
    label: "Shipped",
    shortLabel: "Shipped",
    tone: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
    dot: "bg-purple-500",
    bar: "bg-purple-500",
  },
  partial_delivered: {
    label: "Partial Delivered",
    shortLabel: "Partial",
    tone: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
    dot: "bg-teal-500",
    bar: "bg-teal-500",
  },
  delivered: {
    label: "Delivered",
    shortLabel: "Delivered",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    shortLabel: "Cancelled",
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
    dot: "bg-rose-500",
    bar: "bg-rose-500",
  },
  returned: {
    label: "Returned",
    shortLabel: "Returned",
    tone: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
    dot: "bg-zinc-500",
    bar: "bg-zinc-500",
  },
};

export const ORDER_SOURCE_META: Record<
  string,
  { label: string; tone: string }
> = {
  pos: {
    label: "POS",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  online: {
    label: "Online",
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  },
  phone: {
    label: "Phone",
    tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  },
  facebook: {
    label: "Facebook",
    tone: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  },
  instagram: {
    label: "Instagram",
    tone: "bg-pink-500/10 text-pink-700 dark:text-pink-400",
  },
  manual: {
    label: "Manual",
    tone: "bg-muted text-muted-foreground",
  },
};

export function getOrderSourceMeta(source: string | null | undefined): {
  label: string;
  tone: string;
} {
  const key = (source ?? "manual").toLowerCase();
  return (
    ORDER_SOURCE_META[key] ?? {
      label: source ? source.charAt(0).toUpperCase() + source.slice(1) : "Manual",
      tone: "bg-muted text-muted-foreground",
    }
  );
}

export const ORDER_PAYMENT_STATUS_META: Record<
  OrderPaymentStatus,
  { label: string; tone: string }
> = {
  paid: {
    label: "Paid",
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  partial: {
    label: "Partial",
    tone: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  unpaid: {
    label: "Unpaid",
    tone: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
  },
  refunded: {
    label: "Refunded",
    tone: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  },
};

export const ORDER_PAYMENT_METHOD_LABELS: Record<OrderPaymentMethod, string> = {
  cod: "Cash on Delivery",
  cash: "Cash",
  card: "Card",
  bank: "Bank Transfer",
  mobile_banking: "Mobile Banking",
  split: "Split Payment",
  due: "Due / Credit",
};

export const ORDER_COURIERS = [
  "Steadfast",
  "Pathao",
  "RedX",
  "eCourier",
  "Sundarban",
  "Self Delivery",
] as const;

export function unwrapMutationRow(result: any): any {
  if (!result) return null;
  if (Array.isArray(result)) return result[0] ?? null;
  if (Array.isArray(result.data)) return result.data[0] ?? null;
  if (result.data && typeof result.data === "object") return result.data;
  return result;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${yy}${mm}${dd}-${rand}`;
}

export function formatMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatQty(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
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

export function formatDateShort(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function computePaymentStatus(
  grandTotal: number,
  paidAmount: number,
): OrderPaymentStatus {
  if (grandTotal <= 0) return "paid";
  if (paidAmount >= grandTotal - 0.01) return "paid";
  if (paidAmount > 0.01) return "partial";
  return "unpaid";
}

export function buildWhatsAppOrderUrl(
  order: OrderRow,
  orgName: string,
  currency: string,
): string | null {
  if (!order.customerPhone) return null;
  let digits = order.customerPhone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("01") && digits.length === 11) {
    digits = `88${digits}`;
  }
  const statusLabel = ORDER_STATUS_META[order.status].label;
  const dueLine =
    order.dueAmount > 0.01
      ? `\nDue: ${formatMoney(order.dueAmount, currency)}`
      : `\nPayment: Paid`;
  const message = `Assalamu Alaikum ${order.customerName},\nYour order ${order.orderNumber} from ${orgName} is currently *${statusLabel}*.\nTotal: ${formatMoney(order.grandTotal, currency)}${dueLine}\nThank you for shopping with us!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function mapOrderRow(raw: any): OrderRow {
  return {
    id: Number(raw.id ?? 0),
    organizationId: extractRelationId(raw.organization),
    branchId: extractRelationId(raw.branch),
    customerId: raw.customer ? extractRelationId(raw.customer) || null : null,
    orderNumber: String(raw.orderNumber ?? ""),
    source: (raw.source ?? "manual") as OrderSource,
    customerName: String(raw.customerName ?? "Walk-in Customer"),
    customerPhone: raw.customerPhone ? String(raw.customerPhone) : null,
    subtotal: Number(raw.subtotal ?? 0),
    discountAmount: Number(raw.discountAmount ?? 0),
    shippingFee: Number(raw.shippingFee ?? 0),
    taxAmount: Number(raw.taxAmount ?? 0),
    grandTotal: Number(raw.grandTotal ?? 0),
    paidAmount: Number(raw.paidAmount ?? 0),
    dueAmount: Number(raw.dueAmount ?? 0),
    paymentStatus: (raw.paymentStatus ?? "unpaid") as OrderPaymentStatus,
    paymentMethod: (raw.paymentMethod ?? "cod") as OrderPaymentMethod,
    status: (raw.status ?? "pending") as OrderStatus,
    stockReserved: Boolean(raw.stockReserved),
    stockDeducted: Boolean(raw.stockDeducted),
    itemsCount: Number(raw.itemsCount ?? 0),
    note: raw.note ? String(raw.note) : null,
    createdById: raw.createdBy ? extractRelationId(raw.createdBy) || null : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : "",
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : "",
  };
}

export function mapOrderItemRow(raw: any): OrderItemRow {
  return {
    id: Number(raw.id ?? 0),
    orderId: extractRelationId(raw.order),
    productId: raw.product ? extractRelationId(raw.product) || null : null,
    variantId: raw.variant ? extractRelationId(raw.variant) || null : null,
    productName: String(raw.productName ?? ""),
    variantTitle: String(raw.variantTitle ?? "Default"),
    sku: raw.sku ? String(raw.sku) : null,
    unitShortName: String(raw.unitShortName ?? "pcs"),
    quantity: Number(raw.quantity ?? 0),
    unitPrice: Number(raw.unitPrice ?? 0),
    discountAmount: Number(raw.discountAmount ?? 0),
    unitCost: Number(raw.unitCost ?? 0),
    taxRate: Number(raw.taxRate ?? 0),
    serialNumbers: Array.isArray(raw.serialNumbers)
      ? raw.serialNumbers.map((s: any) => String(s)).filter(Boolean)
      : raw.serialNumber
        ? [String(raw.serialNumber)]
        : [],
    note: raw.note ? String(raw.note) : null,
    lineTotal: Number(raw.lineTotal ?? 0),
  };
}

export function printOrderInvoice({
  order,
  items,
  orgName,
  branchName,
  currency,
  warrantyLabels,
}: {
  order: OrderRow;
  items: readonly OrderItemRow[];
  orgName: string;
  branchName: string;
  currency: string;
  warrantyLabels?: ReadonlyMap<number, string>;
}) {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const rowsHtml = items
    .map((it) => {
      const wLabel = warrantyLabels?.get(it.id);
      return `
      <tr>
        <td>
          <strong>${esc(it.productName)}</strong>
          ${it.variantTitle && it.variantTitle !== "Default" ? `<div class="muted">${esc(it.variantTitle)}</div>` : ""}
          ${it.sku ? `<div class="muted">${esc(it.sku)}</div>` : ""}
          ${it.serialNumbers.length > 0 ? `<div class="muted">SN: ${esc(it.serialNumbers.join(", "))}</div>` : ""}
          ${it.note ? `<div class="muted">${esc(it.note)}</div>` : ""}
          ${wLabel ? `<div style="font-size:11px;color:#059669;margin-top:2px;">${esc(wLabel)}</div>` : ""}
        </td>
        <td class="right">${formatQty(it.quantity)} ${esc(it.unitShortName)}</td>
        <td class="right">${formatMoney(it.unitPrice, currency)}</td>
        <td class="right">${formatMoney(it.lineTotal, currency)}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(order.orderNumber)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111; max-width: 760px; margin: 0 auto; padding: 32px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #ddd; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 20px; }
    .muted { color: #666; font-size: 11px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    .label { font-size: 11px; text-transform: uppercase; color: #666; margin-bottom: 4px; letter-spacing: 0.04em; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { padding: 8px 6px; border-bottom: 1px solid #eee; text-align: left; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; color: #666; }
    .right { text-align: right; }
    .totals { width: 280px; margin-left: auto; margin-top: 16px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals .grand { font-weight: 700; font-size: 15px; border-top: 1px solid #111; margin-top: 6px; padding-top: 8px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${esc(orgName)}</h1>
      <div class="muted">${esc(branchName)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-weight:700;font-size:16px">${esc(order.orderNumber)}</div>
      <div class="muted">${esc(formatDateTime(order.createdAt))}</div>
      <div class="muted">Source: ${esc(getOrderSourceMeta(order.source).label)} · Status: ${esc(ORDER_STATUS_META[order.status].label)}</div>
    </div>
  </div>
  <div class="meta">
    <div>
      <div class="label">Customer</div>
      <div><strong>${esc(order.customerName)}</strong></div>
      ${order.customerPhone ? `<div>${esc(order.customerPhone)}</div>` : ""}
    </div>
    <div style="text-align:right">
      <div class="label">Payment</div>
      <div>Method: ${esc(ORDER_PAYMENT_METHOD_LABELS[order.paymentMethod])}</div>
      <div>Status: ${esc(ORDER_PAYMENT_STATUS_META[order.paymentStatus].label)}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="right">Qty</th>
        <th class="right">Unit Price</th>
        <th class="right">Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${formatMoney(order.subtotal, currency)}</span></div>
    ${order.discountAmount > 0 ? `<div><span>Discount</span><span>-${formatMoney(order.discountAmount, currency)}</span></div>` : ""}
    ${order.shippingFee > 0 ? `<div><span>Shipping</span><span>${formatMoney(order.shippingFee, currency)}</span></div>` : ""}
    ${order.taxAmount > 0 ? `<div><span>Tax</span><span>${formatMoney(order.taxAmount, currency)}</span></div>` : ""}
    <div class="grand"><span>Grand Total</span><span>${formatMoney(order.grandTotal, currency)}</span></div>
    <div><span>Paid</span><span>${formatMoney(order.paidAmount, currency)}</span></div>
    ${order.dueAmount > 0 ? `<div><span>Due</span><span>${formatMoney(order.dueAmount, currency)}</span></div>` : ""}
  </div>
  ${order.note ? `<p class="muted" style="margin-top:24px">Note: ${esc(order.note)}</p>` : ""}
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=820,height=720");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function printOrderReceipt({
  order,
  items,
  orgName,
  branchName,
  currency,
  warrantyLabels,
}: {
  order: OrderRow;
  items: readonly OrderItemRow[];
  orgName: string;
  branchName: string;
  currency: string;
  warrantyLabels?: ReadonlyMap<number, string>;
}) {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const rowsHtml = items
    .map((it) => {
      const wLabel = warrantyLabels?.get(it.id);
      return `
      <tr>
        <td style="padding:3px 0;">
          <div>${esc(it.productName)}</div>
          <div style="font-size:10px;color:#555;">${formatQty(it.quantity)} × ${formatMoney(it.unitPrice, currency)}</div>
          ${it.serialNumbers.length > 0 ? `<div style="font-size:9px;color:#444;">SN: ${esc(it.serialNumbers.join(", "))}</div>` : ""}
          ${it.note ? `<div style="font-size:9px;color:#555;">${esc(it.note)}</div>` : ""}
          ${wLabel ? `<div style="font-size:9px;color:#333;">${esc(wLabel)}</div>` : ""}
        </td>
        <td style="text-align:right;vertical-align:top;padding:3px 0;white-space:nowrap;">${formatMoney(it.lineTotal, currency)}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${esc(order.orderNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; width: 72mm; margin: 0 auto; color: #111; font-size: 11px; }
    .center { text-align: center; }
    .dashed { border-top: 1px dashed #333; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .bold { font-weight: 700; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:14px;font-weight:700;">${esc(orgName)}</div>
    <div style="font-size:10px;">${esc(branchName)}</div>
  </div>
  <div class="dashed"></div>
  <div class="row"><span>Receipt</span><span>${esc(order.orderNumber)}</span></div>
  <div class="row"><span>Date</span><span>${esc(formatDateTime(order.createdAt))}</span></div>
  <div class="row"><span>Customer</span><span>${esc(order.customerName)}</span></div>
  <div class="dashed"></div>
  <table>${rowsHtml}</table>
  <div class="dashed"></div>
  <div class="row"><span>Subtotal</span><span>${formatMoney(order.subtotal, currency)}</span></div>
  ${order.discountAmount > 0 ? `<div class="row"><span>Discount</span><span>-${formatMoney(order.discountAmount, currency)}</span></div>` : ""}
  ${order.shippingFee > 0 ? `<div class="row"><span>Shipping</span><span>${formatMoney(order.shippingFee, currency)}</span></div>` : ""}
  ${order.taxAmount > 0 ? `<div class="row"><span>Tax</span><span>${formatMoney(order.taxAmount, currency)}</span></div>` : ""}
  <div class="row bold" style="font-size:13px;margin-top:4px;"><span>TOTAL</span><span>${formatMoney(order.grandTotal, currency)}</span></div>
  <div class="row"><span>Paid (${esc(ORDER_PAYMENT_METHOD_LABELS[order.paymentMethod])})</span><span>${formatMoney(order.paidAmount, currency)}</span></div>
  ${order.dueAmount > 0.01 ? `<div class="row bold"><span>Due</span><span>${formatMoney(order.dueAmount, currency)}</span></div>` : ""}
  <div class="dashed"></div>
  <div class="center" style="font-size:10px;margin-top:6px;">Thank you for your purchase!</div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=360,height=640");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}
