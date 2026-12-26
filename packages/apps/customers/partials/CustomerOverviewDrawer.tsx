import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Mail,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Drawer } from "xanos";
import { useSync } from "xansync";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  ScrollArea,
  Skeleton,
} from "xanos/ui";
import {
  fetchCustomerOverview,
  type CustomerOverviewOrder,
  type CustomerOverviewProduct,
} from "../lib/customerOverview";
import { formatMoney } from "../lib/customerUtils";

function formatShortDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: d.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

function RiskBadge({
  riskLevel,
}: {
  riskLevel: "trusted" | "moderate" | "high_risk" | "new";
}) {
  if (riskLevel === "trusted") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
        <ShieldCheck className="size-3.5" />
        Trusted
      </span>
    );
  }
  if (riskLevel === "moderate") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
        <AlertTriangle className="size-3.5" />
        Moderate
      </span>
    );
  }
  if (riskLevel === "high_risk") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
        <XCircle className="size-3.5" />
        High Risk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
      <Sparkles className="size-3.5" />
      New Buyer
    </span>
  );
}

function OrderStatusPill({ status }: { status: string }) {
  const isGood = status === "delivered" || status === "partial_delivered";
  const isBad = status === "cancelled" || status === "returned";
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
        isGood
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : isBad
            ? "bg-destructive/15 text-destructive"
            : "bg-muted text-muted-foreground"
      }`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function CustomerOverviewDrawer({
  open,
  orgId,
  customerId,
  currency = "BDT",
  onOpenChange,
}: {
  open: boolean;
  orgId: number;
  customerId: number;
  currency?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState("products");

  const { data, isLoading } = useSync(async () => {
    if (!open || !orgId || !customerId) return null;
    return fetchCustomerOverview({ orgId, customerId });
  }, [open, orgId, customerId]);

  const customer = data?.customer ?? null;
  const behavior = data?.behavior;
  const orders = data?.orders ?? [];
  const products = data?.products ?? [];
  const badOrders = orders.filter(
    (o: CustomerOverviewOrder) =>
      o.status === "cancelled" || o.status === "returned",
  );

  const trendData = useMemo(() => {
    const byDate = new Map<
      string,
      {
        key: string;
        label: string;
        delivered: number;
        cancelled: number;
        returned: number;
      }
    >();
    const sorted = [...orders].sort(
      (a: CustomerOverviewOrder, b: CustomerOverviewOrder) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    for (const o of sorted) {
      const d = new Date(o.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const existing = byDate.get(key) ?? {
        key,
        label,
        delivered: 0,
        cancelled: 0,
        returned: 0,
      };
      if (o.status === "delivered" || o.status === "partial_delivered") {
        existing.delivered += 1;
      } else if (o.status === "cancelled") {
        existing.cancelled += 1;
      } else if (o.status === "returned") {
        existing.returned += 1;
      }
      byDate.set(key, existing);
    }
    return [...byDate.values()].slice(-14);
  }, [orders]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-0">
      {/* Unified Customer Identity + Contact Header */}
      <div className="flex shrink-0 items-start gap-3.5 border-b bg-card px-5 py-4">
        <Avatar className="size-12 shrink-0 border border-border/60">
          {customer?.avatar ? (
            <AvatarImage
              src={customer.avatar}
              alt={customer.name}
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
            {(customer?.name ?? "?")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? "")
              .join("")}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[16px] font-bold leading-snug">
                {customer?.name ?? "Customer Overview"}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                {customer?.code && (
                  <span className="font-mono">{customer.code}</span>
                )}
                {customer && (
                  <Badge
                    variant="secondary"
                    className="h-4 px-1.5 text-[10px] capitalize"
                  >
                    {customer.customerType}
                  </Badge>
                )}
                {customer?.status === "blocked" && (
                  <Badge variant="destructive" className="h-4 px-1.5 text-[10px]">
                    Blocked
                  </Badge>
                )}
              </div>
            </div>
            {behavior && <RiskBadge riskLevel={behavior.riskLevel} />}
          </div>

          {customer &&
            (customer.phone ||
              customer.email ||
              customer.address ||
              customer.city) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted-foreground">
                {customer.phone && (
                  <a
                    href={`tel:${customer.phone}`}
                    className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary"
                  >
                    <Phone className="size-3 shrink-0 text-muted-foreground" />
                    <span className="tabular-nums">{customer.phone}</span>
                  </a>
                )}
                {customer.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="size-3 shrink-0" />
                    <span className="truncate">{customer.email}</span>
                  </span>
                )}
                {(customer.address || customer.city) && (
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="size-3 shrink-0" />
                    <span className="truncate">
                      {[customer.address, customer.city]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </span>
                )}
              </div>
            )}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {isLoading || !data ? (
          <div className="flex flex-col gap-4 p-5">
            <Skeleton className="h-24 rounded-2xl" />
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
            <Skeleton className="h-44 rounded-2xl" />
          </div>
        ) : !customer ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Customer not found.
            </div>
          ) : (
            <div className="flex flex-col gap-4 p-5">

              {/* Order Trend Chart (first, replacing linear progress bar) */}
              {data?.hasOrdersApp && behavior && (() => {
                const totalFinal =
                  behavior.deliveredCount +
                  behavior.cancelledCount +
                  behavior.returnedCount;
                const dPct =
                  totalFinal > 0
                    ? Math.round((behavior.deliveredCount / totalFinal) * 100)
                    : 0;
                const cPct =
                  totalFinal > 0
                    ? Math.round((behavior.cancelledCount / totalFinal) * 100)
                    : 0;
                const rPct =
                  totalFinal > 0
                    ? Math.round((behavior.returnedCount / totalFinal) * 100)
                    : 0;
                if (trendData.length < 2) return null;
                return (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-card p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        Order Trend
                      </span>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-medium tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          Delivered {dPct}%
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <span className="size-1.5 rounded-full bg-amber-500" />
                          Cancelled {cPct}%
                        </span>
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <span className="size-1.5 rounded-full bg-rose-500" />
                          Returned {rPct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-[145px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={trendData}
                          margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="custDeliveredGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#10b981"
                                stopOpacity={0.28}
                              />
                              <stop
                                offset="100%"
                                stopColor="#10b981"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="custCancelledGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#f59e0b"
                                stopOpacity={0.24}
                              />
                              <stop
                                offset="100%"
                                stopColor="#f59e0b"
                                stopOpacity={0}
                              />
                            </linearGradient>
                            <linearGradient
                              id="custReturnedGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#f43f5e"
                                stopOpacity={0.24}
                              />
                              <stop
                                offset="100%"
                                stopColor="#f43f5e"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="var(--border)"
                            strokeOpacity={0.5}
                          />
                          <XAxis
                            dataKey="label"
                            tick={{
                              fontSize: 10,
                              fill: "var(--muted-foreground)",
                            }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{
                              fontSize: 10,
                              fill: "var(--muted-foreground)",
                            }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              fontSize: 11,
                              borderRadius: 10,
                              border: "1px solid var(--border)",
                              backgroundColor: "var(--card)",
                              color: "var(--foreground)",
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="delivered"
                            name="Delivered"
                            stroke="#10b981"
                            strokeWidth={2}
                            fill="url(#custDeliveredGrad)"
                          />
                          <Area
                            type="monotone"
                            dataKey="cancelled"
                            name="Cancelled"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            fill="url(#custCancelledGrad)"
                          />
                          <Area
                            type="monotone"
                            dataKey="returned"
                            name="Returned"
                            stroke="#f43f5e"
                            strokeWidth={2}
                            fill="url(#custReturnedGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                );
              })()}

              {/* Financial KPI Row (matching Chat Customer Snapshot 2x2 style) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-gradient-to-br from-emerald-500/[0.06] to-transparent p-3.5 transition-colors hover:border-emerald-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Total Spent
                    </span>
                    <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" />
                    </span>
                  </div>
                  <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                    {formatMoney(customer.totalSpent, currency)}
                  </div>
                </div>

                <div
                  className={`flex flex-col gap-2.5 rounded-xl border border-border/60 bg-gradient-to-br p-3.5 transition-colors ${
                    customer.dueBalance > 0
                      ? "from-amber-500/[0.08] to-transparent hover:border-amber-500/30"
                      : "from-blue-500/[0.06] to-transparent hover:border-blue-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Due Balance
                    </span>
                    <span
                      className={`flex size-7 items-center justify-center rounded-lg ${
                        customer.dueBalance > 0
                          ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                          : "bg-blue-500/12 text-blue-600 dark:text-blue-400"
                      }`}
                    >
                      <AlertTriangle className="size-3.5" />
                    </span>
                  </div>
                  <div
                    className={`text-[18px] font-bold leading-none tabular-nums tracking-tight ${
                      customer.dueBalance > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : ""
                    }`}
                  >
                    {formatMoney(customer.dueBalance, currency)}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-gradient-to-br from-violet-500/[0.06] to-transparent p-3.5 transition-colors hover:border-violet-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Avg Order
                    </span>
                    <span className="flex size-7 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
                      <ShoppingBag className="size-3.5" />
                    </span>
                  </div>
                  <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                    {formatMoney(behavior?.avgOrderValue ?? 0, currency)}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-gradient-to-br from-sky-500/[0.06] to-transparent p-3.5 transition-colors hover:border-sky-500/30">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Loyalty Pts
                    </span>
                    <span className="flex size-7 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
                      <Sparkles className="size-3.5" />
                    </span>
                  </div>
                  <div className="text-[18px] font-bold leading-none tabular-nums tracking-tight">
                    {Math.round(customer.loyaltyPoints).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Order Behavior KPI Cards (same fresh style right under Financial KPIs) */}
              {data?.hasOrdersApp && behavior && (
                <>
                  <div className="grid grid-cols-4 gap-2">
                    <div className="flex flex-col gap-1.5 rounded-xl border border-border/60 bg-gradient-to-br from-slate-500/[0.06] to-transparent p-2.5 transition-colors hover:border-slate-500/30">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-muted-foreground">
                          Total
                        </span>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-slate-500/12 text-slate-600 dark:text-slate-300">
                          <Package className="size-3" />
                        </span>
                      </div>
                      <div className="text-[16px] font-bold leading-none tabular-nums tracking-tight">
                        {behavior.totalOrders}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 rounded-xl border border-border/60 bg-gradient-to-br from-emerald-500/[0.06] to-transparent p-2.5 transition-colors hover:border-emerald-500/30">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-muted-foreground">
                          Delivered
                        </span>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3" />
                        </span>
                      </div>
                      <div className="text-[16px] font-bold leading-none tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                        {behavior.deliveredCount}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 rounded-xl border border-border/60 bg-gradient-to-br from-amber-500/[0.06] to-transparent p-2.5 transition-colors hover:border-amber-500/30">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-muted-foreground">
                          Cancelled
                        </span>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-amber-500/12 text-amber-600 dark:text-amber-400">
                          <XCircle className="size-3" />
                        </span>
                      </div>
                      <div className="text-[16px] font-bold leading-none tabular-nums tracking-tight text-amber-600 dark:text-amber-400">
                        {behavior.cancelledCount}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 rounded-xl border border-border/60 bg-gradient-to-br from-rose-500/[0.06] to-transparent p-2.5 transition-colors hover:border-rose-500/30">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] font-medium text-muted-foreground">
                          Returned
                        </span>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-400">
                          <RotateCcw className="size-3" />
                        </span>
                      </div>
                      <div className="text-[16px] font-bold leading-none tabular-nums tracking-tight text-rose-600 dark:text-rose-400">
                        {behavior.returnedCount}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Tabs: Products | Orders | Cancellations */}
              {data?.hasOrdersApp ? (
                <div className="flex flex-col">
                  <div className="flex items-center border-b border-border/70">
                    {(
                      [
                        { id: "products", label: "Products", count: products.length },
                        { id: "orders", label: "Orders", count: orders.length },
                        { id: "cancellations", label: "Cancels", count: badOrders.length },
                      ] as const
                    ).map((item) => {
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`relative -mb-px flex flex-1 cursor-pointer items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs transition-colors ${
                            active
                              ? "border-primary font-semibold text-foreground"
                              : "border-transparent font-medium text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <span>{item.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                              active
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {item.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {tab === "products" && (
                    <div className="mt-3">
                    {products.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/70 px-4 py-8 text-center text-xs text-muted-foreground">
                        <ShoppingBag className="mx-auto mb-2 size-5 opacity-60" />
                        No purchased products recorded yet.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {products.map((prod: CustomerOverviewProduct) => (
                          <button
                            key={prod.key}
                            type="button"
                            onClick={() =>
                              Drawer.open("products:view", {
                                productId: prod.productId ?? undefined,
                                productName: prod.name,
                              })
                            }
                            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-card px-3.5 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/30"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <ShoppingBag className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-medium text-foreground">
                                {prod.name}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {prod.variantTitle
                                  ? `${prod.variantTitle} · `
                                  : ""}
                                {prod.ordersCount} order
                                {prod.ordersCount === 1 ? "" : "s"} · Last{" "}
                                {formatShortDate(prod.lastBoughtAt)}
                              </div>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <div className="text-[13px] font-semibold">
                                {formatMoney(prod.totalSpent, currency)}
                              </div>
                              <span className="inline-block rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                {prod.qty}×
                              </span>
                            </div>
                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                          </button>
                        ))}
                      </div>
                    )}
                    </div>
                  )}

                  {tab === "orders" && (
                    <div className="mt-3">
                    {orders.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/70 px-4 py-8 text-center text-xs text-muted-foreground">
                        <Package className="mx-auto mb-2 size-5 opacity-60" />
                        No orders found for this customer.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {orders.map((ord: CustomerOverviewOrder) => (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() =>
                              Drawer.open("orders:view", { orderId: ord.id })
                            }
                            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border/60 bg-card px-3.5 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-muted/30"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <Package className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-semibold text-foreground">
                                {ord.orderNumber}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {ord.itemsCount} item
                                {ord.itemsCount === 1 ? "" : "s"} ·{" "}
                                {formatShortDate(ord.createdAt)} ·{" "}
                                <span className="capitalize">
                                  {ord.paymentStatus}
                                </span>
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="text-[13px] font-semibold tabular-nums">
                                {formatMoney(ord.grandTotal, currency)}
                              </div>
                              <OrderStatusPill status={ord.status} />
                            </div>
                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                          </button>
                        ))}
                      </div>
                    )}
                    </div>
                  )}

                  {tab === "cancellations" && (
                    <div className="mt-3">
                    {badOrders.length === 0 ? (
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-8 text-center text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="mx-auto mb-2 size-5" />
                        Clean record — no cancelled or returned orders!
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {badOrders.map((ord: CustomerOverviewOrder) => (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() =>
                              Drawer.open("orders:view", { orderId: ord.id })
                            }
                            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-destructive/20 bg-destructive/[0.03] px-3.5 py-2.5 text-left transition-colors hover:border-destructive/40 hover:bg-destructive/[0.06]"
                          >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                              <XCircle className="size-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-semibold text-foreground">
                                {ord.orderNumber}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                {formatShortDate(ord.createdAt)}
                                {ord.note ? ` · ${ord.note}` : ""}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="text-[13px] font-semibold tabular-nums">
                                {formatMoney(ord.grandTotal, currency)}
                              </div>
                              <OrderStatusPill status={ord.status} />
                            </div>
                            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                          </button>
                        ))}
                      </div>
                    )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-muted/40 px-4 py-6 text-center text-xs text-muted-foreground">
                  Install the <strong>Orders</strong> app to see delivery
                  reliability, cancellation history &amp; purchased products.
                </div>
              )}

              {customer.note && (
                <div className="rounded-2xl bg-muted/40 px-4 py-3">
                  <div className="mb-1 text-[11px] font-semibold text-muted-foreground">
                    Customer Note
                  </div>
                  <p className="text-xs leading-relaxed whitespace-pre-wrap">
                    {customer.note}
                  </p>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
    </div>
  );
}
