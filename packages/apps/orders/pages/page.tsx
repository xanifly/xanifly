import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PackageCheck,
  PhoneOff,
  Plus,
  RotateCcw,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardSparkline,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import { OrderItemModel, type OrderSource } from "../db";
import {
  EMPTY_ORDER_META,
  fetchOrderMeta,
  fetchOrdersInRange,
} from "../lib/orderData";
import {
  ORDER_SOURCE_META,
  formatMoney,
  formatQty,
  getOrderSourceMeta,
  type OrderRow,
} from "../lib/orderUtils";
import { OrderDetailDrawer } from "../partials/OrderDetailDrawer";
import { OrderDrawer } from "../partials/OrderDrawer";
import { ordersPermission } from "../permission";

const TREND_CHART_CONFIG = {
  revenue: {
    label: "Order Value",
    color: "var(--chart-1)",
  },
  collected: {
    label: "Collected",
    color: "var(--chart-2)",
  },
  cancelled: {
    label: "Cancel / Return",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const SOURCE_CHART_CONFIG = {
  revenue: {
    label: "Revenue",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

function toLocalYmd(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toLocalYmd(dt);
}

function formatShortDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function buildBuckets(values: number[], size = 8): number[] {
  if (values.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (values.length <= size) return values;
  const out: number[] = [];
  const step = values.length / size;
  for (let i = 0; i < size; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = values.slice(start, end);
    out.push(Number(slice.reduce((acc, v) => acc + v, 0).toFixed(2)));
  }
  return out;
}

export default function OrdersOverviewPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;
  const orgName = workspace?.org.name ?? "Store";
  const branchName = workspace?.branch.name ?? "Main Branch";
  const currency = workspace?.org.currency || "BDT";
  const baseHref = workspace
    ? `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/orders`
    : "/orders";

  const canCreate = ordersPermission.has("create");
  const canManage = ordersPermission.has("manage");
  const canCancel = ordersPermission.has("cancel");
  const canDelete = ordersPermission.has("delete");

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
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("today"),
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const effectiveBranchFilter = canSwitchBranch
    ? branchFilter
    : activeBranchId
      ? String(activeBranchId)
      : "all";

  const metaState = useSync(
    () =>
      orgId
        ? fetchOrderMeta(
            orgId,
            effectiveBranchFilter !== "all"
              ? Number(effectiveBranchFilter)
              : undefined,
          )
        : Promise.resolve(EMPTY_ORDER_META),
    [orgId, effectiveBranchFilter],
  );
  const queryFrom = useMemo(() => {
    if (!dateRange.from && !dateRange.to) return undefined;
    const today = toLocalYmd(new Date());
    const minWindowStart = shiftYmd(dateRange.to || today, -6);
    return dateRange.from && dateRange.from < minWindowStart
      ? dateRange.from
      : minWindowStart;
  }, [dateRange.from, dateRange.to]);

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
            from: queryFrom,
            to: dateRange.to || undefined,
          })
        : Promise.resolve([] as OrderRow[]),
    [orgId, effectiveBranchFilter, allowedBranchIds, queryFrom, dateRange.to],
  );

  const allOrders = ordersState.data ?? [];
  const loading = ordersState.isLoading && allOrders.length === 0;
  const meta = metaState.data ?? EMPTY_ORDER_META;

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

  const stats = useMemo(() => {
    const active = filteredOrders.filter(
      (o) => o.status !== "cancelled" && o.status !== "returned",
    );
    const totalRevenue = active.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalPaid = active.reduce((sum, o) => sum + o.paidAmount, 0);
    const totalDue = active.reduce((sum, o) => sum + o.dueAmount, 0);
    const pendingCount = filteredOrders.filter(
      (o) => o.status === "pending",
    ).length;
    const holdNoRespCount = filteredOrders.filter(
      (o) => o.status === "no_response" || o.status === "on_hold",
    ).length;
    const confirmedPackingCount = filteredOrders.filter(
      (o) => o.status === "confirmed" || o.status === "processing",
    ).length;
    const shippedCount = filteredOrders.filter(
      (o) => o.status === "shipped",
    ).length;
    const deliveredCount = filteredOrders.filter(
      (o) => o.status === "delivered" || o.status === "partial_delivered",
    ).length;
    const cancelledReturned = filteredOrders.filter(
      (o) => o.status === "cancelled" || o.status === "returned",
    );
    const cancelReturnValue = cancelledReturned.reduce(
      (sum, o) => sum + o.grandTotal,
      0,
    );

    const rev = [...active].reverse();
    return {
      newOrdersCount: filteredOrders.length,
      totalRevenue,
      totalPaid,
      totalDue,
      pendingCount,
      holdNoRespCount,
      confirmedPackingCount,
      shippedCount,
      deliveredCount,
      cancelReturnCount: cancelledReturned.length,
      cancelReturnValue,
      revenueSpark: buildBuckets(rev.map((o) => o.grandTotal)),
      paidSpark: buildBuckets(rev.map((o) => o.paidAmount)),
      dueSpark: buildBuckets(rev.map((o) => o.dueAmount)),
      cancelSpark: buildBuckets(
        filteredOrders
          .slice()
          .reverse()
          .map((o) =>
            o.status === "cancelled" || o.status === "returned"
              ? o.grandTotal
              : 0,
          ),
      ),
    };
  }, [filteredOrders]);

  const trendData = useMemo(() => {
    const today = toLocalYmd(new Date());
    const endYmd = dateRange.to || today;
    const minStart = shiftYmd(endYmd, -6);
    const startYmd =
      dateRange.from && dateRange.from < minStart ? dateRange.from : minStart;

    const buckets = new Map<
      string,
      { revenue: number; collected: number; cancelled: number }
    >();
    let cursor = startYmd;
    let safety = 0;
    while (cursor <= endYmd && safety < 90) {
      buckets.set(cursor, { revenue: 0, collected: 0, cancelled: 0 });
      cursor = shiftYmd(cursor, 1);
      safety += 1;
    }

    for (const o of allOrders) {
      const ymd = toLocalYmd(o.createdAt);
      const b = buckets.get(ymd);
      if (!b) continue;
      if (o.status === "cancelled" || o.status === "returned") {
        b.cancelled = Number((b.cancelled + o.grandTotal).toFixed(2));
      } else {
        b.revenue = Number((b.revenue + o.grandTotal).toFixed(2));
        b.collected = Number((b.collected + o.paidAmount).toFixed(2));
      }
    }

    return Array.from(buckets.entries()).map(([ymd, vals]) => ({
      date: formatShortDay(ymd),
      revenue: vals.revenue,
      collected: vals.collected,
      cancelled: vals.cancelled,
    }));
  }, [allOrders, dateRange.from, dateRange.to]);

  const sourceChartData = useMemo(() => {
    const map = new Map<string, { revenue: number; count: number }>();
    for (const o of filteredOrders) {
      if (o.status === "cancelled" || o.status === "returned") continue;
      const cur = map.get(o.source) ?? { revenue: 0, count: 0 };
      map.set(o.source, {
        revenue: Number((cur.revenue + o.grandTotal).toFixed(2)),
        count: cur.count + 1,
      });
    }
    return (Object.keys(ORDER_SOURCE_META) as OrderSource[]).map((s) => ({
      source: getOrderSourceMeta(s).label,
      revenue: map.get(s)?.revenue ?? 0,
      count: map.get(s)?.count ?? 0,
    }));
  }, [filteredOrders]);

  const activeOrderIds = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== "cancelled" && o.status !== "returned")
        .map((o) => o.id),
    [filteredOrders],
  );

  const orderItemsState = useSync(
    async () => {
      if (!orgId || activeOrderIds.length === 0) return [];
      try {
        return await OrderItemModel.find({
          where: { organization: orgId, order: { in: activeOrderIds } },
          select: {
            productName: true,
            quantity: true,
            lineTotal: true,
            unitShortName: true,
          },
        });
      } catch {
        return [];
      }
    },
    [orgId, activeOrderIds],
  );

  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { name: string; qty: number; revenue: number; unit: string }
    >();
    for (const it of orderItemsState.data ?? []) {
      const name = String(it.productName ?? "Item");
      const cur = map.get(name) ?? {
        name,
        qty: 0,
        revenue: 0,
        unit: String(it.unitShortName ?? "pcs"),
      };
      cur.qty = Number((cur.qty + Number(it.quantity ?? 0)).toFixed(3));
      cur.revenue = Number((cur.revenue + Number(it.lineTotal ?? 0)).toFixed(2));
      map.set(name, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .slice(0, 5);
  }, [orderItemsState.data]);

  const topCustomers = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string | null; orders: number; spent: number }
    >();
    for (const o of filteredOrders) {
      if (o.status === "cancelled" || o.status === "returned") continue;
      const key = `${o.customerName}::${o.customerPhone ?? ""}`;
      const cur = map.get(key) ?? {
        name: o.customerName,
        phone: o.customerPhone,
        orders: 0,
        spent: 0,
      };
      cur.orders += 1;
      cur.spent = Number((cur.spent + o.grandTotal).toFixed(2));
      map.set(key, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.spent - a.spent || b.orders - a.orders)
      .slice(0, 5);
  }, [filteredOrders]);

  const refreshAll = () => {
    ordersState.reload();
    metaState.reload();
    orderItemsState.reload();
  };

  const selectableBranches = isOwner ? meta.branches : allowedBranches;

  const activeBranchLabel =
    effectiveBranchFilter === "all"
      ? "All Branches"
      : (branchNameMap.get(Number(effectiveBranchFilter)) ?? branchName);

  const rangeLabel = formatDateRangeLabel(dateRange);

  return (
    <div className="space-y-6 pb-8">
      <SectionPageHeader
        title="Orders Overview"
        description={`${activeBranchLabel} · ${rangeLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
              variant="outline"
              size="sm"
              responsiveIcon
              aria-label="All Orders"
              title="All Orders"
              onClick={() => navigate(`${baseHref}/list`)}
            >
              <ArrowRight data-icon="inline-start" />
              <span className="hidden sm:inline">All Orders</span>
            </Button>

            {canCreate && (
              <Button
                size="sm"
                responsiveIcon
                aria-label="New Order"
                title="New Order"
                onClick={() => setCreateOpen(true)}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">New Order</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Row 1: 4 Money KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Gross Revenue
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
              <Wallet className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {loading ? (
              <Skeleton className="h-6 w-24 sm:h-7 sm:w-28" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(stats.totalRevenue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Excl. cancelled & returned
            </p>
          </CardContent>
          {!loading && (
            <CardSparkline values={stats.revenueSpark} color="var(--chart-1)" />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Collected / Paid
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <CheckCircle2 className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {loading ? (
              <Skeleton className="h-6 w-24 sm:h-7 sm:w-28" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(stats.totalPaid, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Received in {rangeLabel}
            </p>
          </CardContent>
          {!loading && (
            <CardSparkline values={stats.paidSpark} color="var(--chart-2)" />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Due / COD Pending
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <Clock className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {loading ? (
              <Skeleton className="h-6 w-24 sm:h-7 sm:w-28" />
            ) : (
              <div
                className={
                  stats.totalDue > 0
                    ? "font-mono text-base font-semibold tracking-tight text-amber-600 dark:text-amber-400 sm:text-xl"
                    : "font-mono text-base font-semibold tracking-tight sm:text-xl"
                }
              >
                {formatMoney(stats.totalDue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Unpaid & COD receivable
            </p>
          </CardContent>
          {!loading && (
            <CardSparkline values={stats.dueSpark} color="var(--chart-4)" />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Cancel / Return Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <RotateCcw className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {loading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div
                className={
                  stats.cancelReturnCount > 0
                    ? "font-mono text-base font-semibold tracking-tight text-destructive sm:text-xl"
                    : "font-mono text-base font-semibold tracking-tight sm:text-xl"
                }
              >
                {formatMoney(stats.cancelReturnValue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.cancelReturnCount} order
              {stats.cancelReturnCount === 1 ? "" : "s"} in range
            </p>
          </CardContent>
          {!loading && (
            <CardSparkline values={stats.cancelSpark} color="var(--chart-5)" />
          )}
        </Card>
      </div>

      {/* Row 2: 6 Order Status Cards (single line on desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              New Orders
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <ShoppingBag className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.newOrdersCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Total in range
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Clock className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.pendingCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              To confirm
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              No Resp. / Hold
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-500/12 text-orange-600 dark:text-orange-400">
              <PhoneOff className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.holdNoRespCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Follow-up call
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Confirmed
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
              <PackageCheck className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.confirmedPackingCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Ready to ship
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Shipped
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-purple-500/12 text-purple-600 dark:text-purple-400">
              <Truck className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.shippedCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              In transit
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Delivered
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-3.5" />
            </span>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stats.deliveredCount}
              </div>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Completed & POS
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Order Performance + Revenue by Source side-by-side */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Order Performance</CardTitle>
            <CardDescription>
              Daily order value, collected payments & cancellations/returns
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={TREND_CHART_CONFIG}
              className="h-64 w-full"
            >
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="fillOrderRev" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--color-revenue)"
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-revenue)"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                  <linearGradient
                    id="fillOrderPaid"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--color-collected)"
                      stopOpacity={0.26}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--color-collected)"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  width={56}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--color-revenue)"
                  strokeWidth={2}
                  fill="url(#fillOrderRev)"
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  stroke="var(--color-collected)"
                  strokeWidth={2}
                  fill="url(#fillOrderPaid)"
                />
                <Area
                  type="monotone"
                  dataKey="cancelled"
                  stroke="var(--color-cancelled)"
                  strokeWidth={1.75}
                  fill="transparent"
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenue by Source</CardTitle>
            <CardDescription>
              Channel share for {rangeLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={SOURCE_CHART_CONFIG}
              className="h-64 w-full"
            >
              <BarChart data={sourceChartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="source"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  width={48}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="revenue"
                  fill="var(--color-revenue)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Top Selling Products & Top Customers */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top Selling Products</CardTitle>
            <CardDescription>
              Best performers in {rangeLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {orderItemsState.isLoading && topProducts.length === 0 ? (
              <div className="space-y-2.5 py-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-md" />
                ))}
              </div>
            ) : topProducts.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No product sales in {rangeLabel}.
              </p>
            ) : (
              <div className="divide-y">
                {topProducts.map((p, i) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[11px] font-semibold text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatQty(p.qty)} {p.unit} sold
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold">
                      {formatMoney(p.revenue, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top Customers</CardTitle>
            <CardDescription>
              Highest spenders in {rangeLabel}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2.5 py-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-md" />
                ))}
              </div>
            ) : topCustomers.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No customer orders in {rangeLabel}.
              </p>
            ) : (
              <div className="divide-y">
                {topCustomers.map((c, i) => (
                  <div
                    key={`${c.name}-${i}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[11px] font-semibold text-muted-foreground">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {c.phone ? `${c.phone} · ` : ""}
                          {c.orders} order{c.orders === 1 ? "" : "s"}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold">
                      {formatMoney(c.spent, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <OrderDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        orgId={orgId}
        branchId={
          branchFilter !== "all" ? Number(branchFilter) : activeBranchId
        }
        userId={Number(user.id ?? 0)}
        currency={currency}
        meta={meta}
        onSaved={(created) => {
          refreshAll();
          setActiveOrder(created);
          setDetailOpen(true);
        }}
      />

      <OrderDetailDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        order={activeOrder}
        orgId={orgId}
        orgName={orgName}
        branchName={
          activeOrder
            ? (branchNameMap.get(activeOrder.branchId) ?? branchName)
            : branchName
        }
        userId={Number(user.id ?? 0)}
        currency={currency}
        canManage={canManage}
        canCancel={canCancel}
        canDelete={canDelete}
        onUpdated={(updated) => {
          setActiveOrder(updated);
          refreshAll();
        }}
        onDeleted={() => {
          setActiveOrder(null);
          refreshAll();
        }}
      />
    </div>
  );
}
