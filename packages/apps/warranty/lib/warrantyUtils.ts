import type { WarrantyDirection, WarrantyStatus } from "../db";

export const WARRANTY_DURATION_PRESETS = [7, 10, 15, 30, 45, 60] as const;

export const WARRANTY_DIRECTION_META: Record<
  WarrantyDirection,
  { label: string; shortLabel: string; className: string }
> = {
  customer_claim: {
    label: "Customer Claim",
    shortLabel: "Customer",
    className:
      "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  },
  supplier_send: {
    label: "Sent to Supplier",
    shortLabel: "Supplier",
    className:
      "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-400",
  },
};

export const WARRANTY_STATUS_META: Record<
  WarrantyStatus,
  { label: string; className: string; isClosed: boolean }
> = {
  received: {
    label: "Received",
    className:
      "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
    isClosed: false,
  },
  sent_to_supplier: {
    label: "With Supplier",
    className:
      "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400",
    isClosed: false,
  },
  in_service: {
    label: "In Service",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    isClosed: false,
  },
  repaired: {
    label: "Repaired",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    isClosed: false,
  },
  replaced: {
    label: "Replaced",
    className:
      "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400",
    isClosed: false,
  },
  rejected: {
    label: "Rejected",
    className:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
    isClosed: true,
  },
  delivered: {
    label: "Returned / Delivered",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    isClosed: true,
  },
  cancelled: {
    label: "Cancelled",
    className:
      "border-muted-foreground/30 bg-muted text-muted-foreground",
    isClosed: true,
  },
};

export const WARRANTY_STATUS_ORDER: WarrantyStatus[] = [
  "received",
  "sent_to_supplier",
  "in_service",
  "repaired",
  "replaced",
  "delivered",
  "rejected",
  "cancelled",
];

export function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayYmd();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function diffDaysFromToday(ymd: string): number {
  const target = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  const today = new Date(`${getTodayYmd()}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isWarrantyClosed(status: WarrantyStatus): boolean {
  return Boolean(WARRANTY_STATUS_META[status]?.isClosed);
}

export function isWarrantyOverdue(
  expectedReturnDate: string,
  status: WarrantyStatus,
): boolean {
  if (isWarrantyClosed(status)) return false;
  if (!expectedReturnDate) return false;
  return diffDaysFromToday(expectedReturnDate) < 0;
}

export function generateWarrantyClaimNo(): string {
  const d = getTodayYmd().replace(/-/g, "");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `WRN-${d}-${rand}`;
}

export function formatShortDate(ymd?: string | null): string {
  if (!ymd) return "—";
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatWarrantyDuration(
  value: number,
  unit: "days" | "months" | "years",
): string {
  const n = Math.max(0, Math.round(Number(value) || 0));
  if (n <= 0) return "—";
  if (unit === "years") return `${n} ${n === 1 ? "Year" : "Years"}`;
  if (unit === "months") return `${n} ${n === 1 ? "Month" : "Months"}`;
  return `${n} ${n === 1 ? "Day" : "Days"}`;
}

export function computeWarrantyExpiry(
  startYmd: string,
  value: number,
  unit: "days" | "months" | "years",
): string {
  const d = new Date(`${startYmd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayYmd();
  const n = Math.max(0, Math.round(Number(value) || 0));
  if (unit === "years") d.setFullYear(d.getFullYear() + n);
  else if (unit === "months") d.setMonth(d.getMonth() + n);
  else d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
