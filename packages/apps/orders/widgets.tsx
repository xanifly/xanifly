import { useMemo } from "react";
import { Clock, ShoppingBag, Wallet } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Area,
  AreaChart,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Skeleton,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import { fetchOrdersInRange } from "./lib/orderData";
import { formatMoney } from "./lib/orderUtils";

function toLocalYmd(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shiftYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toLocalYmd(dt);
}

function OrderRevenueWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      context.orgId
        ? fetchOrdersInRange({
            orgId: context.orgId,
            branchId: context.branchId ?? undefined,
            allowedBranchIds: context.allowedBranchIds,
            from: context.dateRange.from || undefined,
            to: context.dateRange.to || undefined,
          })
        : Promise.resolve([]),
    [
      context.orgId,
      context.branchId,
      context.allowedBranchIds,
      context.dateRange.from,
      context.dateRange.to,
    ],
  );

  const summary = useMemo(() => {
    const active = (state.data ?? []).filter(
      (o) => o.status !== "cancelled" && o.status !== "returned",
    );
    return {
      revenue: active.reduce((sum, o) => sum + o.grandTotal, 0),
      count: active.length,
    };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Gross Revenue
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
          <Wallet className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <div className="font-mono text-xl font-semibold tracking-tight">
            {formatMoney(summary.revenue, context.currency)}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {summary.count} active order{summary.count === 1 ? "" : "s"}
        </p>
      </CardContent>
    </Card>
  );
}

function OrderPendingWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      context.orgId
        ? fetchOrdersInRange({
            orgId: context.orgId,
            branchId: context.branchId ?? undefined,
            allowedBranchIds: context.allowedBranchIds,
            from: context.dateRange.from || undefined,
            to: context.dateRange.to || undefined,
          })
        : Promise.resolve([]),
    [
      context.orgId,
      context.branchId,
      context.allowedBranchIds,
      context.dateRange.from,
      context.dateRange.to,
    ],
  );

  const counts = useMemo(() => {
    const rows = state.data ?? [];
    return {
      pending: rows.filter((o) => o.status === "pending").length,
      followUp: rows.filter(
        (o) => o.status === "no_response" || o.status === "on_hold",
      ).length,
    };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Pending Orders
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400">
          <Clock className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-12" />
        ) : (
          <div className="font-mono text-xl font-semibold">
            {counts.pending}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {counts.followUp} on hold / no response
        </p>
      </CardContent>
    </Card>
  );
}

const CHART_CONFIG = {
  revenue: { label: "Order Value", color: "var(--chart-1)" },
  collected: { label: "Collected", color: "var(--chart-2)" },
} satisfies ChartConfig;

function OrderPerformanceWidget({ context }: { context: AppWidgetContext }) {
  const queryFrom = useMemo(() => {
    if (!context.dateRange.from && !context.dateRange.to) return undefined;
    const today = toLocalYmd(new Date());
    const minStart = shiftYmd(context.dateRange.to || today, -6);
    return context.dateRange.from && context.dateRange.from < minStart
      ? context.dateRange.from
      : minStart;
  }, [context.dateRange.from, context.dateRange.to]);

  const state = useSync(
    () =>
      context.orgId
        ? fetchOrdersInRange({
            orgId: context.orgId,
            branchId: context.branchId ?? undefined,
            allowedBranchIds: context.allowedBranchIds,
            from: queryFrom,
            to: context.dateRange.to || undefined,
          })
        : Promise.resolve([]),
    [
      context.orgId,
      context.branchId,
      context.allowedBranchIds,
      queryFrom,
      context.dateRange.to,
    ],
  );

  const data = useMemo(() => {
    const today = toLocalYmd(new Date());
    const endYmd = context.dateRange.to || today;
    const startYmd = queryFrom || shiftYmd(endYmd, -6);
    const map = new Map<string, { revenue: number; collected: number }>();
    let cur = startYmd;
    let guard = 0;
    while (cur <= endYmd && guard < 60) {
      map.set(cur, { revenue: 0, collected: 0 });
      cur = shiftYmd(cur, 1);
      guard += 1;
    }
    for (const o of state.data ?? []) {
      if (o.status === "cancelled" || o.status === "returned") continue;
      const ymd = toLocalYmd(o.createdAt);
      const b = map.get(ymd);
      if (!b) continue;
      b.revenue += o.grandTotal;
      b.collected += o.paidAmount;
    }
    return Array.from(map.entries()).map(([ymd, v]) => {
      const [y, m, d] = ymd.split("-").map(Number);
      const label = new Date(y || 2026, (m || 1) - 1, d || 1).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric" },
      );
      return {
        date: label,
        revenue: Number(v.revenue.toFixed(2)),
        collected: Number(v.collected.toFixed(2)),
      };
    });
  }, [state.data, queryFrom, context.dateRange.to]);

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Order Performance</CardTitle>
            <CardDescription>
              Daily order value vs collected payments
            </CardDescription>
          </div>
          <ShoppingBag className="size-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={CHART_CONFIG} className="h-56 w-full">
          <AreaChart data={data}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} />
            <YAxis tickLine={false} axisLine={false} fontSize={11} width={48} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              type="monotone"
              dataKey="revenue"
              stroke="var(--color-revenue)"
              strokeWidth={2}
              fill="var(--color-revenue)"
              fillOpacity={0.14}
            />
            <Area
              type="monotone"
              dataKey="collected"
              stroke="var(--color-collected)"
              strokeWidth={2}
              fill="var(--color-collected)"
              fillOpacity={0.12}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export const orderWidgets: readonly AppWidgetConfig[] = [
  {
    id: "revenue_kpi",
    title: "Gross Revenue",
    description: "Total order value excluding cancels & returns",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 10,
    permission: "view",
    component: OrderRevenueWidget,
  },
  {
    id: "pending_kpi",
    title: "Pending Orders",
    description: "Orders waiting for confirmation or follow-up",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 20,
    permission: "view",
    component: OrderPendingWidget,
  },
  {
    id: "performance_chart",
    title: "Order Performance",
    description: "Daily order value vs collected trend chart",
    category: "chart",
    size: "full",
    defaultEnabled: true,
    order: 50,
    permission: "view",
    component: OrderPerformanceWidget,
  },
];
