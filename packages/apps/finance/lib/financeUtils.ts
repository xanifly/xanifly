import type {
  FinanceAccountType,
  FinanceCategoryType,
  FinanceTransactionType,
} from "../db";

export type FinanceAccountRow = {
  id: number;
  orgId: number;
  name: string;
  logo: string | null;
  type: FinanceAccountType;
  accountNumber: string | null;
  openingBalance: number;
  currentBalance: number;
  isDefault: boolean;
  note: string | null;
  status: "active" | "inactive";
  createdAt: string;
};

export type FinanceCategoryRow = {
  id: number;
  orgId: number;
  name: string;
  type: FinanceCategoryType;
  color: string | null;
  icon: string | null;
  status: "active" | "inactive";
  createdAt: string;
};

export type FinanceTransactionRow = {
  id: number;
  orgId: number;
  branchId: number;
  accountId: number;
  toAccountId: number | null;
  categoryId: number | null;
  type: FinanceTransactionType;
  sourceApp?: string | null;
  sourceId?: number | null;
  sourceRef?: string | null;
  paymentMethod?: string | null;
  amount: number;
  reference: string | null;
  note: string | null;
  occurredAt: string;
  createdBy: number | null;
  createdAt: string;
};

export const FINANCE_ACCOUNT_TYPE_META: Record<
  FinanceAccountType,
  { label: string; color: string }
> = {
  cash: { label: "Cash", color: "#10b981" },
  bank: { label: "Bank", color: "#3b82f6" },
  mfs: { label: "MFS (bKash/Nagad)", color: "#ec4899" },
};

export const FINANCE_TX_TYPE_META: Record<
  FinanceTransactionType,
  { label: string; badgeVariant: "default" | "secondary" | "destructive" | "outline" }
> = {
  income: { label: "Income", badgeVariant: "default" },
  expense: { label: "Expense", badgeVariant: "destructive" },
  transfer: { label: "Transfer", badgeVariant: "secondary" },
};

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Rent", color: "#f43f5e", icon: "home" },
  { name: "Salaries", color: "#8b5cf6", icon: "users" },
  { name: "Utilities & Internet", color: "#0ea5e9", icon: "zap" },
  { name: "Marketing & Ads", color: "#f97316", icon: "megaphone" },
  { name: "Courier & Delivery", color: "#eab308", icon: "truck" },
  { name: "Packaging", color: "#14b8a6", icon: "package" },
  { name: "Office Supplies", color: "#64748b", icon: "briefcase" },
  { name: "Other Expense", color: "#6b7280", icon: "tag" },
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  { name: "Other Income", color: "#10b981", icon: "wallet" },
  { name: "Commission", color: "#06b6d4", icon: "trending-up" },
  { name: "Refund / Rebate", color: "#22c55e", icon: "repeat" },
] as const;

export function formatMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(value: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const escape = (val: string | number) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
