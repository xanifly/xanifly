import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  CheckCircle2,
  History,
  Package,
  Plus,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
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
  Cell,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  LabelList,
  Pie,
  PieChart,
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
import type { InventoryMovementType } from "../db";
import {
  buildStockViewRows,
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
  fetchMovementsInRange,
  fetchTransfersBundle,
  summarizeMovements,
} from "../lib/inventoryData";
import {
  formatDateTime,
  formatMoney,
  formatQty,
  MOVEMENT_TYPE_META,
  TRANSFER_STATUS_META,
  type StockTransferItemRow,
  type StockTransferRow,
} from "../lib/inventoryUtils";
import {
  DateRangeFilter,
  formatDateRangeLabel,
  makeDateRangePreset,
  type DateRangeValue,
} from "../partials/DateRangeFilter";
import { StockAdjustDrawer } from "../partials/StockAdjustDrawer";
import { TransferDrawer } from "../partials/TransferDrawer";
import { inventoryPermission } from "../permission";

const HEALTH_CHART_CONFIG = {
  in_stock: {
    label: "In Stock",
    color: "var(--chart-2)",
  },
  low_stock: {
    label: "Low Stock",
    color: "var(--chart-3)",
  },
  out_of_stock: {
    label: "Out of Stock",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const FLOW_CHART_CONFIG = {
  stockIn: {
    label: "Stock In",
    color: "var(--chart-2)",
  },
  returns: {
    label: "Returns",
    color: "var(--chart-1)",
  },
  damage: {
    label: "Damaged",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

type ActivityTab = "recent" | "alerts" | "damage" | "transfers";

export default function InventoryDashboardPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const activeBranchId = workspace?.branch.id ?? 0;

  const canAdjust = inventoryPermission.has("adjust");
  const canTransfer = inventoryPermission.has("transfer");

  const [branchFilter, setBranchFilter] = useState<string>(
    activeBranchId ? String(activeBranchId) : "all",
  );
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("30d"),
  );
  const [activityTab, setActivityTab] = useState<ActivityTab>("recent");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustPreset, setAdjustPreset] = useState<{
    variantId: number | null;
    mode: "add" | "subtract" | "set";
    type: InventoryMovementType;
  }>({ variantId: null, mode: "add", type: "stock_in" });

  const [transferOpen, setTransferOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] =
    useState<StockTransferRow | null>(null);

  useEffect(() => {
    if (activeBranchId && branchFilter === "all") {
      setBranchFilter(String(activeBranchId));
    }
  }, [activeBranchId]);

  const selectedBranchId =
    branchFilter !== "all" ? Number(branchFilter) : null;

  const { data: metaRaw, isLoading: isMetaLoading } = useSync(
    () => fetchInventoryMeta(orgId),
    [orgId],
  );
  const {
    data: stocksRaw,
    isLoading: isStocksLoading,
    reload: reloadStocks,
  } = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const {
    data: rangeMovementsRaw,
    isLoading: isMovementsLoading,
    reload: reloadMovements,
  } = useSync(
    () =>
      fetchMovementsInRange({
        orgId,
        branchId: selectedBranchId,
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
      }),
    [orgId, selectedBranchId, dateRange.from, dateRange.to],
  );
  const {
    data: transferBundleRaw,
    isLoading: isTransfersLoading,
    reload: reloadTransfers,
  } = useSync(() => fetchTransfersBundle(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_INVENTORY_META;
  const stocks = stocksRaw ?? [];
  const rangeMovements = rangeMovementsRaw ?? [];
  const transferBundle = transferBundleRaw ?? { transfers: [], items: [] };
  const isLoading =
    isMetaLoading || isStocksLoading || isMovementsLoading || isTransfersLoading;

  const currency = workspace?.org.currency ?? "USD";

  const scopedRows = useMemo(
    () => buildStockViewRows({ meta, stocks, branchFilter }),
    [meta, stocks, branchFilter],
  );

  const variantMap = useMemo(
    () => new Map(meta.variants.map((v) => [v.variantId, v])),
    [meta.variants],
  );
  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );
  const userMap = useMemo(
    () => new Map(meta.users.map((u) => [u.id, u])),
    [meta.users],
  );
  const itemsByTransfer = useMemo(() => {
    const map = new Map<number, StockTransferItemRow[]>();
    for (const item of transferBundle.items) {
      const list = map.get(item.transferId) ?? [];
      list.push(item);
      map.set(item.transferId, list);
    }
    return map;
  }, [transferBundle.items]);

  const movementStats = useMemo(
    () => summarizeMovements(rangeMovements, variantMap),
    [rangeMovements, variantMap],
  );

  const stockStats = useMemo(() => {
    let totalUnits = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const row of scopedRows) {
      totalUnits += row.quantity;
      totalCostValue += row.quantity * row.costPrice;
      totalRetailValue += row.quantity * row.sellingPrice;

      if (row.healthStatus === "in_stock") inStockCount++;
      else if (row.healthStatus === "low_stock") lowStockCount++;
      else outOfStockCount++;
    }

    const activeTransfers = transferBundle.transfers.filter((t) => {
      const pending = t.status === "in_transit" || t.status === "draft";
      if (!pending) return false;
      if (!selectedBranchId) return true;
      return (
        t.fromBranchId === selectedBranchId || t.toBranchId === selectedBranchId
      );
    });

    const healthChartData = [
      {
        status: "in_stock",
        label: "In Stock",
        count: inStockCount,
        fill: "var(--color-in_stock)",
      },
      {
        status: "low_stock",
        label: "Low Stock",
        count: lowStockCount,
        fill: "var(--color-low_stock)",
      },
      {
        status: "out_of_stock",
        label: "Out of Stock",
        count: outOfStockCount,
        fill: "var(--color-out_of_stock)",
      },
    ].filter((d) => d.count > 0);

    const restockAlerts = scopedRows
      .filter((r) => r.healthStatus !== "in_stock")
      .sort((a, b) => a.available - b.available)
      .slice(0, 10);

    return {
      totalUnits,
      totalCostValue,
      totalRetailValue,
      inStockCount,
      lowStockCount,
      outOfStockCount,
      attentionCount: lowStockCount + outOfStockCount,
      inTransitCount: activeTransfers.filter((t) => t.status === "in_transit")
        .length,
      draftTransferCount: activeTransfers.filter((t) => t.status === "draft")
        .length,
      activeTransfers,
      healthChartData,
      restockAlerts,
    };
  }, [scopedRows, transferBundle.transfers, selectedBranchId]);

  const reloadAll = () => {
    void reloadStocks();
    void reloadMovements();
    void reloadTransfers();
  };

  if (!workspace) return null;
  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/inventory`;
  const rangeLabel = formatDateRangeLabel(dateRange);
  const scopeLabel = selectedBranchId
    ? (branchMap.get(selectedBranchId)?.name ?? branch.name)
    : "All Branches";

  const tabMoreHref =
    activityTab === "alerts"
      ? `${baseHref}/stock`
      : activityTab === "transfers"
        ? `${baseHref}/transfers`
        : `${baseHref}/movements`;

  const tabMoreLabel =
    activityTab === "alerts"
      ? "Manage stock levels"
      : activityTab === "transfers"
        ? "All transfers"
        : "Full movement log";

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Filters + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight">
            Inventory Overview
          </h1>
          <p className="text-sm text-muted-foreground">
            {scopeLabel} · {rangeLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={branchFilter}
            onValueChange={(v) => setBranchFilter(v ?? "all")}
          >
            <SelectTrigger size="sm" className="w-40 bg-card">
              <SelectValue>
                {branchFilter === "all"
                  ? "All Branches"
                  : (branchMap.get(Number(branchFilter))?.name ?? "Branch")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {meta.branches.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <DateRangeFilter value={dateRange} onChange={setDateRange} />

          {canAdjust && (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setAdjustPreset({
                    variantId: null,
                    mode: "subtract",
                    type: "damage",
                  });
                  setAdjustOpen(true);
                }}
              >
                <ShieldAlert data-icon="inline-start" />
                Report Damage
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAdjustPreset({
                    variantId: null,
                    mode: "add",
                    type: "stock_in",
                  });
                  setAdjustOpen(true);
                }}
              >
                <Plus data-icon="inline-start" />
                Stock In
              </Button>
            </>
          )}
        </div>
      </div>

      {!isLoading && stocks.length === 0 && meta.variants.length > 0 && (
        <Alert>
          <Boxes />
          <AlertDescription>
            You have {meta.variants.length} tracked SKU
            {meta.variants.length === 1 ? "" : "s"}, but no opening stock has
            been added yet. Click <strong>Stock In</strong> to record initial
            stock.
          </AlertDescription>
        </Alert>
      )}

      {/* Section 1: 4 Single-Row KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stock On Hand
            </CardTitle>
            <Boxes className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-2xl font-semibold">
                {formatQty(stockStats.totalUnits, true)}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {formatMoney(stockStats.totalCostValue, currency)} cost ·{" "}
              {stockStats.inStockCount}/{scopedRows.length} SKUs ready
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              New Stock In
            </CardTitle>
            <ArrowDownLeft className="size-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                +{formatQty(movementStats.newStockQty, true)}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {movementStats.newStockCount} entries ·{" "}
              {formatMoney(movementStats.newStockCost, currency)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Returns & Transfers
            </CardTitle>
            <RotateCcw className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-2xl font-semibold">
                +{formatQty(movementStats.returnQty, true)}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                  returns
                </span>
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {formatQty(movementStats.transferInQty, true)} in ·{" "}
              {formatQty(movementStats.transferOutQty, true)} out ·{" "}
              {stockStats.inTransitCount} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Damaged / Loss
            </CardTitle>
            <ShieldAlert className="size-4 text-destructive" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-24" />
            ) : (
              <div className="font-mono text-2xl font-semibold text-destructive">
                -{formatQty(movementStats.damagedQty, true)}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {formatMoney(movementStats.damageLoss, currency)} loss ·{" "}
              {movementStats.damageCount} incident
              {movementStats.damageCount === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Section 2: 2 Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Stock Flow Trend ({rangeLabel})
            </CardTitle>
            <CardDescription>
              Daily comparison of new stock added, customer returns, and
              damaged items
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : movementStats.dailySeries.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                No stock movements recorded in {rangeLabel}.
              </div>
            ) : (
              <ChartContainer
                config={FLOW_CHART_CONFIG}
                className="h-[220px] w-full"
              >
                <BarChart data={movementStats.dailySeries}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="stockIn"
                    fill="var(--color-stockIn)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="returns"
                    fill="var(--color-returns)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="damage"
                    fill="var(--color-damage)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-medium">
                Stock Health ({scopeLabel})
              </CardTitle>
              <CardDescription>
                Retail worth {formatMoney(stockStats.totalRetailValue, currency)}
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={() => navigate(`${baseHref}/stock`)}
            >
              Stock Table
              <ArrowRight className="size-3" />
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : stockStats.healthChartData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                No tracked products found yet.
              </div>
            ) : (
              <ChartContainer
                config={HEALTH_CHART_CONFIG}
                className="h-[220px] w-full"
              >
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Pie
                    data={stockStats.healthChartData}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {stockStats.healthChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="outside"
                      fontSize={11}
                    />
                  </Pie>
                  <ChartLegend
                    content={<ChartLegendContent nameKey="status" />}
                  />
                </PieChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 3: Single Clean Tabbed Table Card (Zero Nested Boxes) */}
      <Card className="gap-0 pb-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-3">
          <Tabs
            value={activityTab}
            onValueChange={(v) => setActivityTab(v as ActivityTab)}
          >
            <TabsList variant="line">
              <TabsTrigger value="recent" className="px-3">
                Recent Activity ({rangeMovements.length})
              </TabsTrigger>
              <TabsTrigger value="alerts" className="px-3">
                Restock Alerts ({stockStats.attentionCount})
              </TabsTrigger>
              <TabsTrigger value="damage" className="px-3">
                Damage & Loss ({movementStats.damagedProducts.length})
              </TabsTrigger>
              <TabsTrigger value="transfers" className="px-3">
                Pending Transfers ({stockStats.activeTransfers.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 gap-1 px-2 text-xs text-muted-foreground"
            onClick={() => navigate(tabMoreHref)}
          >
            {tabMoreLabel}
            <ArrowRight className="size-3" />
          </Button>
        </CardHeader>

        <CardContent className="px-0">
          {isLoading ? (
            <div className="flex flex-col gap-3 p-5">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-md" />
              ))}
            </div>
          ) : activityTab === "recent" ? (
            rangeMovements.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <History />
                  </EmptyMedia>
                  <EmptyTitle>No movements in {rangeLabel}</EmptyTitle>
                  <EmptyDescription>
                    Stock additions, returns, damages, and transfers will appear
                    here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead className="text-right">Date & User</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rangeMovements.slice(0, 8).map((m) => {
                    const v = variantMap.get(m.variantId);
                    const dec = v?.allowDecimal ?? false;
                    const unit = v?.unitShortName ?? "pcs";
                    const info = MOVEMENT_TYPE_META[m.type];
                    const positive = m.quantityChange > 0;
                    const actor = m.createdById
                      ? userMap.get(m.createdById)?.name
                      : null;
                    return (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {v?.productName ?? `Product #${m.productId}`}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {v
                                ? v.hasVariants
                                  ? v.variantTitle
                                  : "Single product"
                                : `Variant #${m.variantId}`}
                              {m.reason ? ` · ${m.reason}` : ""}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {branchMap.get(m.branchId)?.name ?? "Branch"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={info.variant}>{info.label}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col font-mono text-xs">
                            <span
                              className={
                                positive
                                  ? "font-semibold text-emerald-600 dark:text-emerald-400"
                                  : "font-semibold text-destructive"
                              }
                            >
                              {positive ? "+" : ""}
                              {formatQty(m.quantityChange, dec)} {unit}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {formatQty(m.quantityBefore, dec)} →{" "}
                              {formatQty(m.quantityAfter, dec)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          <div>{formatDateTime(m.createdAt)}</div>
                          {actor && <div>by {actor}</div>}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )
          ) : activityTab === "alerts" ? (
            stockStats.restockAlerts.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckCircle2 />
                  </EmptyMedia>
                  <EmptyTitle>All stock levels look healthy</EmptyTitle>
                  <EmptyDescription>
                    Every tracked SKU in {scopeLabel} is above its reorder alert
                    threshold.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Reorder At</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stockStats.restockAlerts.map((item) => (
                    <TableRow key={item.key}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                            {item.thumbnail ? (
                              <img
                                src={item.thumbnail}
                                alt={item.productName}
                                className="size-full object-cover"
                              />
                            ) : (
                              <Package className="size-3.5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {item.productName}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {item.hasVariants
                                ? item.variantTitle
                                : "Single product"}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.sku || "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        ≤ {formatQty(item.reorderPoint, item.allowDecimal)}{" "}
                        {item.unitShortName}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            item.healthStatus === "out_of_stock"
                              ? "destructive"
                              : "warning"
                          }
                          className="font-mono"
                        >
                          {formatQty(item.available, item.allowDecimal)}{" "}
                          {item.unitShortName}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {canAdjust && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setAdjustPreset({
                                variantId: item.variantId,
                                mode: "add",
                                type: "stock_in",
                              });
                              setAdjustOpen(true);
                            }}
                          >
                            Restock
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : activityTab === "damage" ? (
            movementStats.damagedProducts.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <ShieldAlert />
                  </EmptyMedia>
                  <EmptyTitle>No damaged items in {rangeLabel}</EmptyTitle>
                  <EmptyDescription>
                    Use Report Damage to write off spoiled or damaged stock.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Incidents</TableHead>
                    <TableHead>Latest Note</TableHead>
                    <TableHead>Est. Loss</TableHead>
                    <TableHead className="text-right">Damaged Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movementStats.damagedProducts.slice(0, 10).map((item) => (
                    <TableRow key={item.variantId}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{item.label}</span>
                          {item.sku && (
                            <span className="font-mono text-xs text-muted-foreground">
                              {item.sku}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {item.incidents} time{item.incidents === 1 ? "" : "s"}
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate text-xs text-muted-foreground">
                        {item.lastReason || formatDateTime(item.lastDate)}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {formatMoney(item.lossValue, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive" className="font-mono">
                          -{formatQty(item.damagedQty, item.allowDecimal)}{" "}
                          {item.unitShortName}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : stockStats.activeTransfers.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ArrowLeftRight />
                </EmptyMedia>
                <EmptyTitle>No pending transfers</EmptyTitle>
                <EmptyDescription>
                  Draft and in-transit branch transfers will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
              <TableHeader>
                <TableRow>
                  <TableHead>Transfer #</TableHead>
                  <TableHead>From → To</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stockStats.activeTransfers.slice(0, 8).map((trf) => {
                  const cfg = TRANSFER_STATUS_META[trf.status];
                  const count = (itemsByTransfer.get(trf.id) ?? []).length;
                  return (
                    <TableRow key={trf.id}>
                      <TableCell className="font-mono font-medium">
                        {trf.transferNumber}
                      </TableCell>
                      <TableCell>
                        {branchMap.get(trf.fromBranchId)?.name ?? "Branch"} →{" "}
                        {branchMap.get(trf.toBranchId)?.name ?? "Branch"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono">
                          {count} item{count === 1 ? "" : "s"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={cfg.variant}>{cfg.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedTransfer(trf);
                            setTransferOpen(true);
                          }}
                        >
                          Manage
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

      <StockAdjustDrawer
        open={adjustOpen}
        orgId={orgId}
        userId={user.id}
        currency={currency}
        defaultBranchId={selectedBranchId ?? activeBranchId}
        branches={meta.branches}
        variants={meta.variants}
        stocks={stocks}
        initialVariantId={adjustPreset.variantId}
        initialMode={adjustPreset.mode}
        initialMovementType={adjustPreset.type}
        onOpenChange={setAdjustOpen}
        onSaved={reloadAll}
      />

      <TransferDrawer
        open={transferOpen}
        orgId={orgId}
        userId={user.id}
        defaultFromBranchId={selectedBranchId ?? activeBranchId}
        branches={meta.branches}
        variants={meta.variants}
        stocks={stocks}
        transfer={selectedTransfer}
        transferItems={
          selectedTransfer
            ? (itemsByTransfer.get(selectedTransfer.id) ?? [])
            : []
        }
        canTransfer={canTransfer}
        onOpenChange={setTransferOpen}
        onSaved={reloadAll}
      />
    </div>
  );
}
