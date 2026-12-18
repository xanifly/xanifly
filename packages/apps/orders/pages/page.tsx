import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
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
  ChartTooltip,
  ChartTooltipContent,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  XAxis,
  YAxis,
  toast,
  type ChartConfig,
} from "xanos/ui";
import type { OrderSource, OrderStatus } from "../db";
import {
  EMPTY_ORDER_META,
  fetchAllOrdersSummary,
  fetchOrderMeta,
  updateOrderStatus,
} from "../lib/orderData";
import {
  ORDER_SOURCE_META,
  ORDER_STATUS_META,
  formatDateTime,
  formatMoney,
  getOrderSourceMeta,
  type OrderRow,
} from "../lib/orderUtils";
import { OrderDetailDrawer } from "../partials/OrderDetailDrawer";
import { OrderDrawer } from "../partials/OrderDrawer";
import { ordersPermission } from "../permission";

const SOURCE_CHART_CONFIG = {
  revenue: {
    label: "Revenue",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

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
  const branchId = workspace?.branch.id ?? 0;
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

  const [scope, setScope] = useState<"branch" | "all">("branch");
  const [createOpen, setCreateOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const metaState = useSync(
    () => (orgId ? fetchOrderMeta(orgId, branchId) : Promise.resolve(EMPTY_ORDER_META)),
    [orgId, branchId],
  );
  const ordersState = useSync(
    () =>
      orgId
        ? fetchAllOrdersSummary(orgId, scope === "branch" ? branchId : undefined)
        : Promise.resolve([] as OrderRow[]),
    [orgId, branchId, scope],
  );

  const orders = ordersState.data ?? [];
  const loading = ordersState.isLoading && orders.length === 0;
  const meta = metaState.data ?? EMPTY_ORDER_META;

  const stats = useMemo(() => {
    const active = orders.filter(
      (o) => o.status !== "cancelled" && o.status !== "returned",
    );
    const totalRevenue = active.reduce((sum, o) => sum + o.grandTotal, 0);
    const pendingCount = orders.filter(
      (o) => o.status === "pending" || o.status === "confirmed" || o.status === "processing",
    ).length;
    const shippedCount = orders.filter((o) => o.status === "shipped").length;
    const deliveredCount = orders.filter((o) => o.status === "delivered").length;

    const sortedByTime = [...active].reverse();
    return {
      totalOrders: orders.length,
      totalRevenue,
      pendingCount,
      shippedCount,
      deliveredCount,
      revenueSpark: buildBuckets(sortedByTime.map((o) => o.grandTotal)),
      ordersSpark: buildBuckets(sortedByTime.map(() => 1)),
    };
  }, [orders]);

  const sourceChartData = useMemo(() => {
    const map = new Map<OrderSource, { revenue: number; count: number }>();
    for (const o of orders) {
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
  }, [orders]);

  const statusMix = useMemo(() => {
    const total = Math.max(1, orders.length);
    return (Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => {
      const count = orders.filter((o) => o.status === st).length;
      return {
        status: st,
        label: ORDER_STATUS_META[st].label,
        bar: ORDER_STATUS_META[st].bar,
        dot: ORDER_STATUS_META[st].dot,
        count,
        pct: Math.round((count / total) * 100),
      };
    });
  }, [orders]);

  const queueOrders = useMemo(
    () =>
      orders
        .filter(
          (o) =>
            o.status === "pending" ||
            o.status === "confirmed" ||
            o.status === "processing" ||
            o.status === "shipped",
        )
        .slice(0, 8),
    [orders],
  );

  const quickAdvance = async (order: OrderRow, nextStatus: OrderStatus) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus({
        orgId,
        order,
        nextStatus,
        userId: Number(user.id ?? 0),
      });
      toast.add({
        title: `${order.orderNumber} marked ${ORDER_STATUS_META[nextStatus].label}`,
        type: "success",
      });
      ordersState.reload();
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to update order",
        type: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const refreshAll = () => {
    ordersState.reload();
    metaState.reload();
  };

  return (
    <div className="space-y-6 pb-8">
      <SectionPageHeader
        title="Orders Overview"
        description={`Unified POS, online, phone & social orders for ${scope === "branch" ? branchName : orgName}.`}
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={scope}
              onValueChange={(v) => setScope(v as "branch" | "all")}
            >
              <SelectTrigger className="h-9 w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="branch">{branchName}</SelectItem>
                <SelectItem value="all">All Branches</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => navigate(`${baseHref}/list`)}
            >
              All Orders
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
            {canCreate && (
              <Button
                size="sm"
                className="h-9"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Order
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Total Orders</span>
                <ShoppingBag className="h-4 w-4 text-sky-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.totalOrders}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                All channels combined
              </div>
            </CardContent>
            <CardSparkline values={stats.ordersSpark} color="var(--chart-1)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Gross Revenue</span>
                <Wallet className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-xl font-bold">
                {formatMoney(stats.totalRevenue, currency)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Excluding cancelled/returned
              </div>
            </CardContent>
            <CardSparkline values={stats.revenueSpark} color="var(--chart-2)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>To Pack / Confirm</span>
                <Clock className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.pendingCount}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Pending, confirmed & packing
              </div>
            </CardContent>
            <CardSparkline values={stats.ordersSpark} color="var(--chart-4)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>In Transit</span>
                <Truck className="h-4 w-4 text-purple-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.shippedCount}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Shipped with courier
              </div>
            </CardContent>
            <CardSparkline values={stats.ordersSpark} color="var(--chart-3)" />
          </Card>

          <Card className="relative overflow-hidden col-span-2 lg:col-span-1">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Delivered</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.deliveredCount}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                Completed & POS sales
              </div>
            </CardContent>
            <CardSparkline values={stats.revenueSpark} color="var(--chart-2)" />
          </Card>
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Revenue by Channel</CardTitle>
            <CardDescription>
              Order revenue split across POS, Online, Phone, Facebook, Instagram & Manual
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
                  fontSize={12}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  width={56}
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

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Status Mix</CardTitle>
            <CardDescription>
              Distribution of all {orders.length} orders
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 pt-2">
            {statusMix.map((row) => (
              <div key={row.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium">
                    <span className={`h-2 w-2 rounded-full ${row.dot}`} />
                    {row.label}
                  </span>
                  <span className="text-muted-foreground">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all ${row.bar}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Fulfillment Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Fulfillment Queue</CardTitle>
            <CardDescription>
              Active orders waiting for confirmation, packing, or delivery
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`${baseHref}/list`)}
          >
            View All
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {queueOrders.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShoppingBag className="h-5 w-5" />
                </EmptyMedia>
                <EmptyTitle>Queue is clear</EmptyTitle>
                <EmptyDescription>
                  No pending or in-transit orders right now. Completed POS sales
                  appear automatically in All Orders.
                </EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1.5 h-4 w-4" />
                    New Order
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="divide-y">
              {queueOrders.map((o) => {
                const stMeta = ORDER_STATUS_META[o.status];
                const srcMeta = getOrderSourceMeta(o.source);
                const nextStep: { status: OrderStatus; label: string } | null =
                  o.status === "pending"
                    ? { status: "confirmed", label: "Confirm" }
                    : o.status === "confirmed" || o.status === "processing"
                      ? { status: "shipped", label: "Ship" }
                      : o.status === "shipped"
                        ? { status: "delivered", label: "Deliver" }
                        : null;
                return (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {o.orderNumber}
                        </span>
                        <Badge
                          variant="secondary"
                          className={`text-[11px] ${srcMeta.tone}`}
                        >
                          {srcMeta.label}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={`text-[11px] ${stMeta.tone}`}
                        >
                          {stMeta.label}
                        </Badge>
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {o.customerName}
                        {o.customerPhone ? ` · ${o.customerPhone}` : ""} ·{" "}
                        {formatDateTime(o.createdAt)}
                        {o.courierName ? ` · ${o.courierName}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="mr-2 text-sm font-semibold">
                        {formatMoney(o.grandTotal, currency)}
                      </span>
                      {canManage && nextStep && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === o.id}
                          onClick={() => quickAdvance(o, nextStep.status)}
                        >
                          {nextStep.label}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setActiveOrder(o);
                          setDetailOpen(true);
                        }}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <OrderDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        orgId={orgId}
        branchId={branchId}
        userId={Number(user.id ?? 0)}
        currency={currency}
        meta={meta}
        onSaved={() => refreshAll()}
      />

      <OrderDetailDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        order={activeOrder}
        orgId={orgId}
        orgName={orgName}
        branchName={branchName}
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
