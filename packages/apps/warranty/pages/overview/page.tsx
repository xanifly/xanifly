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
  CardTitle,
  KpiCard,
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
        select: {
          entityType: true,
          warrantyType: true,
          expiresAt: true,
        },
        limit: { take: 2000 },
        cache: true,
      }).catch(() => []),
      WarrantyClaimModel.find({
        where: { organization: orgId, branch: branchId },
        order: { id: "desc" },
        limit: { take: 1000 },
        cache: true,
      }).catch(() => []),
      CustomerModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        limit: { take: 500 },
        cache: true,
      }).catch(() => []),
      SupplierModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        limit: { take: 500 },
        cache: true,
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
        <KpiCard
          title="Covered Products"
          value={coverageStats.productTotal}
          subtitle={`${coverageStats.productByType.brand} brand · ${coverageStats.productByType.replacement} repl. · ${coverageStats.productByType.service} service`}
          icon={PackageCheck}
          tone="teal"
          isLoading={isLoading}
        />
        <KpiCard
          title="Issued Warranties"
          value={coverageStats.issuedTotal}
          subtitle={`${coverageStats.issuedActive} active on sold items`}
          icon={ShieldCheck}
          tone="sky"
          isLoading={isLoading}
        />
        <KpiCard
          title="Expiring Soon"
          value={coverageStats.expiringSoon}
          subtitle="Within next 30 days"
          icon={CalendarClock}
          tone="amber"
          tintValue
          isLoading={isLoading}
        />
        <KpiCard
          title="Expired Warranties"
          value={coverageStats.expired}
          subtitle="Past validity period"
          icon={ShieldAlert}
          tone="rose"
          tintValue
          isLoading={isLoading}
        />
      </div>

      {/* Band 2: 5 Claims KPI Cards with Sparklines (date-range filtered) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-5">
        <KpiCard
          title="Total Claims"
          value={stats.total}
          subtitle={`${stats.withSupplier} with supplier`}
          icon={ShieldCheck}
          tone="teal"
          sparkline={stats.sparklines.total}
          isLoading={isLoading}
          onClick={() => navigate(listHref)}
        />
        <KpiCard
          title="Active Claims"
          value={stats.active}
          subtitle="In progress / awaiting"
          icon={Truck}
          tone="violet"
          tintValue
          sparkline={stats.sparklines.active}
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?tab=active`)}
        />
        <KpiCard
          title="Overdue"
          value={stats.overdue}
          subtitle="Past return deadline"
          icon={AlertTriangle}
          tone="rose"
          tintValue
          sparkline={stats.sparklines.overdue}
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}/overdue`)}
        />
        <KpiCard
          title="Completed"
          value={stats.closed}
          subtitle="Delivered / closed"
          icon={CheckCircle2}
          tone="emerald"
          tintValue
          sparkline={stats.sparklines.closed}
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?tab=closed`)}
        />
        <KpiCard
          title="Service Cost"
          value={`${currency} ${stats.serviceCost.toLocaleString("en-US")}`}
          subtitle="Repair & handling fees"
          icon={Wallet}
          tone="amber"
          sparkline={stats.sparklines.cost}
          isLoading={isLoading}
          onClick={() => navigate(listHref)}
          className="col-span-2 lg:col-span-1"
        />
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
