import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useSync } from "xansync";
import {
  Badge,
  ScrollArea,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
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

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-0">
      {/* Compact Customer Identity + Risk Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b px-5 py-3.5">
        <div className="min-w-0">
          <div className="truncate text-[16px] font-bold">
            {customer?.name ?? "Customer Overview"}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {customer?.code && <span>{customer.code}</span>}
            {customer && (
              <Badge variant="secondary" className="text-[10px] capitalize">
                {customer.customerType}
              </Badge>
            )}
            {customer?.status === "blocked" && (
              <Badge variant="destructive" className="text-[10px]">
                Blocked
              </Badge>
            )}
          </div>
        </div>
        {behavior && <RiskBadge riskLevel={behavior.riskLevel} />}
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
              {/* Contact Details */}
              {(customer.phone ||
                customer.email ||
                customer.address ||
                customer.city) && (
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 rounded-2xl bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                  {customer.phone && (
                    <span className="inline-flex items-center gap-1.5 text-foreground">
                      <Phone className="size-3.5 text-muted-foreground" />
                      {customer.phone}
                    </span>
                  )}
                  {customer.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="size-3.5" />
                      {customer.email}
                    </span>
                  )}
                  {(customer.address || customer.city) && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5" />
                      {[customer.address, customer.city]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </div>
              )}

              {/* Financial KPI Row */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Total Spent
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums">
                    {formatMoney(customer.totalSpent, currency)}
                  </div>
                </div>
                <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Due Balance
                  </div>
                  <div
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      customer.dueBalance > 0
                        ? "text-amber-600 dark:text-amber-400"
                        : ""
                    }`}
                  >
                    {formatMoney(customer.dueBalance, currency)}
                  </div>
                </div>
                <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Avg Order
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums">
                    {formatMoney(behavior?.avgOrderValue ?? 0, currency)}
                  </div>
                </div>
                <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Loyalty Pts
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums">
                    {Math.round(customer.loyaltyPoints).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Delivery Behavior & Cancellation Ratio */}
              {data?.hasOrdersApp && behavior && (
                <div className="flex flex-col gap-3 rounded-2xl bg-muted/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold">
                      Order Behavior &amp; Reliability
                    </div>
                    {behavior.successRate !== null && (
                      <span className="text-xs font-bold tabular-nums">
                        {behavior.successRate}% success
                      </span>
                    )}
                  </div>

                  {behavior.successRate !== null && (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-background">
                      <div
                        className={`h-full rounded-full transition-all ${
                          behavior.riskLevel === "trusted"
                            ? "bg-emerald-500"
                            : behavior.riskLevel === "moderate"
                              ? "bg-amber-500"
                              : "bg-destructive"
                        }`}
                        style={{ width: `${behavior.successRate}%` }}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-xl bg-background py-2">
                      <div className="text-sm font-bold tabular-nums">
                        {behavior.totalOrders}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Total
                      </div>
                    </div>
                    <div className="rounded-xl bg-background py-2">
                      <div className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {behavior.deliveredCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Delivered
                      </div>
                    </div>
                    <div className="rounded-xl bg-background py-2">
                      <div className="text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {behavior.cancelledCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Cancelled
                      </div>
                    </div>
                    <div className="rounded-xl bg-background py-2">
                      <div className="text-sm font-bold tabular-nums text-destructive">
                        {behavior.returnedCount}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Returned
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Tabs: Products | Orders | Cancellations */}
              {data?.hasOrdersApp ? (
                <Tabs value={tab} onValueChange={setTab}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="products" className="text-xs">
                      Products ({products.length})
                    </TabsTrigger>
                    <TabsTrigger value="orders" className="text-xs">
                      Orders ({orders.length})
                    </TabsTrigger>
                    <TabsTrigger value="cancellations" className="text-xs">
                      Cancels ({badOrders.length})
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="products" className="mt-3">
                    {products.length === 0 ? (
                      <div className="rounded-2xl bg-muted/40 px-4 py-8 text-center text-xs text-muted-foreground">
                        <ShoppingBag className="mx-auto mb-2 size-5 opacity-60" />
                        No purchased products recorded yet.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {products.map((prod: CustomerOverviewProduct) => (
                          <div
                            key={prod.key}
                            className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3.5 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-medium">
                                {prod.name}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {prod.variantTitle ? `${prod.variantTitle} · ` : ""}
                                {prod.ordersCount} order
                                {prod.ordersCount === 1 ? "" : "s"} · Last{" "}
                                {formatShortDate(prod.lastBoughtAt)}
                              </div>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <div className="text-[13px] font-semibold">
                                {formatMoney(prod.totalSpent, currency)}
                              </div>
                              <span className="inline-block rounded-full bg-background px-2 py-0 text-[10px] font-semibold">
                                {prod.qty}×
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="orders" className="mt-3">
                    {orders.length === 0 ? (
                      <div className="rounded-2xl bg-muted/40 px-4 py-8 text-center text-xs text-muted-foreground">
                        <Package className="mx-auto mb-2 size-5 opacity-60" />
                        No orders found for this customer.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {orders.map((ord: CustomerOverviewOrder) => (
                          <div
                            key={ord.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold">
                                {ord.orderNumber}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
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
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="cancellations" className="mt-3">
                    {badOrders.length === 0 ? (
                      <div className="rounded-2xl bg-emerald-500/10 px-4 py-8 text-center text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="mx-auto mb-2 size-5" />
                        Clean record — no cancelled or returned orders!
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {badOrders.map((ord: CustomerOverviewOrder) => (
                          <div
                            key={ord.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-destructive/5 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[13px] font-semibold">
                                {ord.orderNumber}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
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
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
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
