import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { extractRelationId, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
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
import { CustomerModel } from "@xanos/customers/db";
import { SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyClaimModel,
  WarrantyModel,
  type WarrantyStatus,
  type WarrantyType,
} from "../../db";
import {
  WARRANTY_DIRECTION_META,
  WARRANTY_STATUS_META,
  WARRANTY_STATUS_ORDER,
  addDaysYmd,
  formatShortDate,
  getTodayYmd,
  isWarrantyClosed,
  isWarrantyOverdue,
} from "../../lib/warrantyUtils";

const STATUS_CHART_CONFIG = {
  count: {
    label: "Claims",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

const TYPE_CHART_CONFIG = {
  products: {
    label: "Products",
    color: "var(--chart-2)",
  },
  issued: {
    label: "Issued",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

type ClaimTab = "all" | "active" | "overdue" | "closed";

function buildSparkline(values: number[], size = 8): number[] {
  if (values.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (values.length === 1) return [values[0]!, values[0]!];
  if (values.length <= size) return values;
  const out: number[] = [];
  const step = values.length / size;
  for (let i = 0; i < size; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    out.push(values.slice(start, end).reduce((a, b) => a + b, 0));
  }
  return out;
}

export default function WarrantyOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";

  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("30d"),
  );
  const [tab, setTab] = useState<ClaimTab>("all");

  const state = useSync(async () => {
    if (!orgId || !branchId) {
      return {
        warranties: [] as any[],
        claims: [] as any[],
        customers: [] as any[],
        suppliers: [] as any[],
      };
    }
    const [warranties, claims, customers, suppliers] = await Promise.all([
      WarrantyModel.find({
        where: { organization: orgId },
        limit: { take: 2000 },
      }).catch(() => []),
      WarrantyClaimModel.find({
        where: { organization: orgId, branch: branchId },
        order: { id: "desc" },
        limit: { take: 1000 },
      }).catch(() => []),
      CustomerModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        limit: { take: 500 },
      }).catch(() => []),
      SupplierModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        limit: { take: 500 },
      }).catch(() => []),
    ]);

    const from = dateRange.from;
    const to = dateRange.to;
    const filtered = ((claims ?? []) as any[]).filter((r) => {
      const d = String(r.givenDate ?? "");
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });

    return {
      warranties: (warranties ?? []) as any[],
      claims: filtered,
      customers: (customers ?? []) as any[],
      suppliers: (suppliers ?? []) as any[],
    };
  }, [orgId, branchId, dateRange.from, dateRange.to]);

  const isLoading = state.isLoading && !state.data;
  const warranties = state.data?.warranties ?? [];
  const claims = state.data?.claims ?? [];

  const customerMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of state.data?.customers ?? []) m.set(Number(c.id), String(c.name));
    return m;
  }, [state.data?.customers]);

  const supplierMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const s of state.data?.suppliers ?? []) m.set(Number(s.id), String(s.name));
    return m;
  }, [state.data?.suppliers]);

  const coverageStats = useMemo(() => {
    const today = getTodayYmd();
    const soonLimit = addDaysYmd(today, 30);

    let productTotal = 0;
    let issuedTotal = 0;
    let issuedActive = 0;
    let expiringSoon = 0;
    let expired = 0;

    const productByType: Record<WarrantyType, number> = {
      brand: 0,
      replacement: 0,
      service: 0,
    };
    const issuedByType: Record<WarrantyType, number> = {
      brand: 0,
      replacement: 0,
      service: 0,
    };

    for (const w of warranties) {
      const t = (w.warrantyType as WarrantyType) || "brand";
      const typeKey: WarrantyType =
        t === "replacement" || t === "service" ? t : "brand";

      if (w.entityType === "product") {
        productTotal += 1;
        productByType[typeKey] += 1;
      } else if (w.entityType === "order_item") {
        issuedTotal += 1;
        issuedByType[typeKey] += 1;
        const exp = w.expiresAt ? String(w.expiresAt) : "";
        if (exp && exp < today) {
          expired += 1;
        } else {
          issuedActive += 1;
          if (exp && exp <= soonLimit) {
            expiringSoon += 1;
          }
        }
      }
    }

    const typeChartData = [
      {
        type: "Brand",
        products: productByType.brand,
        issued: issuedByType.brand,
      },
      {
        type: "Replacement",
        products: productByType.replacement,
        issued: issuedByType.replacement,
      },
      {
        type: "Service",
        products: productByType.service,
        issued: issuedByType.service,
      },
    ];

    return {
      total: productTotal + issuedTotal,
      productTotal,
      issuedTotal,
      issuedActive,
      expiringSoon,
      expired,
      productByType,
      issuedByType,
      typeChartData,
    };
  }, [warranties]);

  const stats = useMemo(() => {
    let active = 0;
    let withSupplier = 0;
    let customerClaims = 0;
    let supplierClaims = 0;
    let overdue = 0;
    let closed = 0;
    let serviceCost = 0;
    const statusCounts = new Map<WarrantyStatus, number>();
    const byDate = new Map<
      string,
      { total: number; active: number; overdue: number; closed: number; cost: number }
    >();

    for (const r of claims) {
      const status = r.status as WarrantyStatus;
      const d = String(r.givenDate ?? "");
      const cost = Number(r.serviceCost ?? 0);
      serviceCost += cost;
      statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);
      if (r.direction === "supplier_send") supplierClaims += 1;
      else customerClaims += 1;

      const bucket = byDate.get(d) ?? {
        total: 0,
        active: 0,
        overdue: 0,
        closed: 0,
        cost: 0,
      };
      bucket.total += 1;
      bucket.cost += cost;

      if (isWarrantyClosed(status)) {
        closed += 1;
        bucket.closed += 1;
      } else {
        active += 1;
        bucket.active += 1;
        if (r.direction === "supplier_send" || status === "sent_to_supplier") {
          withSupplier += 1;
        }
        if (isWarrantyOverdue(String(r.expectedReturnDate ?? ""), status)) {
          overdue += 1;
          bucket.overdue += 1;
        }
      }
      byDate.set(d, bucket);
    }

    const sortedDates = Array.from(byDate.keys()).sort();
    const statusData = WARRANTY_STATUS_ORDER.map((st) => ({
      status: st,
      label: WARRANTY_STATUS_META[st]?.label ?? st,
      count: statusCounts.get(st) ?? 0,
    })).filter((x) => x.count > 0);

    return {
      total: claims.length,
      active,
      withSupplier,
      customerClaims,
      supplierClaims,
      overdue,
      closed,
      serviceCost,
      statusData,
      sparklines: {
        total: buildSparkline(sortedDates.map((d) => byDate.get(d)!.total)),
        active: buildSparkline(sortedDates.map((d) => byDate.get(d)!.active)),
        overdue: buildSparkline(sortedDates.map((d) => byDate.get(d)!.overdue)),
        closed: buildSparkline(sortedDates.map((d) => byDate.get(d)!.closed)),
        cost: buildSparkline(sortedDates.map((d) => byDate.get(d)!.cost)),
      },
    };
  }, [claims]);

  const recentRows = useMemo(() => {
    return claims
      .filter((r) => {
        const status = r.status as WarrantyStatus;
        const closed = isWarrantyClosed(status);
        const overdue = isWarrantyOverdue(String(r.expectedReturnDate ?? ""), status);
        if (tab === "active") return !closed;
        if (tab === "overdue") return overdue;
        if (tab === "closed") return closed;
        return true;
      })
      .slice(0, 10);
  }, [claims, tab]);

  if (!workspace) return null;
  const listHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/warranty`;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Warranty Overview"
        description={`Track warranty claims, supplier returns, and deadlines for ${workspace.branch.name}`}
        actions={
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => navigate(listHref)}
          >
            All Claims
            <ArrowRight className="size-3.5" />
          </Button>
        }
      >
        <DateRangeFilter value={dateRange} onChange={setDateRange} />
      </SectionPageHeader>

      {/* Band 1: Warranty Coverage Summary (All-time live totals) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Covered Products
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400 sm:size-8">
              <PackageCheck className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {coverageStats.productTotal}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {coverageStats.productByType.brand} brand ·{" "}
              {coverageStats.productByType.replacement} repl. ·{" "}
              {coverageStats.productByType.service} service
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Issued Warranties
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
              <ShieldCheck className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {coverageStats.issuedTotal}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {coverageStats.issuedActive} active on sold items
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Expiring Soon
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <CalendarClock className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-amber-600 dark:text-amber-400 sm:text-xl">
                {coverageStats.expiringSoon}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Within next 30 days
            </p>
          </CardContent>
        </Card>

        <Card className="gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Expired Warranties
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <ShieldAlert className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-rose-600 dark:text-rose-400 sm:text-xl">
                {coverageStats.expired}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Past validity period
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Band 2: 5 Claims KPI Cards with Sparklines (date-range filtered) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Claims
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400 sm:size-8">
              <ShieldCheck className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {stats.total}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {stats.withSupplier} with supplier
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={stats.sparklines.total} color="var(--chart-1)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setTab("active")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setTab("active");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Active Claims
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-400 sm:size-8">
              <Truck className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-violet-600 dark:text-violet-400 sm:text-xl">
                {stats.active}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              In progress / awaiting
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={stats.sparklines.active} color="var(--chart-4)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setTab("overdue")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setTab("overdue");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <AlertTriangle className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-rose-600 dark:text-rose-400 sm:text-xl">
                {stats.overdue}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Past return deadline
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={stats.sparklines.overdue} color="var(--chart-5)" />
          )}
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => setTab("closed")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setTab("closed");
            }
          }}
          className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <CheckCircle2 className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight text-emerald-600 dark:text-emerald-400 sm:text-xl">
                {stats.closed}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Delivered / closed
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={stats.sparklines.closed} color="var(--chart-2)" />
          )}
        </Card>

        <Card className="relative col-span-2 gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)] lg:col-span-1">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Service Cost
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <Wallet className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {currency} {stats.serviceCost.toLocaleString("en-US")}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Repair &amp; handling fees
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline values={stats.sparklines.cost} color="var(--chart-3)" />
          )}
        </Card>
      </div>

      {/* Band 3: Charts (Claims by Status + Warranties by Type) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Claims by Status</CardTitle>
            <CardDescription className="text-xs">
              {stats.total} claims · {stats.customerClaims} customer ·{" "}
              {stats.supplierClaims} supplier
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : stats.statusData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
                No warranty claims for this period.
              </div>
            ) : (
              <ChartContainer
                config={STATUS_CHART_CONFIG}
                className="h-[220px] w-full"
              >
                <BarChart data={stats.statusData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    fontSize={11}
                    width={28}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="count"
                    fill="var(--color-count)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Warranties by Type</CardTitle>
            <CardDescription className="text-xs">
              {coverageStats.total} total records ({coverageStats.productTotal}{" "}
              products · {coverageStats.issuedTotal} issued)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : coverageStats.total === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
                No warranty records yet.
              </div>
            ) : (
              <ChartContainer
                config={TYPE_CHART_CONFIG}
                className="h-[220px] w-full"
              >
                <BarChart data={coverageStats.typeChartData}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="type"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    fontSize={11}
                    width={28}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="products"
                    fill="var(--color-products)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="issued"
                    fill="var(--color-issued)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Band 3: Recent Claims Table */}
      <Card className="gap-0 overflow-hidden pb-0">
        <CardHeader className="flex flex-col gap-3 border-b pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-sm font-medium">Recent Claims</CardTitle>
            <CardDescription className="text-xs">
              Latest warranty items matching the selected filter
            </CardDescription>
          </div>
          <Tabs value={tab} onValueChange={(v) => setTab((v as ClaimTab) || "all")}>
            <TabsList variant="line">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="overdue">Overdue</TabsTrigger>
              <TabsTrigger value="closed">Completed</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : recentRows.length === 0 ? (
            <Empty className="border-0 py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ShieldCheck />
                </EmptyMedia>
                <EmptyTitle>No matching claims</EmptyTitle>
                <EmptyDescription>
                  Try switching tabs or adjusting the date range.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Claim</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Expected Return</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRows.map((row) => {
                  const status = row.status as WarrantyStatus;
                  const meta = WARRANTY_STATUS_META[status];
                  const dirMeta =
                    WARRANTY_DIRECTION_META[
                      row.direction as keyof typeof WARRANTY_DIRECTION_META
                    ];
                  const custName = customerMap.get(extractRelationId(row.customer));
                  const suppName = supplierMap.get(extractRelationId(row.supplier));
                  const overdue = isWarrantyOverdue(
                    String(row.expectedReturnDate ?? ""),
                    status,
                  );

                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {row.claimNo}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs font-medium">{row.productName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {dirMeta?.shortLabel ?? row.direction}
                          {row.serialNumber ? ` · SN: ${row.serialNumber}` : ""}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {suppName || custName || "—"}
                      </TableCell>
                      <TableCell
                        className={`text-xs ${overdue ? "font-medium text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}
                      >
                        {formatShortDate(row.expectedReturnDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={`text-[11px] whitespace-nowrap ${meta?.className ?? ""}`}
                        >
                          {meta?.label ?? status}
                        </Badge>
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
  );
}
