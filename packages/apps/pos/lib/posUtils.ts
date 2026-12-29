import { extractRelationId } from "xanos";
import type {
  PosDiscountType,
  PosPaymentEntry,
  PosPaymentMethod,
  PosSaleStatus,
  PosShiftStatus,
} from "../db";

export type PosCatalogItem = {
  productId: number;
  variantId: number;
  productName: string;
  variantTitle: string;
  hasVariants: boolean;
  productType: "physical" | "digital" | "service";
  trackInventory: boolean;
  categoryId: number | null;
  categoryName: string | null;
  unitShortName: string;
  allowDecimal: boolean;
  sku: string | null;
  barcode: string | null;
  thumbnail: string | null;
  sellingPrice: number;
  regularPrice: number | null;
  costPrice: number;
  taxRate: number;
  warrantyDays?: number;
  warrantyType?: "none" | "brand" | "replacement" | "service";
  availableStock: number;
  reorderPoint: number;
};

export type PosCustomerOption = {
  id: number;
  name: string;
  phone: string | null;
  code: string | null;
  customerType: "retail" | "wholesale" | "vip";
  dueBalance: number;
  creditLimit: number;
  loyaltyPoints: number;
  status: "active" | "blocked" | "inactive";
};

export type PosCartLine = {
  key: string;
  item: PosCatalogItem;
  quantity: number;
};

export type PosShiftRow = {
  id: number;
  branchId: number;
  shiftNumber: string;
  status: PosShiftStatus;
  openingCash: number;
  expectedCash: number;
  countedCash: number | null;
  cashVariance: number | null;
  totalSales: number;
  cashSales: number;
  cardSales: number;
  mobileSales: number;
  dueSales: number;
  salesCount: number;
  note: string | null;
  openedById: number | null;
  closedById: number | null;
  openedAt: string | null;
  closedAt: string | null;
};

export type PosSaleRow = {
  id: number;
  branchId: number;
  shiftId: number | null;
  customerId: number | null;
  receiptNumber: string;
  customerName: string;
  customerPhone: string | null;
  subtotal: number;
  discountType: PosDiscountType;
  discountValue: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  changeAmount: number;
  paymentMethod: PosPaymentMethod;
  payments: PosPaymentEntry[];
  itemsCount: number;
  status: PosSaleStatus;
  note: string | null;
  cashierId: number | null;
  createdAt: string | null;
};

export type PosSaleItemRow = {
  id: number;
  saleId: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  variantTitle: string;
  sku: string | null;
  unitShortName: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  taxRate: number;
  lineTotal: number;
};

export const POS_PAYMENT_LABELS: Record<PosPaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  mobile_banking: "Mobile Banking",
  split: "Split Payment",
  due: "Due / Credit",
};

export const POS_SALE_STATUS_META: Record<
  PosSaleStatus,
  { label: string; variant: "success" | "destructive" }
> = {
  completed: { label: "Completed", variant: "success" },
  refunded: { label: "Refunded", variant: "destructive" },
};

export function unwrapMutationRow<T = Record<string, any>>(
  result: unknown,
): T | null {
  if (Array.isArray(result)) {
    return (result[0] as T | undefined) ?? null;
  }
  if (result && typeof result === "object") {
    return result as T;
  }
  return null;
}

function parseJsonArray<T = any>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `POS-${y}${m}${d}-${rand}`;
}

export function generateShiftNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `SHF-${y}${m}${d}-${rand}`;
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

export function formatQty(value: number, allowDecimal = false): string {
  const num = Number.isFinite(value) ? value : 0;
  if (!allowDecimal && Number.isInteger(num)) {
    return String(num);
  }
  return Number(num.toFixed(3)).toString();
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

export function matchesCatalogSearch(
  item: PosCatalogItem,
  query: string,
): boolean {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = [
    item.productName,
    item.variantTitle,
    item.sku ?? "",
    item.barcode ?? "",
    item.categoryName ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}

export function mapShiftRow(rawInput: any): PosShiftRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const openedById = raw.openedBy ? extractRelationId(raw.openedBy) : 0;
  const closedById = raw.closedBy ? extractRelationId(raw.closedBy) : 0;
  return {
    id: Number(raw.id),
    branchId: extractRelationId(raw.branch),
    shiftNumber: String(raw.shiftNumber ?? ""),
    status: raw.status === "closed" ? "closed" : "open",
    openingCash: Number(raw.openingCash ?? 0),
    expectedCash: Number(raw.expectedCash ?? 0),
    countedCash:
      raw.countedCash !== null && raw.countedCash !== undefined
        ? Number(raw.countedCash)
        : null,
    cashVariance:
      raw.cashVariance !== null && raw.cashVariance !== undefined
        ? Number(raw.cashVariance)
        : null,
    totalSales: Number(raw.totalSales ?? 0),
    cashSales: Number(raw.cashSales ?? 0),
    cardSales: Number(raw.cardSales ?? 0),
    mobileSales: Number(raw.mobileSales ?? 0),
    dueSales: Number(raw.dueSales ?? 0),
    salesCount: Number(raw.salesCount ?? 0),
    note: raw.note ? String(raw.note) : null,
    openedById: openedById > 0 ? openedById : null,
    closedById: closedById > 0 ? closedById : null,
    openedAt: raw.openedAt ? String(raw.openedAt) : null,
    closedAt: raw.closedAt ? String(raw.closedAt) : null,
  };
}

export function mapSaleRow(rawInput: any): PosSaleRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const customerId = raw.customer ? extractRelationId(raw.customer) : 0;
  const cashierId = raw.createdBy
    ? extractRelationId(raw.createdBy)
    : raw.cashier
      ? extractRelationId(raw.cashier)
      : 0;
  const isRefunded =
    raw.status === "returned" ||
    raw.status === "refunded" ||
    raw.paymentStatus === "refunded";
  return {
    id: Number(raw.id),
    branchId: extractRelationId(raw.branch),
    shiftId: null,
    customerId: customerId > 0 ? customerId : null,
    receiptNumber: String(raw.orderNumber ?? raw.receiptNumber ?? ""),
    customerName: String(raw.customerName ?? "Walk-in Customer"),
    customerPhone: raw.customerPhone ? String(raw.customerPhone) : null,
    subtotal: Number(raw.subtotal ?? 0),
    discountType: "flat",
    discountValue: Number(raw.discountAmount ?? 0),
    discountAmount: Number(raw.discountAmount ?? 0),
    taxAmount: Number(raw.taxAmount ?? 0),
    grandTotal: Number(raw.grandTotal ?? 0),
    paidAmount: Number(raw.paidAmount ?? 0),
    dueAmount: Number(raw.dueAmount ?? 0),
    changeAmount: Number(raw.changeAmount ?? 0),
    paymentMethod: (raw.paymentMethod ?? "cash") as PosPaymentMethod,
    payments: parseJsonArray<PosPaymentEntry>(raw.payments),
    itemsCount: Number(raw.itemsCount ?? 0),
    status: isRefunded ? "refunded" : "completed",
    note: raw.note ? String(raw.note) : null,
    cashierId: cashierId > 0 ? cashierId : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function mapSaleItemRow(rawInput: any): PosSaleItemRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const pId = raw.product ? extractRelationId(raw.product) : 0;
  const vId = raw.variant ? extractRelationId(raw.variant) : 0;
  return {
    id: Number(raw.id),
    saleId: raw.order ? extractRelationId(raw.order) : extractRelationId(raw.sale),
    productId: pId > 0 ? pId : null,
    variantId: vId > 0 ? vId : null,
    productName: String(raw.productName ?? ""),
    variantTitle: String(raw.variantTitle ?? "Default"),
    sku: raw.sku ? String(raw.sku) : null,
    unitShortName: String(raw.unitShortName ?? "pcs"),
    quantity: Number(raw.quantity ?? 0),
    unitPrice: Number(raw.unitPrice ?? 0),
    unitCost: Number(raw.unitCost ?? 0),
    taxRate: Number(raw.taxRate ?? 0),
    lineTotal: Number(raw.lineTotal ?? 0),
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Thermal-friendly 80mm receipt printer window. */
export function printPosReceipt({
  orgName,
  branchName,
  branchPhone,
  branchAddress,
  currency,
  sale,
  items,
  cashierName,
}: {
  orgName: string;
  branchName: string;
  branchPhone?: string | null;
  branchAddress?: string | null;
  currency: string;
  sale: PosSaleRow;
  items: readonly PosSaleItemRow[];
  cashierName?: string | null;
}): boolean {
  const win = window.open("", "_blank", "width=420,height=680");
  if (!win) return false;

  const itemRows = items
    .map((it) => {
      const label =
        it.variantTitle && it.variantTitle !== "Default"
          ? `${it.productName} (${it.variantTitle})`
          : it.productName;
      return `<tr>
        <td>${escapeHtml(label)}<div class="sub">${it.quantity} ${escapeHtml(it.unitShortName)} × ${escapeHtml(formatMoney(it.unitPrice, currency))}</div></td>
        <td class="num">${escapeHtml(formatMoney(it.lineTotal, currency))}</td>
      </tr>`;
    })
    .join("");

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(sale.receiptNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; color: #111; width: 76mm; margin: 12px auto; font-size: 11px; line-height: 1.4; }
    .center { text-align: center; }
    h1 { font-size: 15px; margin: 0 0 2px; }
    .sub { color: #555; font-size: 10px; }
    .line { border-top: 1px dashed #666; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 3px 0; vertical-align: top; }
    td.num { text-align: right; white-space: nowrap; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    .grand { font-size: 13px; font-weight: 700; }
    @media print { body { width: 100%; margin: 0; } }
  </style>
</head>
<body>
  <div class="center">
    <h1>${escapeHtml(orgName)}</h1>
    <div>${escapeHtml(branchName)}</div>
    ${branchAddress ? `<div class="sub">${escapeHtml(branchAddress)}</div>` : ""}
    ${branchPhone ? `<div class="sub">Tel: ${escapeHtml(branchPhone)}</div>` : ""}
  </div>
  <div class="line"></div>
  <div class="row"><span>Receipt:</span><span><strong>${escapeHtml(sale.receiptNumber)}</strong></span></div>
  <div class="row"><span>Date:</span><span>${escapeHtml(formatDateTime(sale.createdAt))}</span></div>
  <div class="row"><span>Customer:</span><span>${escapeHtml(sale.customerName)}</span></div>
  ${cashierName ? `<div class="row"><span>Cashier:</span><span>${escapeHtml(cashierName)}</span></div>` : ""}
  ${sale.status === "refunded" ? `<div class="center" style="margin-top:4px;font-weight:700;">*** REFUNDED ***</div>` : ""}
  <div class="line"></div>
  <table>${itemRows}</table>
  <div class="line"></div>
  <div class="row"><span>Subtotal</span><span>${escapeHtml(formatMoney(sale.subtotal, currency))}</span></div>
  ${sale.discountAmount > 0 ? `<div class="row"><span>Discount</span><span>-${escapeHtml(formatMoney(sale.discountAmount, currency))}</span></div>` : ""}
  ${sale.taxAmount > 0 ? `<div class="row"><span>Tax / VAT</span><span>+${escapeHtml(formatMoney(sale.taxAmount, currency))}</span></div>` : ""}
  <div class="line"></div>
  <div class="row grand"><span>TOTAL</span><span>${escapeHtml(formatMoney(sale.grandTotal, currency))}</span></div>
  <div class="row"><span>Method</span><span>${escapeHtml(POS_PAYMENT_LABELS[sale.paymentMethod])}</span></div>
  <div class="row"><span>Paid</span><span>${escapeHtml(formatMoney(sale.paidAmount, currency))}</span></div>
  ${sale.changeAmount > 0 ? `<div class="row"><span>Change</span><span>${escapeHtml(formatMoney(sale.changeAmount, currency))}</span></div>` : ""}
  ${sale.dueAmount > 0 ? `<div class="row"><span><strong>Due</strong></span><span><strong>${escapeHtml(formatMoney(sale.dueAmount, currency))}</strong></span></div>` : ""}
  <div class="line"></div>
  <div class="center sub" style="margin-top:6px;">Thank you for shopping with us!</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
  return true;
}
