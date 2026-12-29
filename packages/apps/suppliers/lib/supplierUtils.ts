import { extractRelationId } from "xanos";
import type {
  SupplierLedgerType,
  SupplierPaymentMethod,
  SupplierPaymentTerms,
  SupplierStatus,
} from "../db";

export type BranchOption = {
  id: number;
  name: string;
  isMain: boolean;
};

export type UserSummary = {
  id: number;
  name: string;
  email: string;
};

export type SupplierRow = {
  id: number;
  code: string | null;
  name: string;
  logo: string | null;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  taxId: string | null;
  address: string | null;
  city: string | null;
  paymentTerms: SupplierPaymentTerms;
  leadTimeDays: number;
  payableBalance: number;
  totalPurchased: number;
  totalPaid: number;
  lastPurchaseAt: string | null;
  bankDetails: string | null;
  note: string | null;
  status: SupplierStatus;
  createdAt: string | null;
};

export type SupplierLedgerRow = {
  id: number;
  branchId: number | null;
  supplierId: number;
  type: SupplierLedgerType;
  amount: number;
  payableBefore: number;
  payableAfter: number;
  paymentMethod: SupplierPaymentMethod;
  referenceCode: string | null;
  note: string | null;
  createdById: number | null;
  createdAt: string | null;
};

export const PAYMENT_TERMS_LABELS: Record<SupplierPaymentTerms, string> = {
  due_on_receipt: "Due on Receipt",
  net_7: "Net 7 Days",
  net_15: "Net 15 Days",
  net_30: "Net 30 Days",
  net_60: "Net 60 Days",
  prepaid: "Prepaid",
};

export const SUPPLIER_STATUS_META: Record<
  SupplierStatus,
  { label: string; variant: "success" | "secondary" }
> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
};

export const SUPPLIER_LEDGER_META: Record<
  SupplierLedgerType,
  {
    label: string;
    variant: "success" | "destructive" | "secondary" | "warning";
  }
> = {
  purchase_bill: { label: "Purchase Bill", variant: "warning" },
  payment_made: { label: "Payment Made", variant: "success" },
  credit_note: { label: "Credit Note", variant: "secondary" },
  adjustment: { label: "Adjustment", variant: "secondary" },
};

export const SUPPLIER_PAYMENT_METHOD_LABELS: Record<
  SupplierPaymentMethod,
  string
> = {
  cash: "Cash",
  bank: "Bank Transfer",
  mobile_banking: "Mobile Banking",
  cheque: "Cheque",
  adjustment: "Adjustment",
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

export function generateSupplierCode(): string {
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `SUP-${num}`;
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

export function mapBranchOption(raw: any): BranchOption {
  return {
    id: Number(raw.id),
    name: String(raw.name ?? "Main Branch"),
    isMain: Boolean(raw.isMain),
  };
}

export function mapSupplierRow(rawInput: any): SupplierRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  return {
    id: Number(raw.id),
    code: raw.code ? String(raw.code) : null,
    name: String(raw.name ?? ""),
    logo: typeof raw.logo === "string" && raw.logo ? raw.logo : null,
    contactPerson: raw.contactPerson ? String(raw.contactPerson) : null,
    phone: raw.phone ? String(raw.phone) : null,
    email: raw.email ? String(raw.email) : null,
    website: raw.website ? String(raw.website) : null,
    taxId: raw.taxId ? String(raw.taxId) : null,
    address: raw.address ? String(raw.address) : null,
    city: raw.city ? String(raw.city) : null,
    paymentTerms: (raw.paymentTerms ?? "due_on_receipt") as SupplierPaymentTerms,
    leadTimeDays: Number(raw.leadTimeDays ?? 3),
    payableBalance: Number(raw.payableBalance ?? 0),
    totalPurchased: Number(raw.totalPurchased ?? 0),
    totalPaid: Number(raw.totalPaid ?? 0),
    lastPurchaseAt: raw.lastPurchaseAt ? String(raw.lastPurchaseAt) : null,
    bankDetails: raw.bankDetails ? String(raw.bankDetails) : null,
    note: raw.note ? String(raw.note) : null,
    status: raw.status === "inactive" ? "inactive" : "active",
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function normalizeBdOrIntlPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("0") && digits.length === 11) {
    return `88${digits}`;
  }
  return digits.replace(/[^\d]/g, "");
}

export function buildWhatsAppSupplierUrl({
  phone,
  supplierName,
  payableAmount,
  orgName,
  currency,
}: {
  phone: string;
  supplierName: string;
  payableAmount: number;
  orgName: string;
  currency: string;
}): string {
  const target = normalizeBdOrIntlPhone(phone);
  const msg =
    payableAmount > 0
      ? `Assalamu Alaikum ${supplierName}, this is ${orgName}. We are following up on our current payable balance of ${formatMoney(payableAmount, currency)}. Please confirm the payment details. Thank you!`
      : `Assalamu Alaikum ${supplierName}, this is ${orgName}. We would like to discuss a new stock order.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function printSupplierStatement({
  orgName,
  currency,
  supplier,
  entries,
}: {
  orgName: string;
  currency: string;
  supplier: SupplierRow;
  entries: readonly SupplierLedgerRow[];
}): boolean {
  const win = window.open("", "_blank", "width=920,height=720");
  if (!win) return false;

  const printedAt = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const rowsHtml =
    entries.length === 0
      ? `<tr><td colspan="5" style="text-align:center;color:#666;padding:24px;">No bills or payments logged yet.</td></tr>`
      : entries
          .map((e) => {
            const meta = SUPPLIER_LEDGER_META[e.type];
            const bal =
              e.payableAfter < 0
                ? `Adv ${formatMoney(Math.abs(e.payableAfter), currency)}`
                : formatMoney(e.payableAfter, currency);
            return `<tr>
              <td>${escapeHtml(formatDateTime(e.createdAt))}</td>
              <td><strong>${escapeHtml(meta.label)}</strong>${e.referenceCode ? `<div class="sub">${escapeHtml(e.referenceCode)}</div>` : ""}</td>
              <td>${escapeHtml(SUPPLIER_PAYMENT_METHOD_LABELS[e.paymentMethod])}${e.note ? `<div class="sub">${escapeHtml(e.note)}</div>` : ""}</td>
              <td class="num">${escapeHtml(formatMoney(e.amount, currency))}</td>
              <td class="num">${escapeHtml(bal)}</td>
            </tr>`;
          })
          .join("");

  const balanceLabel =
    supplier.payableBalance > 0
      ? `Payable ${formatMoney(supplier.payableBalance, currency)}`
      : supplier.payableBalance < 0
        ? `Advance ${formatMoney(Math.abs(supplier.payableBalance), currency)}`
        : formatMoney(0, currency);

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Vendor Statement — ${escapeHtml(supplier.name)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; margin: 28px; font-size: 12px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
    h1 { margin: 0 0 4px; font-size: 18px; }
    .meta { color: #555; font-size: 12px; }
    .summary { display: flex; flex-wrap: wrap; gap: 24px; margin-bottom: 16px; padding: 10px 14px; background: #f5f5f5; border-radius: 6px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border-bottom: 1px solid #ddd; padding: 8px 6px; text-align: left; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #444; border-bottom: 1px solid #999; }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .sub { font-size: 11px; color: #666; margin-top: 2px; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <h1>Vendor Account Statement</h1>
      <div class="meta">${escapeHtml(orgName)}</div>
    </div>
    <div class="meta">Generated ${escapeHtml(printedAt)}</div>
  </div>
  <div class="summary">
    <div><strong>Supplier:</strong> ${escapeHtml(supplier.name)}${supplier.code ? ` (${escapeHtml(supplier.code)})` : ""}</div>
    ${supplier.phone ? `<div><strong>Phone:</strong> ${escapeHtml(supplier.phone)}</div>` : ""}
    <div><strong>Terms:</strong> ${escapeHtml(PAYMENT_TERMS_LABELS[supplier.paymentTerms])}</div>
    <div><strong>Current Balance:</strong> ${escapeHtml(balanceLabel)}</div>
    <div><strong>Total Purchased:</strong> ${escapeHtml(formatMoney(supplier.totalPurchased, currency))}</div>
    <div><strong>Total Paid:</strong> ${escapeHtml(formatMoney(supplier.totalPaid, currency))}</div>
  </div>
  ${supplier.bankDetails ? `<p class="meta"><strong>Bank / Payout:</strong> ${escapeHtml(supplier.bankDetails)}</p>` : ""}
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Transaction</th>
        <th>Method &amp; Note</th>
        <th class="num">Amount</th>
        <th class="num">Payable After</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
  return true;
}

export function mapSupplierLedgerRow(rawInput: any): SupplierLedgerRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const bId = raw.branch ? extractRelationId(raw.branch) : 0;
  const createdById = raw.createdBy ? extractRelationId(raw.createdBy) : 0;
  return {
    id: Number(raw.id),
    branchId: bId > 0 ? bId : null,
    supplierId: extractRelationId(raw.supplier),
    type: (raw.type ?? "payment_made") as SupplierLedgerType,
    amount: Number(raw.amount ?? 0),
    payableBefore: Number(raw.payableBefore ?? 0),
    payableAfter: Number(raw.payableAfter ?? 0),
    paymentMethod: (raw.paymentMethod ?? "bank") as SupplierPaymentMethod,
    referenceCode: raw.referenceCode ? String(raw.referenceCode) : null,
    note: raw.note ? String(raw.note) : null,
    createdById: createdById > 0 ? createdById : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}
