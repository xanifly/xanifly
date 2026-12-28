import { extractRelationId } from "xanos";
import type {
  CustomerLedgerType,
  CustomerPaymentMethod,
  CustomerReferenceType,
  CustomerStatus,
  CustomerType,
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

export type CustomerRow = {
  id: number;
  branchId: number | null;
  code: string | null;
  name: string;
  avatar: string | null;
  phone: string | null;
  email: string | null;
  company: string | null;
  taxId: string | null;
  customerType: CustomerType;
  address: string | null;
  city: string | null;
  creditLimit: number;
  dueBalance: number;
  loyaltyPoints: number;
  totalSpent: number;
  ordersCount: number;
  lastOrderAt: string | null;
  tags: string[];
  note: string | null;
  status: CustomerStatus;
  createdAt: string | null;
};

export type CustomerLedgerRow = {
  id: number;
  branchId: number | null;
  customerId: number;
  type: CustomerLedgerType;
  amount: number;
  dueBefore: number;
  dueAfter: number;
  pointsBefore: number;
  pointsAfter: number;
  paymentMethod: CustomerPaymentMethod;
  referenceType: CustomerReferenceType;
  referenceId: number | null;
  referenceCode: string | null;
  note: string | null;
  createdById: number | null;
  createdAt: string | null;
};

export const CUSTOMER_TYPE_META: Record<
  CustomerType,
  { label: string; variant: "secondary" | "outline" | "default" }
> = {
  retail: { label: "Retail", variant: "secondary" },
  wholesale: { label: "Wholesale", variant: "outline" },
  vip: { label: "VIP", variant: "default" },
  member: { label: "Member", variant: "secondary" },
  student: { label: "Student", variant: "outline" },
};

export const CUSTOMER_STATUS_META: Record<
  CustomerStatus,
  { label: string; variant: "success" | "destructive" | "secondary" }
> = {
  active: { label: "Active", variant: "success" },
  blocked: { label: "Blocked", variant: "destructive" },
  inactive: { label: "Inactive", variant: "secondary" },
};

export const CUSTOMER_LEDGER_META: Record<
  CustomerLedgerType,
  {
    label: string;
    variant: "success" | "warning" | "destructive" | "secondary" | "outline";
    isPoints?: boolean;
  }
> = {
  payment_received: { label: "Payment Received", variant: "success" },
  sale_due: { label: "Due Added", variant: "destructive" },
  store_credit: { label: "Store Credit", variant: "success" },
  credit_used: { label: "Credit Used", variant: "warning" },
  points_earned: { label: "Points Earned", variant: "secondary", isPoints: true },
  points_redeemed: {
    label: "Points Redeemed",
    variant: "outline",
    isPoints: true,
  },
  adjustment: { label: "Adjustment", variant: "secondary" },
};

export const PAYMENT_METHOD_LABELS: Record<CustomerPaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  bank: "Bank Transfer",
  mobile_banking: "Mobile Banking",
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

function parseJsonArray<T = string>(raw: unknown): T[] {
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

export function generateCustomerCode(): string {
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `CUS-${num}`;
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

export function mapCustomerRow(rawInput: any): CustomerRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const bId = raw.branch ? extractRelationId(raw.branch) : 0;
  return {
    id: Number(raw.id),
    branchId: bId > 0 ? bId : null,
    code: raw.code ? String(raw.code) : null,
    name: String(raw.name ?? ""),
    avatar: raw.avatar ? String(raw.avatar) : null,
    phone: raw.phone ? String(raw.phone) : null,
    email: raw.email ? String(raw.email) : null,
    company: raw.company ? String(raw.company) : null,
    taxId: raw.taxId ? String(raw.taxId) : null,
    customerType:
      raw.customerType === "wholesale" ||
      raw.customerType === "vip" ||
      raw.customerType === "member" ||
      raw.customerType === "student"
        ? raw.customerType
        : "retail",
    address: raw.address ? String(raw.address) : null,
    city: raw.city ? String(raw.city) : null,
    creditLimit: Number(raw.creditLimit ?? 0),
    dueBalance: Number(raw.dueBalance ?? 0),
    loyaltyPoints: Number(raw.loyaltyPoints ?? 0),
    totalSpent: Number(raw.totalSpent ?? 0),
    ordersCount: Number(raw.ordersCount ?? 0),
    lastOrderAt: raw.lastOrderAt ? String(raw.lastOrderAt) : null,
    tags: parseJsonArray<string>(raw.tags),
    note: raw.note ? String(raw.note) : null,
    status:
      raw.status === "blocked" || raw.status === "inactive"
        ? raw.status
        : "active",
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}

export function computeCreditStatus(
  dueBalance: number,
  creditLimit: number,
): "ok" | "near_limit" | "over_limit" {
  if (creditLimit <= 0 || dueBalance <= 0) return "ok";
  if (dueBalance >= creditLimit) return "over_limit";
  if (dueBalance >= creditLimit * 0.8) return "near_limit";
  return "ok";
}

export function normalizeBdOrIntlPhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("0") && digits.length === 11) {
    return `88${digits}`;
  }
  return digits.replace(/[^\d]/g, "");
}

export function buildWhatsAppDueUrl({
  phone,
  customerName,
  dueAmount,
  orgName,
  currency,
}: {
  phone: string;
  customerName: string;
  dueAmount: number;
  orgName: string;
  currency: string;
}): string {
  const target = normalizeBdOrIntlPhone(phone);
  const amountStr = formatMoney(Math.max(0, dueAmount), currency);
  const message =
    dueAmount > 0
      ? `Assalamu Alaikum ${customerName}, this is a gentle reminder from ${orgName} regarding your pending due balance of ${amountStr}. Please let us know when you would like to settle it. Thank you!`
      : `Assalamu Alaikum ${customerName}, thank you for shopping with ${orgName}!`;
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function printCustomerStatement({
  orgName,
  currency,
  customer,
  entries,
}: {
  orgName: string;
  currency: string;
  customer: CustomerRow;
  entries: readonly CustomerLedgerRow[];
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
      ? `<tr><td colspan="5" style="text-align:center;color:#666;padding:24px;">No ledger transactions recorded yet.</td></tr>`
      : entries
          .map((e) => {
            const meta = CUSTOMER_LEDGER_META[e.type];
            const amt = meta.isPoints
              ? `${e.amount} pts`
              : formatMoney(e.amount, currency);
            const bal = meta.isPoints
              ? `${e.pointsAfter} pts`
              : e.dueAfter < 0
                ? `Credit ${formatMoney(Math.abs(e.dueAfter), currency)}`
                : `Due ${formatMoney(e.dueAfter, currency)}`;
            return `<tr>
              <td>${escapeHtml(formatDateTime(e.createdAt))}</td>
              <td><strong>${escapeHtml(meta.label)}</strong>${e.referenceCode ? `<div class="sub">${escapeHtml(e.referenceCode)}</div>` : ""}</td>
              <td>${escapeHtml(PAYMENT_METHOD_LABELS[e.paymentMethod])}${e.note ? `<div class="sub">${escapeHtml(e.note)}</div>` : ""}</td>
              <td class="num">${escapeHtml(amt)}</td>
              <td class="num">${escapeHtml(bal)}</td>
            </tr>`;
          })
          .join("");

  const balanceLabel =
    customer.dueBalance > 0
      ? `Due ${formatMoney(customer.dueBalance, currency)}`
      : customer.dueBalance < 0
        ? `Store Credit ${formatMoney(Math.abs(customer.dueBalance), currency)}`
        : formatMoney(0, currency);

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Customer Statement — ${escapeHtml(customer.name)}</title>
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
      <h1>Account Statement</h1>
      <div class="meta">${escapeHtml(orgName)}</div>
    </div>
    <div class="meta">Generated ${escapeHtml(printedAt)}</div>
  </div>
  <div class="summary">
    <div><strong>Customer:</strong> ${escapeHtml(customer.name)}${customer.code ? ` (${escapeHtml(customer.code)})` : ""}</div>
    ${customer.phone ? `<div><strong>Phone:</strong> ${escapeHtml(customer.phone)}</div>` : ""}
    <div><strong>Current Balance:</strong> ${escapeHtml(balanceLabel)}</div>
    <div><strong>Loyalty Points:</strong> ${customer.loyaltyPoints} pts</div>
    <div><strong>Total Spent:</strong> ${escapeHtml(formatMoney(customer.totalSpent, currency))}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Transaction</th>
        <th>Method &amp; Note</th>
        <th class="num">Amount</th>
        <th class="num">Balance After</th>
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

export function mapCustomerLedgerRow(rawInput: any): CustomerLedgerRow {
  const raw = unwrapMutationRow(rawInput) ?? {};
  const bId = raw.branch ? extractRelationId(raw.branch) : 0;
  const createdById = raw.createdBy ? extractRelationId(raw.createdBy) : 0;
  return {
    id: Number(raw.id),
    branchId: bId > 0 ? bId : null,
    customerId: extractRelationId(raw.customer),
    type: (raw.type ?? "payment_received") as CustomerLedgerType,
    amount: Number(raw.amount ?? 0),
    dueBefore: Number(raw.dueBefore ?? 0),
    dueAfter: Number(raw.dueAfter ?? 0),
    pointsBefore: Number(raw.pointsBefore ?? 0),
    pointsAfter: Number(raw.pointsAfter ?? 0),
    paymentMethod: (raw.paymentMethod ?? "cash") as CustomerPaymentMethod,
    referenceType: (raw.referenceType ?? "manual") as CustomerReferenceType,
    referenceId:
      raw.referenceId !== null && raw.referenceId !== undefined
        ? Number(raw.referenceId)
        : null,
    referenceCode: raw.referenceCode ? String(raw.referenceCode) : null,
    note: raw.note ? String(raw.note) : null,
    createdById: createdById > 0 ? createdById : null,
    createdAt: raw.createdAt ? String(raw.createdAt) : null,
  };
}
