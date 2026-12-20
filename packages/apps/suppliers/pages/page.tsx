import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, Drawer, orgBranchHref } from "xanos";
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
import type { SupplierPaymentTerms } from "../db";
import { fetchAllOrgSuppliersSummary } from "../lib/supplierData";
import {
  buildWhatsAppSupplierUrl,
  formatDateTime,
  formatMoney,
  PAYMENT_TERMS_LABELS,
  SUPPLIER_STATUS_META,
  type SupplierRow,
} from "../lib/supplierUtils";
import { SupplierDrawer } from "../partials/SupplierDrawer";
import { SupplierPayableDrawer } from "../partials/SupplierPayableDrawer";
import { suppliersPermission } from "../permission";

const VENDOR_VOLUME_CONFIG = {
  totalPurchased: {
    label: "Purchased",
    color: "var(--chart-1)",
  },
  totalPaid: {
    label: "Paid",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

type VendorTab = "payable" | "volume" | "fastest" | "inactive";

function buildBuckets(values: number[], size = 8): number[] {
  if (values.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (values.length <= size) return values;
  const out: number[] = [];
  const step = values.length / size;
  for (let i = 0; i < size; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = values.slice(start, end);
    const sum = slice.reduce((acc, v) => acc + v, 0);
    out.push(Number(sum.toFixed(2)));
  }
  return out;
}

export default function SuppliersOverviewPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canCreate = suppliersPermission.has("create");
  const canEdit = suppliersPermission.has("edit");
  const canAdjustBalance = suppliersPermission.has("adjust_balance");

  const [termsFilter, setTermsFilter] = useState<string>("all");
  const [vendorTab, setVendorTab] = useState<VendorTab>("payable");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRow | null>(
    null,
  );
  const [payableOpen, setPayableOpen] = useState(false);
  const [payableSupplier, setPayableSupplier] = useState<SupplierRow | null>(
    null,
  );

  const {
    data: suppliersRaw,
    isLoading,
    reload: reloadSuppliers,
  } = useSync(() => fetchAllOrgSuppliersSummary(orgId), [orgId]);

  const allSuppliers = suppliersRaw ?? [];

  const scopedSuppliers = useMemo(() => {
    if (termsFilter === "all") return allSuppliers;
    return allSuppliers.filter((s) => s.paymentTerms === termsFilter);
  }, [allSuppliers, termsFilter]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let totalPayable = 0;
    let totalAdvance = 0;
    let totalPurchased = 0;
    let totalPaid = 0;
    let leadSum = 0;
    let leadCount = 0;
    const withPayable: SupplierRow[] = [];
    const inactive: SupplierRow[] = [];
    const termsCounts = new Map<SupplierPaymentTerms, number>();

    for (const s of scopedSuppliers) {
      if (s.status === "active") {
        activeCount++;
        if (s.leadTimeDays > 0) {
          leadSum += s.leadTimeDays;
          leadCount++;
        }
      } else {
        inactive.push(s);
      }

      if (s.payableBalance > 0) {
        totalPayable += s.payableBalance;
        withPayable.push(s);
      } else if (s.payableBalance < 0) {
        totalAdvance += Math.abs(s.payableBalance);
      }

      totalPurchased += s.totalPurchased;
      totalPaid += s.totalPaid;
      termsCounts.set(s.paymentTerms, (termsCounts.get(s.paymentTerms) ?? 0) + 1);
    }

    withPayable.sort((a, b) => b.payableBalance - a.payableBalance);
    const byVolume = [...scopedSuppliers].sort(
      (a, b) => b.totalPurchased - a.totalPurchased,
    );
    const fastest = scopedSuppliers
      .filter((s) => s.status === "active")
      .sort((a, b) => a.leadTimeDays - b.leadTimeDays);

    const settlementPct =
      totalPurchased > 0
        ? Math.min(100, Math.max(0, (totalPaid / totalPurchased) * 100))
        : 100;

    return {
      totalVendors: scopedSuppliers.length,
      activeCount,
      totalPayable: Number(totalPayable.toFixed(2)),
      totalAdvance: Number(totalAdvance.toFixed(2)),
      totalPurchased: Number(totalPurchased.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      avgLeadDays: leadCount > 0 ? Math.round(leadSum / leadCount) : 0,
      settlementPct,
      withPayable,
      byVolume,
      fastest,
      inactive,
      termsBreakdown: Array.from(termsCounts.entries())
        .map(([term, count]) => ({
          term,
          label: PAYMENT_TERMS_LABELS[term],
          count,
        }))
        .sort((a, b) => b.count - a.count),
    };
  }, [scopedSuppliers]);

  const sparklines = useMemo(() => {
    const ordered = [...scopedSuppliers].sort((a, b) => a.id - b.id);
    let runningActive = 0;
    const activeSeries = ordered.map((s) =>
      s.status === "active" ? ++runningActive : runningActive,
    );
    return {
      active: buildBuckets(activeSeries),
      payable: buildBuckets(ordered.map((s) => Math.max(0, s.payableBalance))),
      purchased: buildBuckets(ordered.map((s) => s.totalPurchased)),
      paid: buildBuckets(ordered.map((s) => s.totalPaid)),
    };
  }, [scopedSuppliers]);

  const chartData = useMemo(() => {
    return stats.byVolume.slice(0, 6).map((s) => ({
      name: s.name.length > 14 ? `${s.name.slice(0, 14)}…` : s.name,
      totalPurchased: s.totalPurchased,
      totalPaid: s.totalPaid,
    }));
  }, [stats.byVolume]);

  if (!workspace) return null;
  const { org, branch } = workspace;
  const currency = org.currency ?? "USD";
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/suppliers`;
  const listHref = `${baseHref}/list`;
  const ledgerHref = `${baseHref}/ledger`;

  const openCreate = () => {
    Drawer.open(
      "suppliers:create",
      {},
      { onSuccess: () => void reloadSuppliers() },
    );
  };

  const openPayable = (row: SupplierRow) => {
    Drawer.open(
      "suppliers:payable",
      { supplier: row, branchId },
      {
        title: row.name,
        description: `${row.contactPerson || row.phone || row.code || "Vendor"} · Purchase bills & payable settlement`,
        onSuccess: () => void reloadSuppliers(),
      },
    );
  };

  const activeRows =
    vendorTab === "payable"
      ? stats.withPayable
      : vendorTab === "fastest"
        ? stats.fastest.slice(0, 10)
        : vendorTab === "inactive"
          ? stats.inactive
          : stats.byVolume.slice(0, 10);

  const maxTermCount = Math.max(
    1,
    ...stats.termsBreakdown.map((t) => t.count),
  );

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Suppliers Overview"
        description={
          <>
            Vendor purchasing volume, payable settlements, and delivery lead
            times for {org.name}
          </>
        }
        actions={
          canCreate ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="Add Supplier"
              title="Add Supplier"
              onClick={openCreate}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">Add Supplier</span>
            </Button>
          ) : undefined
        }
      >
        <Select
          value={termsFilter}
          onValueChange={(v) => setTermsFilter(v ?? "all")}
        >
          <SelectTrigger size="sm" className="w-[150px] bg-card sm:w-44">
            <SelectValue>
              {termsFilter === "all"
                ? "All Terms"
                : (PAYMENT_TERMS_LABELS[
                    termsFilter as SupplierPaymentTerms
                  ] ?? "All Terms")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Terms</SelectItem>
            {Object.entries(PAYMENT_TERMS_LABELS).map(([k, lbl]) => (
              <SelectItem key={k} value={k}>
                {lbl}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SectionPageHeader>

      {!isLoading && allSuppliers.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Truck />
            </EmptyMedia>
            <EmptyTitle>No suppliers yet</EmptyTitle>
            <EmptyDescription>
              Add vendors to track purchase bills, payable balances, payment
              terms, and delivery lead times.
            </EmptyDescription>
          </EmptyHeader>
          {canCreate && (
            <EmptyContent>
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus data-icon="inline-start" />
                Add Supplier
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          {/* Band 1: 4 Inventory-style KPI Cards with Sparklines */}
          <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Active Vendors
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-400 sm:size-8">
                  <Truck className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-14 sm:h-7 sm:w-16" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {stats.activeCount}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  of {stats.totalVendors} total · Avg lead {stats.avgLeadDays}d
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline values={sparklines.active} color="var(--chart-1)" />
              )}
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => setVendorTab("payable")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setVendorTab("payable");
                }
              }}
              className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Payable Due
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
                    {formatMoney(stats.totalPayable, currency)}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {stats.withPayable.length} vendor
                  {stats.withPayable.length === 1 ? "" : "s"} awaiting payout
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.payable}
                  color="var(--chart-3)"
                />
              )}
            </Card>

            <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Total Purchased
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 sm:size-8">
                  <ShoppingBag className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {formatMoney(stats.totalPurchased, currency)}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {stats.settlementPct.toFixed(0)}% settled
                  {stats.totalAdvance > 0
                    ? ` · ${formatMoney(stats.totalAdvance, currency)} adv`
                    : ""}
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline
                  values={sparklines.purchased}
                  color="var(--chart-4)"
                />
              )}
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => navigate(ledgerHref)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate(ledgerHref);
                }
              }}
              className="relative cursor-pointer gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]"
            >
              <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
                <CardTitle className="text-xs font-medium text-muted-foreground">
                  Settled Paid
                </CardTitle>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
                  <ReceiptText className="size-3.5 sm:size-4" />
                </span>
              </CardHeader>
              <CardContent className="relative z-10">
                {isLoading ? (
                  <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
                ) : (
                  <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                    {formatMoney(stats.totalPaid, currency)}
                  </div>
                )}
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  View payout ledger →
                </p>
              </CardContent>
              {!isLoading && (
                <CardSparkline values={sparklines.paid} color="var(--chart-2)" />
              )}
            </Card>
          </div>

          {/* Band 2: Purchased vs Paid Chart (7) + Payment Terms Breakdown (5) */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Top Vendors: Purchased vs Paid
                </CardTitle>
                <CardDescription>
                  Compare total bills recorded against payouts settled ({currency})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {chartData.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                    Add purchase bills to compare vendor spending.
                  </div>
                ) : (
                  <ChartContainer
                    config={VENDOR_VOLUME_CONFIG}
                    className="h-[220px] w-full"
                  >
                    <BarChart data={chartData}>
                      <CartesianGrid vertical={false} />
                      <XAxis
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        fontSize={11}
                      />
                      <YAxis tickLine={false} axisLine={false} fontSize={12} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar
                        dataKey="totalPurchased"
                        fill="var(--color-totalPurchased)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="totalPaid"
                        fill="var(--color-totalPaid)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Payment Terms Mix
                </CardTitle>
                <CardDescription>
                  Active agreements across your vendor directory
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {stats.termsBreakdown.length === 0 ? (
                  <p className="py-6 text-xs text-muted-foreground">
                    No payment terms configured yet.
                  </p>
                ) : (
                  stats.termsBreakdown.map((item) => (
                    <div key={item.term} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium">{item.label}</span>
                        <span className="font-mono text-muted-foreground">
                          {item.count} vendor{item.count === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-teal-500/80"
                          style={{
                            width: `${(item.count / maxTermCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Band 3: Full-Width Actionable Vendor Table */}
          <Card className="gap-0 pb-0">
            <CardHeader className="flex flex-col items-stretch justify-between gap-2.5 border-b pb-3 sm:flex-row sm:items-center">
              <Tabs
                value={vendorTab}
                onValueChange={(v) => setVendorTab(v as VendorTab)}
                className="min-w-0 flex-1"
              >
                <TabsList variant="line">
                  <TabsTrigger value="payable" className="px-3">
                    Payable Due ({stats.withPayable.length})
                  </TabsTrigger>
                  <TabsTrigger value="volume" className="px-3">
                    Highest Volume
                  </TabsTrigger>
                  <TabsTrigger value="fastest" className="px-3">
                    Fastest Delivery
                  </TabsTrigger>
                  <TabsTrigger value="inactive" className="px-3">
                    Inactive ({stats.inactive.length})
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
                All Suppliers
                <ArrowRight className="size-3" />
              </Button>
            </CardHeader>

            <CardContent className="px-0">
              {activeRows.length === 0 ? (
                <Empty className="py-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CheckCircle2 />
                    </EmptyMedia>
                    <EmptyTitle>No vendors in this view</EmptyTitle>
                    <EmptyDescription>
                      All supplier balances and records look clear here.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Terms &amp; Lead</TableHead>
                      <TableHead>Payable / Advance</TableHead>
                      <TableHead>Total Purchased</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeRows.map((s) => {
                      const statusMeta = SUPPLIER_STATUS_META[s.status];
                      const waUrl = s.phone
                        ? buildWhatsAppSupplierUrl({
                            phone: s.phone,
                            supplierName: s.name,
                            payableAmount: s.payableBalance,
                            orgName: org.name,
                            currency,
                          })
                        : null;
                      return (
                        <TableRow key={s.id}>
                          <TableCell>
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{s.name}</span>
                                {s.status !== "active" && (
                                  <Badge variant={statusMeta.variant}>
                                    {statusMeta.label}
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {s.contactPerson || s.city || s.code || "—"}
                                {s.lastPurchaseAt
                                  ? ` · Last: ${formatDateTime(s.lastPurchaseAt)}`
                                  : ""}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-xs">
                              <Badge variant="outline" className="font-normal">
                                {PAYMENT_TERMS_LABELS[s.paymentTerms]}
                              </Badge>
                              <span className="font-mono text-muted-foreground">
                                {s.leadTimeDays}d
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span
                              className={`font-mono text-xs font-medium ${
                                s.payableBalance > 0
                                  ? "text-amber-600 dark:text-amber-400"
                                  : s.payableBalance < 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground"
                              }`}
                            >
                              {s.payableBalance > 0
                                ? `Pay ${formatMoney(s.payableBalance, currency)}`
                                : s.payableBalance < 0
                                  ? `Adv ${formatMoney(Math.abs(s.payableBalance), currency)}`
                                  : formatMoney(0, currency)}
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {formatMoney(s.totalPurchased, currency)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {s.phone && (
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  title={`Call ${s.phone}`}
                                  aria-label={`Call ${s.name}`}
                                  onClick={() => {
                                    window.location.href = `tel:${s.phone}`;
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
                                  title="Message supplier on WhatsApp"
                                  aria-label={`WhatsApp ${s.name}`}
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
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  canAdjustBalance
                                    ? openPayable(s)
                                    : Drawer.open(
                                        canEdit ? "suppliers:edit" : "suppliers:view",
                                        { supplier: s, readOnly: !canEdit },
                                        {
                                          title: canEdit ? `Edit ${s.name}` : s.name,
                                          onSuccess: () => void reloadSuppliers(),
                                        },
                                      )
                                }
                              >
                                {canAdjustBalance
                                  ? s.payableBalance > 0
                                    ? "Pay"
                                    : "Ledger"
                                  : canEdit
                                    ? "Edit"
                                    : "View"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
