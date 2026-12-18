import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  Users,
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
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  XAxis,
  YAxis,
  type ChartConfig,
} from "xanos/ui";
import {
  EMPTY_CUSTOMER_META,
  fetchAllOrgCustomersSummary,
  fetchCustomersMeta,
} from "../lib/customerData";
import {
  buildWhatsAppDueUrl,
  computeCreditStatus,
  CUSTOMER_STATUS_META,
  CUSTOMER_TYPE_META,
  formatDateTime,
  formatMoney,
  type CustomerRow,
} from "../lib/customerUtils";
import { CustomerBalanceDrawer } from "../partials/CustomerBalanceDrawer";
import { CustomerDrawer } from "../partials/CustomerDrawer";
import { customersPermission } from "../permission";

const SEGMENT_VALUE_CONFIG = {
  totalSpent: {
    label: "Total Spent",
    color: "var(--chart-2)",
  },
  dueBalance: {
    label: "Due Balance",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

type DirectoryTab = "spenders" | "credit_alerts" | "inactive" | "recent";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export default function CustomersOverviewPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = customersPermission.has("create");
  const canEdit = customersPermission.has("edit");
  const canAdjustBalance = customersPermission.has("adjust_balance");

  const [segmentFilter, setSegmentFilter] = useState<string>("all");
  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>("spenders");
  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(
    null,
  );
  const [balanceOpen, setBalanceOpen] = useState(false);
  const [balanceCustomer, setBalanceCustomer] = useState<CustomerRow | null>(
    null,
  );

  const jumpToTab = (tab: DirectoryTab) => {
    setDirectoryTab(tab);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const {
    data: metaRaw,
    isLoading: isMetaLoading,
    reload: reloadMeta,
  } = useSync(() => fetchCustomersMeta(orgId), [orgId]);

  const {
    data: customersRaw,
    isLoading: isCustomersLoading,
    reload: reloadCustomers,
  } = useSync(() => fetchAllOrgCustomersSummary(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_CUSTOMER_META;
  const allCustomers = customersRaw ?? [];
  const isLoading = isMetaLoading || isCustomersLoading;

  const scopedCustomers = useMemo(() => {
    if (segmentFilter === "all") return allCustomers;
    return allCustomers.filter((c) => c.customerType === segmentFilter);
  }, [allCustomers, segmentFilter]);

  const stats = useMemo(() => {
    let totalDue = 0;
    let totalStoreCredit = 0;
    let totalSpent = 0;
    let totalOrders = 0;
    let totalPoints = 0;
    let vipCount = 0;
    let wholesaleCount = 0;
    let retailCount = 0;
    let activeCount = 0;
    let blockedCount = 0;
    let inactiveCount = 0;

    const debtors: CustomerRow[] = [];
    const creditAlerts: CustomerRow[] = [];
    const inactiveList: CustomerRow[] = [];
    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    for (const c of scopedCustomers) {
      if (c.dueBalance > 0) {
        totalDue += c.dueBalance;
        debtors.push(c);
      } else if (c.dueBalance < 0) {
        totalStoreCredit += Math.abs(c.dueBalance);
      }
      totalSpent += c.totalSpent;
      totalOrders += c.ordersCount;
      if (c.loyaltyPoints > 0) totalPoints += c.loyaltyPoints;

      if (c.customerType === "vip") vipCount++;
      else if (c.customerType === "wholesale") wholesaleCount++;
      else retailCount++;

      if (c.status === "active") activeCount++;
      else if (c.status === "blocked") blockedCount++;
      else inactiveCount++;

      if (computeCreditStatus(c.dueBalance, c.creditLimit) !== "ok") {
        creditAlerts.push(c);
      }

      const lastMs = c.lastOrderAt ? new Date(c.lastOrderAt).getTime() : NaN;
      if (
        c.status === "inactive" ||
        !Number.isFinite(lastMs) ||
        nowMs - lastMs > thirtyDaysMs
      ) {
        inactiveList.push(c);
      }
    }

    debtors.sort((a, b) => b.dueBalance - a.dueBalance);
    creditAlerts.sort((a, b) => {
      const aRatio = a.creditLimit > 0 ? a.dueBalance / a.creditLimit : 0;
      const bRatio = b.creditLimit > 0 ? b.dueBalance / b.creditLimit : 0;
      return bRatio - aRatio;
    });
    const spenders = [...scopedCustomers].sort(
      (a, b) => b.totalSpent - a.totalSpent,
    );
    const recent = [...scopedCustomers].sort((a, b) => b.id - a.id);

    const collectionRatio =
      totalSpent > 0
        ? Math.min(100, Math.max(0, ((totalSpent - totalDue) / totalSpent) * 100))
        : 100;

    return {
      totalCustomers: scopedCustomers.length,
      totalDue: Number(totalDue.toFixed(2)),
      totalStoreCredit: Number(totalStoreCredit.toFixed(2)),
      totalSpent: Number(totalSpent.toFixed(2)),
      totalOrders,
      totalPoints: Number(totalPoints.toFixed(2)),
      vipCount,
      wholesaleCount,
      retailCount,
      activeCount,
      blockedCount,
      inactiveCount,
      debtors,
      creditAlerts,
      spenders,
      recent,
      inactiveList,
      collectionRatio,
    };
  }, [scopedCustomers]);

  const segmentBarData = useMemo(() => {
    const map = new Map<
      "retail" | "wholesale" | "vip",
      { label: string; totalSpent: number; dueBalance: number }
    >([
      ["retail", { label: "Retail", totalSpent: 0, dueBalance: 0 }],
      ["wholesale", { label: "Wholesale", totalSpent: 0, dueBalance: 0 }],
      ["vip", { label: "VIP", totalSpent: 0, dueBalance: 0 }],
    ]);
    for (const c of scopedCustomers) {
      const row = map.get(c.customerType)!;
      row.totalSpent = Number((row.totalSpent + c.totalSpent).toFixed(2));
      if (c.dueBalance > 0) {
        row.dueBalance = Number((row.dueBalance + c.dueBalance).toFixed(2));
      }
    }
    return Array.from(map.values());
  }, [scopedCustomers]);

  const cityList = useMemo(() => {
    const map = new Map<string, { city: string; count: number; due: number }>();
    for (const c of scopedCustomers) {
      const key = c.city?.trim() || "Unspecified";
      const cur = map.get(key) ?? { city: key, count: 0, due: 0 };
      cur.count += 1;
      if (c.dueBalance > 0) cur.due += c.dueBalance;
      map.set(key, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [scopedCustomers]);

  if (!workspace) return null;
  const { org, branch } = workspace;
  const currency = org.currency ?? "USD";
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/customers`;
  const listHref = `${baseHref}/list`;
  const ledgerHref = `${baseHref}/ledger`;

  const reloadAll = () => {
    void reloadMeta();
    void reloadCustomers();
  };

  const openCreate = () => {
    setEditingCustomer(null);
    setDrawerOpen(true);
  };

  const openBalance = (row: CustomerRow) => {
    setBalanceCustomer(row);
    setBalanceOpen(true);
  };

  const topDebtors = stats.debtors.slice(0, 5);
  const maxCityCount = Math.max(1, ...cityList.map((c) => c.count));
  const totalForPct = Math.max(1, stats.totalCustomers);

  const tableRows =
    directoryTab === "spenders"
      ? stats.spenders.slice(0, 8)
      : directoryTab === "credit_alerts"
        ? stats.creditAlerts.slice(0, 8)
        : directoryTab === "inactive"
          ? stats.inactiveList.slice(0, 8)
          : stats.recent.slice(0, 8);

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Customers Overview"
        description={
          <>
            Track receivables, top accounts, and follow-ups for {org.name}
          </>
        }
        actions={
          canCreate ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="Add Customer"
              title="Add Customer"
              onClick={openCreate}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">Add Customer</span>
            </Button>
          ) : undefined
        }
      >
        <Select
          value={segmentFilter}
          onValueChange={(v) => setSegmentFilter(v ?? "all")}
        >
          <SelectTrigger size="sm" className="w-[140px] bg-card sm:w-40">
            <SelectValue>
              {segmentFilter === "all"
                ? "All Segments"
                : (CUSTOMER_TYPE_META[
                    segmentFilter as keyof typeof CUSTOMER_TYPE_META
                  ]?.label ?? "All Segments")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Segments</SelectItem>
            <SelectItem value="retail">Retail</SelectItem>
            <SelectItem value="wholesale">Wholesale</SelectItem>
            <SelectItem value="vip">VIP</SelectItem>
          </SelectContent>
        </Select>
      </SectionPageHeader>

      {!isLoading && allCustomers.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No customers yet</EmptyTitle>
            <EmptyDescription>
              Add your first customer to track receivables, credit limits, and
              repeat buyers.
            </EmptyDescription>
          </EmptyHeader>
          {canCreate && (
            <EmptyContent>
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus data-icon="inline-start" />
                Add Customer
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          {/* Band 1: Unified Metrics Strip (2/3) + Attention Queue (1/3) */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Account Summary
                  </CardTitle>
                  <CardDescription>
                    {stats.collectionRatio.toFixed(0)}% of lifetime sales collected
                    {stats.totalStoreCredit > 0
                      ? ` · ${formatMoney(stats.totalStoreCredit, currency)} store credit held`
                      : ""}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => navigate(ledgerHref)}
                >
                  Ledger
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:divide-x">
                <div className="flex flex-col gap-1 sm:pr-3">
                  <span className="text-xs text-muted-foreground">
                    Customers
                  </span>
                  {isLoading ? (
                    <Skeleton className="h-7 w-14" />
                  ) : (
                    <span className="font-mono text-2xl font-semibold tracking-tight">
                      {stats.totalCustomers}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {stats.activeCount} active
                  </span>
                </div>

                <div className="flex flex-col gap-1 sm:px-4">
                  <span className="text-xs text-muted-foreground">
                    Receivable Due
                  </span>
                  {isLoading ? (
                    <Skeleton className="h-7 w-24" />
                  ) : (
                    <span className="font-mono text-xl font-semibold tracking-tight text-destructive sm:text-2xl">
                      {formatMoney(stats.totalDue, currency)}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {stats.debtors.length} debtor
                    {stats.debtors.length === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="flex flex-col gap-1 sm:px-4">
                  <span className="text-xs text-muted-foreground">
                    Lifetime Sales
                  </span>
                  {isLoading ? (
                    <Skeleton className="h-7 w-24" />
                  ) : (
                    <span className="font-mono text-xl font-semibold tracking-tight sm:text-2xl">
                      {formatMoney(stats.totalSpent, currency)}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {stats.totalOrders} orders
                  </span>
                </div>

                <div className="flex flex-col gap-1 sm:pl-4">
                  <span className="text-xs text-muted-foreground">
                    Loyalty Points
                  </span>
                  {isLoading ? (
                    <Skeleton className="h-7 w-16" />
                  ) : (
                    <span className="font-mono text-2xl font-semibold tracking-tight">
                      {stats.totalPoints}
                    </span>
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    Reward pts
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="gap-0 pb-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Needs Action
                </CardTitle>
                <CardDescription>Quick owner checklist</CardDescription>
              </CardHeader>
              <CardContent className="divide-y px-5">
                <button
                  type="button"
                  onClick={() => jumpToTab("credit_alerts")}
                  className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-foreground"
                >
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ShieldAlert className="size-3.5 text-rose-500" />
                    Credit limit alerts
                  </span>
                  <span className="font-mono text-sm font-semibold">
                    {stats.creditAlerts.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(listHref)}
                  className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-foreground"
                >
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <AlertTriangle className="size-3.5 text-amber-500" />
                    Blocked accounts
                  </span>
                  <span className="font-mono text-sm font-semibold">
                    {stats.blockedCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToTab("inactive")}
                  className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-foreground"
                >
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="size-3.5 text-sky-500" />
                    30d+ follow-up
                  </span>
                  <span className="font-mono text-sm font-semibold">
                    {stats.inactiveList.length}
                  </span>
                </button>
              </CardContent>
            </Card>
          </div>

          {/* Band 2: Actionable Due Collection Queue (5) + Segment Performance & Mix (7) */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="gap-0 pb-0 lg:col-span-5">
              <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
                <div>
                  <CardTitle className="text-sm font-medium">
                    Due Collection Queue
                  </CardTitle>
                  <CardDescription>
                    Highest pending balances ready for follow-up
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => navigate(listHref)}
                >
                  View all
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>
              <CardContent className="px-0">
                {topDebtors.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CheckCircle2 />
                      </EmptyMedia>
                      <EmptyTitle>All dues settled</EmptyTitle>
                      <EmptyDescription>
                        No customer currently has an open receivable balance.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <div className="divide-y">
                    {topDebtors.map((c) => {
                      const creditStatus = computeCreditStatus(
                        c.dueBalance,
                        c.creditLimit,
                      );
                      const waUrl = c.phone
                        ? buildWhatsAppDueUrl({
                            phone: c.phone,
                            customerName: c.name,
                            dueAmount: c.dueBalance,
                            orgName: org.name,
                            currency,
                          })
                        : null;
                      return (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-3 px-5 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                              {getInitials(c.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-medium">
                                  {c.name}
                                </span>
                                {creditStatus !== "ok" && (
                                  <Badge
                                    variant={
                                      creditStatus === "over_limit"
                                        ? "destructive"
                                        : "warning"
                                    }
                                    className="text-[10px]"
                                  >
                                    {creditStatus === "over_limit"
                                      ? "Over"
                                      : "Near"}
                                  </Badge>
                                )}
                              </div>
                              <div className="font-mono text-xs text-destructive">
                                Due {formatMoney(c.dueBalance, currency)}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {c.phone && (
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                title={`Call ${c.phone}`}
                                aria-label={`Call ${c.name}`}
                                onClick={() => {
                                  window.location.href = `tel:${c.phone}`;
                                }}
                              >
                                <Phone className="size-3.5 text-muted-foreground" />
                              </Button>
                            )}
                            {waUrl && (
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                title="Send WhatsApp due reminder"
                                aria-label={`WhatsApp ${c.name}`}
                                onClick={() =>
                                  window.open(
                                    waUrl,
                                    "_blank",
                                    "noopener,noreferrer",
                                  )
                                }
                              >
                                <MessageCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                              </Button>
                            )}
                            {canAdjustBalance && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2.5 text-xs"
                                onClick={() => openBalance(c)}
                              >
                                Collect
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Revenue vs Receivable by Segment
                </CardTitle>
                <CardDescription>
                  Compare lifetime spend and open due across buyer tiers ({currency})
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <ChartContainer
                  config={SEGMENT_VALUE_CONFIG}
                  className="h-[200px] w-full"
                >
                  <BarChart data={segmentBarData}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="totalSpent"
                      fill="var(--color-totalSpent)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="dueBalance"
                      fill="var(--color-dueBalance)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>

                {/* Inline compact segment composition bar (no extra donut card) */}
                <div className="flex flex-col gap-2 border-t pt-3">
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-[var(--chart-1)]"
                      style={{
                        width: `${(stats.retailCount / totalForPct) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[var(--chart-3)]"
                      style={{
                        width: `${(stats.wholesaleCount / totalForPct) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-[var(--chart-2)]"
                      style={{
                        width: `${(stats.vipCount / totalForPct) * 100}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[var(--chart-1)]" />
                      Retail: <strong className="text-foreground">{stats.retailCount}</strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[var(--chart-3)]" />
                      Wholesale: <strong className="text-foreground">{stats.wholesaleCount}</strong>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[var(--chart-2)]" />
                      VIP: <strong className="text-foreground">{stats.vipCount}</strong>
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Band 3: Top Cities Breakdown (4) + Tabbed Leaderboard Table (8) */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Top Cities &amp; Areas
                </CardTitle>
                <CardDescription>
                  Customer concentration by location
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {cityList.length === 0 ? (
                  <p className="py-6 text-xs text-muted-foreground">
                    No customer cities recorded yet.
                  </p>
                ) : (
                  cityList.map((item) => (
                    <div key={item.city} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium">
                          <MapPin className="size-3 text-muted-foreground" />
                          {item.city}
                        </span>
                        <span className="font-mono text-muted-foreground">
                          {item.count}
                          {item.due > 0
                            ? ` · Due ${formatMoney(item.due, currency)}`
                            : ""}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{
                            width: `${(item.count / maxCityCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card ref={tableSectionRef} className="gap-0 pb-0 lg:col-span-8">
              <CardHeader className="flex flex-col items-stretch justify-between gap-2.5 border-b pb-3 sm:flex-row sm:items-center">
                <Tabs
                  value={directoryTab}
                  onValueChange={(v) => setDirectoryTab(v as DirectoryTab)}
                  className="min-w-0 flex-1"
                >
                  <TabsList variant="line">
                    <TabsTrigger value="spenders" className="px-3">
                      Top Spenders
                    </TabsTrigger>
                    <TabsTrigger value="credit_alerts" className="px-3">
                      Credit Alerts ({stats.creditAlerts.length})
                    </TabsTrigger>
                    <TabsTrigger value="inactive" className="px-3">
                      Follow-Up ({stats.inactiveList.length})
                    </TabsTrigger>
                    <TabsTrigger value="recent" className="px-3">
                      Recent
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 self-end gap-1 px-2 text-xs text-muted-foreground sm:self-auto"
                  onClick={() => navigate(listHref)}
                >
                  All Customers
                  <ArrowRight className="size-3" />
                </Button>
              </CardHeader>

              <CardContent className="px-0">
                {tableRows.length === 0 ? (
                  <Empty className="py-10">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CheckCircle2 />
                      </EmptyMedia>
                      <EmptyTitle>No customers in this view</EmptyTitle>
                      <EmptyDescription>
                        Everything looks clear for the selected filter.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Segment</TableHead>
                        <TableHead>Orders</TableHead>
                        <TableHead>Total Spent</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tableRows.map((c) => {
                        const typeMeta = CUSTOMER_TYPE_META[c.customerType];
                        const statusMeta = CUSTOMER_STATUS_META[c.status];
                        return (
                          <TableRow key={c.id}>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-medium">{c.name}</span>
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {c.phone || c.city || c.code || "—"}
                                  {c.lastOrderAt
                                    ? ` · ${formatDateTime(c.lastOrderAt)}`
                                    : ""}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <Badge variant={typeMeta.variant}>
                                  {typeMeta.label}
                                </Badge>
                                {c.status !== "active" && (
                                  <Badge variant={statusMeta.variant}>
                                    {statusMeta.label}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {c.ordersCount}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-medium">
                              {formatMoney(c.totalSpent, currency)}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  canAdjustBalance
                                    ? openBalance(c)
                                    : (setEditingCustomer(c),
                                      setDrawerOpen(true))
                                }
                              >
                                {canAdjustBalance
                                  ? "Ledger"
                                  : canEdit
                                    ? "Edit"
                                    : "View"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <CustomerDrawer
        open={drawerOpen}
        orgId={orgId}
        userId={user.id}
        defaultBranchId={branchId}
        currency={currency}
        branches={meta.branches}
        customer={editingCustomer}
        readOnly={Boolean(editingCustomer && !canEdit)}
        onOpenChange={setDrawerOpen}
        onSaved={() => reloadAll()}
      />

      <CustomerBalanceDrawer
        open={balanceOpen}
        orgId={orgId}
        orgName={org.name}
        branchId={branchId}
        userId={user.id}
        currency={currency}
        customer={balanceCustomer}
        canAdjust={canAdjustBalance}
        onOpenChange={setBalanceOpen}
        onSaved={() => reloadAll()}
      />
    </div>
  );
}
