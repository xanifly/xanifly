import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import { BranchModel, UserModel } from "xanos/db";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import { OrderItemModel, OrderModel } from "@xanos/orders/db";
import { productsPermission } from "@xanos/products/permission";
import {
  Badge,
  Button,
  Card,
  CardContent,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "xanos/ui";
import { PosShiftModel, type PosPaymentMethod } from "../../db";
import {
  POS_PAYMENT_LABELS,
  formatDateTime,
  formatMoney,
  mapShiftRow,
} from "../../lib/posUtils";

type PosReportTab = "daily" | "payment" | "cashier" | "shifts";
type GroupMode = "daily" | "weekly" | "monthly";

function toLocalYmd(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetweenYmd(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const a = new Date(y1 || 2026, (m1 || 1) - 1, d1 || 1).getTime();
  const b = new Date(y2 || 2026, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function getBucketKeyAndLabel(
  ymd: string,
  mode: GroupMode,
): { key: string; label: string } {
  if (mode === "daily") return { key: ymd, label: ymd };
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  if (mode === "monthly") {
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const label = dt.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    return { key, label };
  }
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  return {
    key: toLocalYmd(dt),
    label: `Week of ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
  };
}

function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PosReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency || "BDT";
  const canViewCost = productsPermission.has("view_cost");

  const isOwner = Boolean(workspace?.org.isOwner);
  const allowedBranches = useMemo(
    () =>
      isOwner
        ? (workspace?.branches ?? [])
        : (workspace?.branches ?? []).filter((b) => b.id === activeBranchId),
    [isOwner, workspace?.branches, activeBranchId],
  );
  const allowedBranchIds = useMemo(
    () => (isOwner ? undefined : allowedBranches.map((b) => b.id)),
    [isOwner, allowedBranches],
  );
  const canSwitchBranch = isOwner || allowedBranches.length > 1;

  const [branchFilter, setBranchFilter] = useState<string>(() =>
    isOwner ? "all" : activeBranchId ? String(activeBranchId) : "all",
  );
  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : activeBranchId
      ? String(activeBranchId)
      : "all";

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );
  const [tab, setTab] = useState<PosReportTab>("daily");

  const metaState = useSync(async () => {
    if (!orgId) return { branches: [], users: [] };
    const [branchesRaw, usersRaw] = await Promise.all([
      BranchModel.find({
        where: { organization: orgId },
        order: { id: "asc" },
      }),
      UserModel.find({
        select: { id: true, name: true },
        order: { id: "asc" },
      }),
    ]);
    return {
      branches: branchesRaw.map((b) => ({
        id: Number(b.id),
        name: String(b.name ?? "Branch"),
      })),
      users: usersRaw.map((u) => ({
        id: Number(u.id),
        name: String(u.name ?? "Cashier"),
      })),
    };
  }, [orgId]);

  const posOrdersState = useSync(async () => {
    if (!orgId) return [];
    const andClauses: Record<string, any>[] = [
      { organization: orgId },
      { source: "pos" },
    ];
    if (effectiveBranchFilter !== "all") {
      const bId = Number(effectiveBranchFilter);
      if (allowedBranchIds && !allowedBranchIds.includes(bId)) return [];
      andClauses.push({ branch: bId });
    } else if (allowedBranchIds) {
      if (allowedBranchIds.length === 0) return [];
      andClauses.push({ branch: { in: [...allowedBranchIds] } });
    }
    if (dateRange.from) {
      andClauses.push({
        createdAt: { gte: new Date(`${dateRange.from}T00:00:00.000`) },
      });
    }
    if (dateRange.to) {
      andClauses.push({
        createdAt: { lte: new Date(`${dateRange.to}T23:59:59.999`) },
      });
    }
    return OrderModel.find({
      where: { AND: andClauses },
      order: { id: "desc" },
    });
  }, [
    orgId,
    effectiveBranchFilter,
    allowedBranchIds,
    dateRange.from,
    dateRange.to,
  ]);

  const shiftsState = useSync(async () => {
    if (!orgId) return [];
    const andClauses: Record<string, any>[] = [{ organization: orgId }];
    if (effectiveBranchFilter !== "all") {
      const bId = Number(effectiveBranchFilter);
      if (allowedBranchIds && !allowedBranchIds.includes(bId)) return [];
      andClauses.push({ branch: bId });
    } else if (allowedBranchIds) {
      if (allowedBranchIds.length === 0) return [];
      andClauses.push({ branch: { in: [...allowedBranchIds] } });
    }
    if (dateRange.from) {
      andClauses.push({
        openedAt: { gte: new Date(`${dateRange.from}T00:00:00.000`) },
      });
    }
    if (dateRange.to) {
      andClauses.push({
        openedAt: { lte: new Date(`${dateRange.to}T23:59:59.999`) },
      });
    }
    const rows = await PosShiftModel.find({
      where: andClauses.length === 1 ? andClauses[0]! : { AND: andClauses },
      order: { id: "desc" },
    });
    return rows.map(mapShiftRow);
  }, [
    orgId,
    effectiveBranchFilter,
    allowedBranchIds,
    dateRange.from,
    dateRange.to,
  ]);

  const sales = posOrdersState.data ?? [];
  const shifts = shiftsState.data ?? [];
  const meta = metaState.data ?? { branches: [], users: [] };
  const selectableBranches = isOwner ? meta.branches : allowedBranches;

  const userNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const u of meta.users) map.set(u.id, u.name);
    return map;
  }, [meta.users]);

  const branchNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of meta.branches) map.set(b.id, b.name);
    return map;
  }, [meta.branches]);

  const activeSaleIds = useMemo(
    () =>
      sales
        .filter((s) => s.status !== "returned" && s.status !== "cancelled")
        .map((s) => Number(s.id)),
    [sales],
  );

  const itemsState = useSync(async () => {
    if (!orgId || activeSaleIds.length === 0 || !canViewCost) return [];
    const CHUNK = 500;
    const allItems: any[] = [];
    try {
      for (let i = 0; i < activeSaleIds.length; i += CHUNK) {
        const chunk = activeSaleIds.slice(i, i + CHUNK);
        const batch = await OrderItemModel.find({
          where: { organization: orgId, order: { in: chunk } },
          select: { order: true, quantity: true, unitCost: true },
        });
        allItems.push(...batch);
      }
      return allItems;
    } catch {
      return allItems;
    }
  }, [orgId, activeSaleIds, canViewCost]);

  const costBySaleId = useMemo(() => {
    const map = new Map<number, number>();
    for (const it of itemsState.data ?? []) {
      const oId = extractRelationId(it.order);
      if (!oId) continue;
      map.set(
        oId,
        (map.get(oId) ?? 0) +
          Number(it.quantity ?? 0) * Number(it.unitCost ?? 0),
      );
    }
    return map;
  }, [itemsState.data]);

  const groupMode: GroupMode = useMemo(() => {
    if (!dateRange.from && !dateRange.to) {
      if (sales.length === 0) return "monthly";
      const dates = sales
        .map((s) => toLocalYmd(s.createdAt))
        .filter(Boolean)
        .sort();
      const span =
        dates.length >= 2
          ? daysBetweenYmd(dates[0]!, dates[dates.length - 1]!)
          : 0;
      if (span > 90) return "monthly";
      if (span > 31) return "weekly";
      return "daily";
    }
    const today = toLocalYmd(new Date());
    const span = daysBetweenYmd(dateRange.from || today, dateRange.to || today);
    if (span > 90) return "monthly";
    if (span > 31) return "weekly";
    return "daily";
  }, [dateRange.from, dateRange.to, sales]);

  const periodHeader =
    groupMode === "monthly" ? "Month" : groupMode === "weekly" ? "Week" : "Date";
  const rangeLabel = formatDateRangeLabel(dateRange);
  const activeBranchLabel =
    effectiveBranchFilter === "all"
      ? "All Branches"
      : (branchNameMap.get(Number(effectiveBranchFilter)) ?? "Branch");

  // 1. Sales Summary
  const dailyRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        salesCount: number;
        subtotal: number;
        discount: number;
        tax: number;
        total: number;
        paid: number;
        due: number;
        cost: number;
        refunded: number;
      }
    >();
    for (const s of sales) {
      const ymd = toLocalYmd(s.createdAt);
      if (!ymd) continue;
      const { key, label } = getBucketKeyAndLabel(ymd, groupMode);
      const cur = map.get(key) ?? {
        key,
        label,
        salesCount: 0,
        subtotal: 0,
        discount: 0,
        tax: 0,
        total: 0,
        paid: 0,
        due: 0,
        cost: 0,
        refunded: 0,
      };
      if (s.status === "returned" || s.status === "cancelled") {
        cur.refunded += Number(s.grandTotal ?? 0);
      } else {
        cur.salesCount += 1;
        cur.subtotal += Number(s.subtotal ?? 0);
        cur.discount += Number(s.discountAmount ?? 0);
        cur.tax += Number(s.taxAmount ?? 0);
        cur.total += Number(s.grandTotal ?? 0);
        cur.paid += Number(s.paidAmount ?? 0);
        cur.due += Number(s.dueAmount ?? 0);
        cur.cost += costBySaleId.get(Number(s.id)) ?? 0;
      }
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key));
  }, [sales, costBySaleId, groupMode]);

  const dailyTotals = useMemo(
    () =>
      dailyRows.reduce(
        (acc, r) => ({
          salesCount: acc.salesCount + r.salesCount,
          subtotal: acc.subtotal + r.subtotal,
          discount: acc.discount + r.discount,
          tax: acc.tax + r.tax,
          total: acc.total + r.total,
          paid: acc.paid + r.paid,
          due: acc.due + r.due,
          cost: acc.cost + r.cost,
          refunded: acc.refunded + r.refunded,
        }),
        {
          salesCount: 0,
          subtotal: 0,
          discount: 0,
          tax: 0,
          total: 0,
          paid: 0,
          due: 0,
          cost: 0,
          refunded: 0,
        },
      ),
    [dailyRows],
  );

  // 2. By Payment Method
  const paymentRows = useMemo(() => {
    const map = new Map<
      string,
      { method: string; label: string; count: number; total: number; paid: number; due: number }
    >();
    for (const s of sales) {
      if (s.status === "returned" || s.status === "cancelled") continue;
      const m = String(s.paymentMethod ?? "cash");
      const label =
        POS_PAYMENT_LABELS[m as PosPaymentMethod] ??
        m.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      const cur = map.get(m) ?? { method: m, label, count: 0, total: 0, paid: 0, due: 0 };
      cur.count += 1;
      cur.total += Number(s.grandTotal ?? 0);
      cur.paid += Number(s.paidAmount ?? 0);
      cur.due += Number(s.dueAmount ?? 0);
      map.set(m, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [sales]);

  const paymentTotals = useMemo(
    () =>
      paymentRows.reduce(
        (acc, r) => ({
          count: acc.count + r.count,
          total: acc.total + r.total,
          paid: acc.paid + r.paid,
          due: acc.due + r.due,
        }),
        { count: 0, total: 0, paid: 0, due: 0 },
      ),
    [paymentRows],
  );

  // 3. By Cashier
  const cashierRows = useMemo(() => {
    const map = new Map<
      number,
      { name: string; count: number; total: number; refunded: number }
    >();
    for (const s of sales) {
      const uid = s.createdBy ? extractRelationId(s.createdBy) : 0;
      const name = uid ? (userNameMap.get(uid) ?? `User #${uid}`) : "Unknown";
      const cur = map.get(uid) ?? { name, count: 0, total: 0, refunded: 0 };
      if (s.status === "returned" || s.status === "cancelled") {
        cur.refunded += Number(s.grandTotal ?? 0);
      } else {
        cur.count += 1;
        cur.total += Number(s.grandTotal ?? 0);
      }
      map.set(uid, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [sales, userNameMap]);

  const cashierTotals = useMemo(
    () =>
      cashierRows.reduce(
        (acc, r) => ({
          count: acc.count + r.count,
          total: acc.total + r.total,
          refunded: acc.refunded + r.refunded,
        }),
        { count: 0, total: 0, refunded: 0 },
      ),
    [cashierRows],
  );

  // 4. Shifts totals
  const shiftTotals = useMemo(
    () =>
      shifts.reduce(
        (acc, s) => ({
          opening: acc.opening + s.openingCash,
          sales: acc.sales + s.totalSales,
          expected: acc.expected + s.expectedCash,
          counted: acc.counted + (s.countedCash ?? 0),
          variance: acc.variance + (s.cashVariance ?? 0),
        }),
        { opening: 0, sales: 0, expected: 0, counted: 0, variance: 0 },
      ),
    [shifts],
  );

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "daily") {
      downloadCsv(
        `pos-sales-summary-${stamp}.csv`,
        canViewCost
          ? ["Period", "Sales", "Subtotal", "Discount", "Tax", "Total", "Paid", "Due", "Cost", "Profit", "Margin %", "Refunded"]
          : ["Period", "Sales", "Subtotal", "Discount", "Tax", "Total", "Paid", "Due", "Refunded"],
        dailyRows.map((r) => {
          const net = r.subtotal - r.discount;
          const profit = net - r.cost;
          const margin = net > 0 ? (profit / net) * 100 : 0;
          return canViewCost
            ? [r.label, r.salesCount, r.subtotal.toFixed(2), r.discount.toFixed(2), r.tax.toFixed(2), r.total.toFixed(2), r.paid.toFixed(2), r.due.toFixed(2), r.cost.toFixed(2), profit.toFixed(2), margin.toFixed(1), r.refunded.toFixed(2)]
            : [r.label, r.salesCount, r.subtotal.toFixed(2), r.discount.toFixed(2), r.tax.toFixed(2), r.total.toFixed(2), r.paid.toFixed(2), r.due.toFixed(2), r.refunded.toFixed(2)];
        }),
      );
    } else if (tab === "payment") {
      downloadCsv(
        `pos-by-payment-${stamp}.csv`,
        ["Method", "Receipts", "Total", "Paid", "Due"],
        paymentRows.map((r) => [r.label, r.count, r.total.toFixed(2), r.paid.toFixed(2), r.due.toFixed(2)]),
      );
    } else if (tab === "cashier") {
      downloadCsv(
        `pos-by-cashier-${stamp}.csv`,
        ["Cashier", "Receipts", "Total Sales", "Refunded"],
        cashierRows.map((r) => [r.name, r.count, r.total.toFixed(2), r.refunded.toFixed(2)]),
      );
    } else {
      downloadCsv(
        `pos-shifts-${stamp}.csv`,
        ["Shift #", "Status", "Opened", "Opening Cash", "Total Sales", "Expected Cash", "Counted Cash", "Variance"],
        shifts.map((s) => [s.shiftNumber, s.status, s.openedAt ?? "", s.openingCash.toFixed(2), s.totalSales.toFixed(2), s.expectedCash.toFixed(2), s.countedCash?.toFixed(2) ?? "", s.cashVariance?.toFixed(2) ?? ""]),
      );
    }
  };

  const isLoading = posOrdersState.isLoading && sales.length === 0;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="POS Reports"
        description={`${activeBranchLabel} · ${rangeLabel} · Grouped ${groupMode}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canSwitchBranch && (
              <Select
                value={effectiveBranchFilter}
                onValueChange={(v) => v && setBranchFilter(v)}
              >
                <SelectTrigger size="sm" className="w-36 bg-card">
                  <SelectValue>{activeBranchLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {selectableBranches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <DateRangeFilter value={dateRange} onChange={setDateRange} />

            <Button
              size="sm"
              variant="outline"
              onClick={handleExport}
              responsiveIcon
              title="Export CSV"
              aria-label="Export CSV"
            >
              <Download data-icon="inline-start" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              responsiveIcon
              title="Print Report"
              aria-label="Print Report"
            >
              <Printer data-icon="inline-start" />
              <span className="hidden sm:inline">Print</span>
            </Button>
          </div>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as PosReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="daily">Sales Summary</TabsTrigger>
          <TabsTrigger value="payment">By Payment</TabsTrigger>
          <TabsTrigger value="cashier">By Cashier</TabsTrigger>
          <TabsTrigger value="shifts">Shifts</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="gap-0 overflow-hidden py-0">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-md" />
              ))}
            </div>
          ) : tab === "daily" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{periodHeader}</TableHead>
                    <TableHead className="text-right">Sales</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Tax</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Due</TableHead>
                    {canViewCost && (
                      <>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Profit</TableHead>
                        <TableHead className="text-right">Margin %</TableHead>
                      </>
                    )}
                    <TableHead className="text-right">Refunded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dailyRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 12 : 9}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No POS sales in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dailyRows.map((r) => {
                      const net = r.subtotal - r.discount;
                      const profit = net - r.cost;
                      const margin = net > 0 ? (profit / net) * 100 : 0;
                      return (
                        <TableRow key={r.key} className="font-mono text-xs">
                          <TableCell className="font-sans font-medium whitespace-nowrap">
                            {r.label}
                          </TableCell>
                          <TableCell className="text-right">{r.salesCount}</TableCell>
                          <TableCell className="text-right">
                            {formatMoney(r.subtotal, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.discount, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.tax, currency)}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatMoney(r.total, currency)}
                          </TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {formatMoney(r.paid, currency)}
                          </TableCell>
                          <TableCell className="text-right text-amber-600 dark:text-amber-400">
                            {formatMoney(r.due, currency)}
                          </TableCell>
                          {canViewCost && (
                            <>
                              <TableCell className="text-right text-muted-foreground">
                                {formatMoney(r.cost, currency)}
                              </TableCell>
                              <TableCell
                                className={`text-right font-medium ${
                                  profit < 0
                                    ? "text-destructive"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatMoney(profit, currency)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {margin.toFixed(1)}%
                              </TableCell>
                            </>
                          )}
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {formatMoney(r.refunded, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {dailyRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    {(() => {
                      const net = dailyTotals.subtotal - dailyTotals.discount;
                      const profit = net - dailyTotals.cost;
                      const margin = net > 0 ? (profit / net) * 100 : 0;
                      return (
                        <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                          <TableCell className="font-sans text-foreground">
                            Total
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {dailyTotals.salesCount}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatMoney(dailyTotals.subtotal, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(dailyTotals.discount, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(dailyTotals.tax, currency)}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatMoney(dailyTotals.total, currency)}
                          </TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {formatMoney(dailyTotals.paid, currency)}
                          </TableCell>
                          <TableCell className="text-right text-amber-600 dark:text-amber-400">
                            {formatMoney(dailyTotals.due, currency)}
                          </TableCell>
                          {canViewCost && (
                            <>
                              <TableCell className="text-right text-muted-foreground">
                                {formatMoney(dailyTotals.cost, currency)}
                              </TableCell>
                              <TableCell
                                className={`text-right ${
                                  profit < 0
                                    ? "text-destructive"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatMoney(profit, currency)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {margin.toFixed(1)}%
                              </TableCell>
                            </>
                          )}
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {formatMoney(dailyTotals.refunded, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })()}
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "payment" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment Method</TableHead>
                    <TableHead className="text-right">Receipts</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No POS payments in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paymentRows.map((r) => (
                      <TableRow key={r.method} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.label}
                        </TableCell>
                        <TableCell className="text-right">{r.count}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.total, currency)}
                        </TableCell>
                        <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                          {formatMoney(r.paid, currency)}
                        </TableCell>
                        <TableCell className="text-right text-amber-600 dark:text-amber-400">
                          {formatMoney(r.due, currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {paymentRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {paymentTotals.count}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(paymentTotals.total, currency)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                        {formatMoney(paymentTotals.paid, currency)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600 dark:text-amber-400">
                        {formatMoney(paymentTotals.due, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "cashier" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cashier</TableHead>
                    <TableHead className="text-right">Receipts</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Refunded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cashierRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No cashier activity in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    cashierRows.map((r) => (
                      <TableRow key={r.name} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.name}
                        </TableCell>
                        <TableCell className="text-right">{r.count}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.total, currency)}
                        </TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          {formatMoney(r.refunded, currency)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {cashierRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell className="font-sans text-foreground">
                        Total
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {cashierTotals.count}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(cashierTotals.total, currency)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600 dark:text-rose-400">
                        {formatMoney(cashierTotals.refunded, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Shift #</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Opened</TableHead>
                    <TableHead className="text-right">Opening Cash</TableHead>
                    <TableHead className="text-right">Total Sales</TableHead>
                    <TableHead className="text-right">Expected</TableHead>
                    <TableHead className="text-right">Counted</TableHead>
                    <TableHead className="text-right">Variance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shifts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No shifts in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    shifts.map((s) => (
                      <TableRow key={s.id} className="font-mono text-xs">
                        <TableCell className="font-medium">
                          {s.shiftNumber}
                        </TableCell>
                        <TableCell className="font-sans">
                          <Badge
                            variant={s.status === "open" ? "success" : "secondary"}
                            className="text-[11px] capitalize"
                          >
                            {s.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-sans text-muted-foreground whitespace-nowrap">
                          {formatDateTime(s.openedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatMoney(s.openingCash, currency)}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(s.totalSales, currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatMoney(s.expectedCash, currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          {s.countedCash !== null
                            ? formatMoney(s.countedCash, currency)
                            : "—"}
                        </TableCell>
                        <TableCell
                          className={`text-right font-medium ${
                            s.cashVariance !== null && s.cashVariance < 0
                              ? "text-destructive"
                              : s.cashVariance !== null && s.cashVariance > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                          }`}
                        >
                          {s.cashVariance !== null
                            ? formatMoney(s.cashVariance, currency)
                            : "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {shifts.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                      <TableCell colSpan={3} className="font-sans text-foreground">
                        Total ({shifts.length} shifts)
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(shiftTotals.opening, currency)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(shiftTotals.sales, currency)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(shiftTotals.expected, currency)}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatMoney(shiftTotals.counted, currency)}
                      </TableCell>
                      <TableCell
                        className={`text-right ${
                          shiftTotals.variance < 0
                            ? "text-destructive"
                            : shiftTotals.variance > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                        }`}
                      >
                        {formatMoney(shiftTotals.variance, currency)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
