import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import { productsPermission } from "@xanos/products/permission";
import {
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
import { OrderItemModel, type OrderSource } from "../../db";
import {
  EMPTY_ORDER_META,
  fetchOrderMeta,
  fetchOrdersInRange,
} from "../../lib/orderData";
import {
  ORDER_SOURCE_META,
  formatMoney,
  formatQty,
  getOrderSourceMeta,
  type OrderRow,
} from "../../lib/orderUtils";

type ReportTab = "daily" | "source" | "product" | "branch";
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
  if (mode === "daily") {
    return { key: ymd, label: ymd };
  }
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
  // weekly (Monday start)
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  const key = toLocalYmd(dt);
  const label = `Week of ${dt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  return { key, label };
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

export default function OrdersReportsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency || "BDT";
  const orgName = workspace?.org.name ?? "Store";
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
  const [tab, setTab] = useState<ReportTab>("daily");

  const metaState = useSync(
    () =>
      orgId ? fetchOrderMeta(orgId) : Promise.resolve(EMPTY_ORDER_META),
    [orgId],
  );

  const ordersState = useSync(
    () =>
      orgId
        ? fetchOrdersInRange({
            orgId,
            branchId:
              effectiveBranchFilter !== "all"
                ? Number(effectiveBranchFilter)
                : undefined,
            allowedBranchIds,
            from: dateRange.from || undefined,
            to: dateRange.to || undefined,
          })
        : Promise.resolve([] as OrderRow[]),
    [
      orgId,
      effectiveBranchFilter,
      allowedBranchIds,
      dateRange.from,
      dateRange.to,
    ],
  );

  const allOrders = ordersState.data ?? [];
  const meta = metaState.data ?? EMPTY_ORDER_META;
  const selectableBranches = isOwner ? meta.branches : allowedBranches;
  const branchNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of meta.branches) map.set(b.id, b.name);
    return map;
  }, [meta.branches]);

  const filteredOrders = useMemo(() => {
    if (!dateRange.from && !dateRange.to) return allOrders;
    return allOrders.filter((o) => {
      const ymd = toLocalYmd(o.createdAt);
      if (!ymd) return false;
      if (dateRange.from && ymd < dateRange.from) return false;
      if (dateRange.to && ymd > dateRange.to) return false;
      return true;
    });
  }, [allOrders, dateRange.from, dateRange.to]);

  const activeOrderIds = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== "cancelled" && o.status !== "returned")
        .map((o) => o.id),
    [filteredOrders],
  );

  const itemsState = useSync(async () => {
    if (!orgId || activeOrderIds.length === 0) return [];
    const CHUNK = 500;
    const allItems: any[] = [];
    try {
      for (let i = 0; i < activeOrderIds.length; i += CHUNK) {
        const chunk = activeOrderIds.slice(i, i + CHUNK);
        const batch = await OrderItemModel.find({
          where: { organization: orgId, order: { in: chunk } },
          select: {
            order: true,
            productName: true,
            unitShortName: true,
            quantity: true,
            unitCost: true,
            lineTotal: true,
          },
        });
        allItems.push(...batch);
      }
      return allItems;
    } catch {
      return allItems;
    }
  }, [orgId, activeOrderIds]);

  const costByOrderId = useMemo(() => {
    const map = new Map<number, number>();
    for (const it of itemsState.data ?? []) {
      const orderId = extractRelationId(it.order);
      if (!orderId) continue;
      const qty = Number(it.quantity ?? 0);
      const cost = qty * Number(it.unitCost ?? 0);
      map.set(orderId, (map.get(orderId) ?? 0) + cost);
    }
    return map;
  }, [itemsState.data]);

  const rangeLabel = formatDateRangeLabel(dateRange);
  const activeBranchLabel =
    effectiveBranchFilter === "all"
      ? "All Branches"
      : (branchNameMap.get(Number(effectiveBranchFilter)) ?? "Branch");

  // Auto-select grouping mode based on selected date range span
  const groupMode: GroupMode = useMemo(() => {
    if (!dateRange.from && !dateRange.to) {
      if (filteredOrders.length === 0) return "monthly";
      const dates = filteredOrders
        .map((o) => toLocalYmd(o.createdAt))
        .filter(Boolean)
        .sort();
      const span =
        dates.length >= 2 ? daysBetweenYmd(dates[0]!, dates[dates.length - 1]!) : 0;
      if (span > 90) return "monthly";
      if (span > 31) return "weekly";
      return "daily";
    }
    const today = toLocalYmd(new Date());
    const from = dateRange.from || today;
    const to = dateRange.to || today;
    const span = daysBetweenYmd(from, to);
    if (span > 90) return "monthly";
    if (span > 31) return "weekly";
    return "daily";
  }, [dateRange.from, dateRange.to, filteredOrders]);

  const periodHeader =
    groupMode === "monthly"
      ? "Month"
      : groupMode === "weekly"
        ? "Week"
        : "Date";

  // 1. Sales Summary (Daily / Weekly / Monthly auto-grouped)
  const dailyRows = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        label: string;
        orders: number;
        subtotal: number;
        discount: number;
        shipping: number;
        tax: number;
        total: number;
        paid: number;
        due: number;
        cost: number;
        cancelled: number;
      }
    >();
    for (const o of filteredOrders) {
      const ymd = toLocalYmd(o.createdAt);
      if (!ymd) continue;
      const { key, label } = getBucketKeyAndLabel(ymd, groupMode);
      const cur = map.get(key) ?? {
        date: key,
        label,
        orders: 0,
        subtotal: 0,
        discount: 0,
        shipping: 0,
        tax: 0,
        total: 0,
        paid: 0,
        due: 0,
        cost: 0,
        cancelled: 0,
      };
      if (o.status === "cancelled" || o.status === "returned") {
        cur.cancelled += o.grandTotal;
      } else {
        cur.orders += 1;
        cur.subtotal += o.subtotal;
        cur.discount += o.discountAmount;
        cur.shipping += o.shippingFee;
        cur.tax += o.taxAmount;
        cur.total += o.grandTotal;
        cur.paid += o.paidAmount;
        cur.due += o.dueAmount;
        cur.cost += costByOrderId.get(o.id) ?? 0;
      }
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredOrders, costByOrderId, groupMode]);

  const dailyTotals = useMemo(
    () =>
      dailyRows.reduce(
        (acc, r) => ({
          orders: acc.orders + r.orders,
          subtotal: acc.subtotal + r.subtotal,
          discount: acc.discount + r.discount,
          shipping: acc.shipping + r.shipping,
          tax: acc.tax + r.tax,
          total: acc.total + r.total,
          paid: acc.paid + r.paid,
          due: acc.due + r.due,
          cost: acc.cost + r.cost,
          cancelled: acc.cancelled + r.cancelled,
        }),
        {
          orders: 0,
          subtotal: 0,
          discount: 0,
          shipping: 0,
          tax: 0,
          total: 0,
          paid: 0,
          due: 0,
          cost: 0,
          cancelled: 0,
        },
      ),
    [dailyRows],
  );

  // 2. By Source
  const sourceRows = useMemo(() => {
    const map = new Map<
      string,
      {
        source: string;
        orders: number;
        delivered: number;
        returned: number;
        revenue: number;
      }
    >();
    for (const key of Object.keys(ORDER_SOURCE_META) as OrderSource[]) {
      map.set(key, {
        source: getOrderSourceMeta(key).label,
        orders: 0,
        delivered: 0,
        returned: 0,
        revenue: 0,
      });
    }
    for (const o of filteredOrders) {
      const cur = map.get(o.source) ?? {
        source: getOrderSourceMeta(o.source).label,
        orders: 0,
        delivered: 0,
        returned: 0,
        revenue: 0,
      };
      cur.orders += 1;
      if (o.status === "delivered" || o.status === "partial_delivered") {
        cur.delivered += 1;
      }
      if (o.status === "returned") cur.returned += 1;
      if (o.status !== "cancelled" && o.status !== "returned") {
        cur.revenue += o.grandTotal;
      }
      map.set(o.source, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  // 3. By Product (with optional Cost/Profit gated by view_cost)
  const productRows = useMemo(() => {
    const map = new Map<
      string,
      { name: string; unit: string; qty: number; revenue: number; cost: number }
    >();
    for (const it of itemsState.data ?? []) {
      const name = String(it.productName ?? "Item");
      const qty = Number(it.quantity ?? 0);
      const rev = Number(it.lineTotal ?? 0);
      const cost = qty * Number(it.unitCost ?? 0);
      const cur = map.get(name) ?? {
        name,
        unit: String(it.unitShortName ?? "pcs"),
        qty: 0,
        revenue: 0,
        cost: 0,
      };
      cur.qty += qty;
      cur.revenue += rev;
      cur.cost += cost;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [itemsState.data]);

  const productTotals = useMemo(
    () =>
      productRows.reduce(
        (acc, r) => ({
          qty: acc.qty + r.qty,
          revenue: acc.revenue + r.revenue,
          cost: acc.cost + r.cost,
        }),
        { qty: 0, revenue: 0, cost: 0 },
      ),
    [productRows],
  );

  // 4. By Branch
  const branchRows = useMemo(() => {
    const map = new Map<
      number,
      {
        name: string;
        orders: number;
        revenue: number;
        paid: number;
        due: number;
        cost: number;
        cancelled: number;
      }
    >();
    for (const b of selectableBranches) {
      map.set(b.id, {
        name: b.name,
        orders: 0,
        revenue: 0,
        paid: 0,
        due: 0,
        cost: 0,
        cancelled: 0,
      });
    }
    for (const o of filteredOrders) {
      const cur = map.get(o.branchId) ?? {
        name: branchNameMap.get(o.branchId) ?? "Branch",
        orders: 0,
        revenue: 0,
        paid: 0,
        due: 0,
        cost: 0,
        cancelled: 0,
      };
      if (o.status === "cancelled" || o.status === "returned") {
        cur.cancelled += o.grandTotal;
      } else {
        cur.orders += 1;
        cur.revenue += o.grandTotal;
        cur.paid += o.paidAmount;
        cur.due += o.dueAmount;
        cur.cost += costByOrderId.get(o.id) ?? 0;
      }
      map.set(o.branchId, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, selectableBranches, branchNameMap, costByOrderId]);

  const branchTotals = useMemo(
    () =>
      branchRows.reduce(
        (acc, r) => ({
          orders: acc.orders + r.orders,
          revenue: acc.revenue + r.revenue,
          paid: acc.paid + r.paid,
          due: acc.due + r.due,
          cost: acc.cost + r.cost,
          cancelled: acc.cancelled + r.cancelled,
        }),
        { orders: 0, revenue: 0, paid: 0, due: 0, cost: 0, cancelled: 0 },
      ),
    [branchRows],
  );

  const handleExport = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (tab === "daily") {
      downloadCsv(
        `orders-sales-summary-${dateStamp}.csv`,
        canViewCost
          ? [
              "Date",
              "Orders",
              "Subtotal",
              "Discount",
              "Shipping",
              "Tax",
              "Total",
              "Paid",
              "Due",
              "Cost",
              "Profit",
              "Margin %",
              "Cancel/Return",
            ]
          : [
              "Date",
              "Orders",
              "Subtotal",
              "Discount",
              "Shipping",
              "Tax",
              "Total",
              "Paid",
              "Due",
              "Cancel/Return",
            ],
        dailyRows.map((r) => {
          const netSales = r.subtotal - r.discount;
          const profit = netSales - r.cost;
          const margin = netSales > 0 ? (profit / netSales) * 100 : 0;
          return canViewCost
            ? [
                r.label,
                r.orders,
                r.subtotal.toFixed(2),
                r.discount.toFixed(2),
                r.shipping.toFixed(2),
                r.tax.toFixed(2),
                r.total.toFixed(2),
                r.paid.toFixed(2),
                r.due.toFixed(2),
                r.cost.toFixed(2),
                profit.toFixed(2),
                margin.toFixed(1),
                r.cancelled.toFixed(2),
              ]
            : [
                r.label,
                r.orders,
                r.subtotal.toFixed(2),
                r.discount.toFixed(2),
                r.shipping.toFixed(2),
                r.tax.toFixed(2),
                r.total.toFixed(2),
                r.paid.toFixed(2),
                r.due.toFixed(2),
                r.cancelled.toFixed(2),
              ];
        }),
      );
    } else if (tab === "source") {
      downloadCsv(
        `orders-by-source-${dateStamp}.csv`,
        ["Source", "Orders", "Delivered", "Returned", "Return %", "Revenue"],
        sourceRows.map((r) => [
          r.source,
          r.orders,
          r.delivered,
          r.returned,
          r.orders > 0 ? ((r.returned / r.orders) * 100).toFixed(1) : "0.0",
          r.revenue.toFixed(2),
        ]),
      );
    } else if (tab === "product") {
      downloadCsv(
        `orders-by-product-${dateStamp}.csv`,
        canViewCost
          ? ["Product", "Qty Sold", "Revenue", "Cost", "Profit", "Margin %"]
          : ["Product", "Qty Sold", "Revenue"],
        productRows.map((r) => {
          const profit = r.revenue - r.cost;
          const margin = r.revenue > 0 ? (profit / r.revenue) * 100 : 0;
          return canViewCost
            ? [
                r.name,
                formatQty(r.qty),
                r.revenue.toFixed(2),
                r.cost.toFixed(2),
                profit.toFixed(2),
                margin.toFixed(1),
              ]
            : [r.name, formatQty(r.qty), r.revenue.toFixed(2)];
        }),
      );
    } else {
      downloadCsv(
        `orders-by-branch-${dateStamp}.csv`,
        canViewCost
          ? [
              "Branch",
              "Orders",
              "Revenue",
              "Paid",
              "Due",
              "Cost",
              "Profit",
              "Margin %",
              "Cancel/Return",
            ]
          : ["Branch", "Orders", "Revenue", "Paid", "Due", "Cancel/Return"],
        branchRows.map((r) => {
          const profit = r.revenue - r.cost;
          const margin = r.revenue > 0 ? (profit / r.revenue) * 100 : 0;
          return canViewCost
            ? [
                r.name,
                r.orders,
                r.revenue.toFixed(2),
                r.paid.toFixed(2),
                r.due.toFixed(2),
                r.cost.toFixed(2),
                profit.toFixed(2),
                margin.toFixed(1),
                r.cancelled.toFixed(2),
              ]
            : [
                r.name,
                r.orders,
                r.revenue.toFixed(2),
                r.paid.toFixed(2),
                r.due.toFixed(2),
                r.cancelled.toFixed(2),
              ];
        }),
      );
    }
  };

  const isLoading = ordersState.isLoading && allOrders.length === 0;
  // unused reference guard for future print route
  void orgBranchHref;
  void orgName;

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="Order Reports"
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

      <Tabs value={tab} onValueChange={(v) => setTab(v as ReportTab)}>
        <TabsList variant="line" className="print:hidden">
          <TabsTrigger value="daily">Sales Summary</TabsTrigger>
          <TabsTrigger value="source">By Source</TabsTrigger>
          <TabsTrigger value="product">By Product</TabsTrigger>
          <TabsTrigger value="branch">By Branch</TabsTrigger>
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
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Shipping</TableHead>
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
                    <TableHead className="text-right">Cancel/Ret.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dailyRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 13 : 10}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No orders in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dailyRows.map((r) => {
                      const netSales = r.subtotal - r.discount;
                      const profit = netSales - r.cost;
                      const margin =
                        netSales > 0 ? (profit / netSales) * 100 : 0;
                      return (
                        <TableRow key={r.date} className="font-mono text-xs">
                          <TableCell className="font-sans font-medium whitespace-nowrap">
                            {r.label}
                          </TableCell>
                          <TableCell className="text-right">
                            {r.orders}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatMoney(r.subtotal, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.discount, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(r.shipping, currency)}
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
                            {formatMoney(r.cancelled, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {dailyRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    {(() => {
                      const totalNetSales =
                        dailyTotals.subtotal - dailyTotals.discount;
                      const totalProfit = totalNetSales - dailyTotals.cost;
                      const totalMargin =
                        totalNetSales > 0
                          ? (totalProfit / totalNetSales) * 100
                          : 0;
                      return (
                        <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                          <TableCell className="font-sans text-foreground">
                            Total
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {dailyTotals.orders}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatMoney(dailyTotals.subtotal, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(dailyTotals.discount, currency)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatMoney(dailyTotals.shipping, currency)}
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
                                  totalProfit < 0
                                    ? "text-destructive"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatMoney(totalProfit, currency)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {totalMargin.toFixed(1)}%
                              </TableCell>
                            </>
                          )}
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {formatMoney(dailyTotals.cancelled, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })()}
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : tab === "source" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Source</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Delivered</TableHead>
                    <TableHead className="text-right">Returned</TableHead>
                    <TableHead className="text-right">Return %</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sourceRows.map((r) => {
                    const retPct =
                      r.orders > 0
                        ? ((r.returned / r.orders) * 100).toFixed(1)
                        : "0.0";
                    return (
                      <TableRow key={r.source} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.source}
                        </TableCell>
                        <TableCell className="text-right">{r.orders}</TableCell>
                        <TableCell className="text-right">
                          {r.delivered}
                        </TableCell>
                        <TableCell className="text-right text-rose-600 dark:text-rose-400">
                          {r.returned}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {retPct}%
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.revenue, currency)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : tab === "product" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    {canViewCost && (
                      <>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Profit</TableHead>
                        <TableHead className="text-right">Margin %</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productRows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={canViewCost ? 6 : 3}
                        className="py-10 text-center text-xs text-muted-foreground"
                      >
                        No product sales in {rangeLabel}.
                      </TableCell>
                    </TableRow>
                  ) : (
                    productRows.map((r) => {
                      const profit = r.revenue - r.cost;
                      const margin =
                        r.revenue > 0 ? (profit / r.revenue) * 100 : 0;
                      return (
                        <TableRow key={r.name} className="font-mono text-xs">
                          <TableCell className="font-sans font-medium">
                            {r.name}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatQty(r.qty)} {r.unit}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {formatMoney(r.revenue, currency)}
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
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {productRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    {(() => {
                      const totalProfit =
                        productTotals.revenue - productTotals.cost;
                      const totalMargin =
                        productTotals.revenue > 0
                          ? (totalProfit / productTotals.revenue) * 100
                          : 0;
                      return (
                        <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                          <TableCell className="font-sans text-foreground">
                            Total
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatQty(productTotals.qty)}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatMoney(productTotals.revenue, currency)}
                          </TableCell>
                          {canViewCost && (
                            <>
                              <TableCell className="text-right text-muted-foreground">
                                {formatMoney(productTotals.cost, currency)}
                              </TableCell>
                              <TableCell
                                className={`text-right ${
                                  totalProfit < 0
                                    ? "text-destructive"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatMoney(totalProfit, currency)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {totalMargin.toFixed(1)}%
                              </TableCell>
                            </>
                          )}
                        </TableRow>
                      );
                    })()}
                  </TableFooter>
                )}
              </Table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Due</TableHead>
                    {canViewCost && (
                      <>
                        <TableHead className="text-right">Cost</TableHead>
                        <TableHead className="text-right">Profit</TableHead>
                        <TableHead className="text-right">Margin %</TableHead>
                      </>
                    )}
                    <TableHead className="text-right">Cancel/Ret.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branchRows.map((r) => {
                    const profit = r.revenue - r.cost;
                    const margin =
                      r.revenue > 0 ? (profit / r.revenue) * 100 : 0;
                    return (
                      <TableRow key={r.name} className="font-mono text-xs">
                        <TableCell className="font-sans font-medium">
                          {r.name}
                        </TableCell>
                        <TableCell className="text-right">{r.orders}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatMoney(r.revenue, currency)}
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
                          {formatMoney(r.cancelled, currency)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                {branchRows.length > 0 && (
                  <TableFooter className="border-t-2 border-border bg-muted/70">
                    {(() => {
                      const totalProfit =
                        branchTotals.revenue - branchTotals.cost;
                      const totalMargin =
                        branchTotals.revenue > 0
                          ? (totalProfit / branchTotals.revenue) * 100
                          : 0;
                      return (
                        <TableRow className="font-mono text-xs font-semibold hover:bg-muted/70">
                          <TableCell className="font-sans text-foreground">
                            Total
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {branchTotals.orders}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {formatMoney(branchTotals.revenue, currency)}
                          </TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {formatMoney(branchTotals.paid, currency)}
                          </TableCell>
                          <TableCell className="text-right text-amber-600 dark:text-amber-400">
                            {formatMoney(branchTotals.due, currency)}
                          </TableCell>
                          {canViewCost && (
                            <>
                              <TableCell className="text-right text-muted-foreground">
                                {formatMoney(branchTotals.cost, currency)}
                              </TableCell>
                              <TableCell
                                className={`text-right ${
                                  totalProfit < 0
                                    ? "text-destructive"
                                    : "text-emerald-600 dark:text-emerald-400"
                                }`}
                              >
                                {formatMoney(totalProfit, currency)}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {totalMargin.toFixed(1)}%
                              </TableCell>
                            </>
                          )}
                          <TableCell className="text-right text-rose-600 dark:text-rose-400">
                            {formatMoney(branchTotals.cancelled, currency)}
                          </TableCell>
                        </TableRow>
                      );
                    })()}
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
