import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Boxes,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Package,
  PackagePlus,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Warehouse,
  Zap,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, Drawer, orgBranchHref } from "xanos";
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
  CardSparkline,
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
import type { InventoryMovementType } from "../db";
import {
  buildKpiSparklines,
  buildStockViewRows,
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
  fetchMovementsInRange,
  fetchTransfersBundle,
  getLocalMovementYmd,
  shiftYmd,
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
import { BulkReceiveDrawer } from "../partials/BulkReceiveDrawer";
import { StockAdjustDrawer } from "../partials/StockAdjustDrawer";
import { TransferDrawer } from "../partials/TransferDrawer";
import { inventoryPermission } from "../permission";

const FLOW_CHART_CONFIG = {
  stockIn: {
    label: "Stock In",
    color: "var(--chart-2)",
  },
  returns: {
    label: "Returns",
    color: "var(--chart-1)",
  },
  outAndLoss: {
    label: "Out & Loss",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

const CATEGORY_VALUATION_CONFIG = {
  costValue: {
    label: "Cost Value",
    color: "var(--chart-1)",
  },
  retailValue: {
    label: "Retail Value",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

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

const LOSS_CHART_CONFIG = {
  qty: {
    label: "Units Lost",
    color: "var(--chart-5)",
  },
  lossValue: {
    label: "Cost Loss",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

type ActivityTab =
  | "recent"
  | "alerts"
  | "damage"
  | "top_value"
  | "idle"
  | "transfers";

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
    makeDateRangePreset("today"),
  );
  const [activityTab, setActivityTab] = useState<ActivityTab>("recent");
  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const jumpToTab = (tab: ActivityTab) => {
    setActivityTab(tab);
    tableSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustPreset, setAdjustPreset] = useState<{
    variantId: number | null;
    mode: "add" | "subtract" | "set";
    type: InventoryMovementType;
  }>({ variantId: null, mode: "add", type: "stock_in" });

  const [transferOpen, setTransferOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] =
    useState<StockTransferRow | null>(null);
  const [bulkReceiveOpen, setBulkReceiveOpen] = useState(false);

  useEffect(() => {
    if (activeBranchId && branchFilter === "all") {
      setBranchFilter(String(activeBranchId));
    }
  }, [activeBranchId]);

  const selectedBranchId =
    branchFilter !== "all" ? Number(branchFilter) : null;

  const queryFromYmd = useMemo(() => {
    if (!dateRange.from && !dateRange.to) return undefined;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const minWindowStart = shiftYmd(dateRange.to || today, -6);
    return dateRange.from && dateRange.from < minWindowStart
      ? dateRange.from
      : minWindowStart;
  }, [dateRange.from, dateRange.to]);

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
    data: fetchedMovementsRaw,
    isLoading: isMovementsLoading,
    reload: reloadMovements,
  } = useSync(
    () =>
      fetchMovementsInRange({
        orgId,
        branchId: selectedBranchId,
        from: queryFromYmd,
      }),
    [orgId, selectedBranchId, queryFromYmd],
  );
  const {
    data: transferBundleRaw,
    isLoading: isTransfersLoading,
    reload: reloadTransfers,
  } = useSync(() => fetchTransfersBundle(orgId), [orgId]);

  const meta = metaRaw ?? EMPTY_INVENTORY_META;
  const stocks = stocksRaw ?? [];
  const fetchedMovements = fetchedMovementsRaw ?? [];
  const rangeMovements = useMemo(() => {
    if (!dateRange.from && !dateRange.to) return fetchedMovements;
    return fetchedMovements.filter((m) => {
      const ymd = getLocalMovementYmd(m.createdAt);
      if (!ymd) return false;
      if (dateRange.from && ymd < dateRange.from) return false;
      if (dateRange.to && ymd > dateRange.to) return false;
      return true;
    });
  }, [fetchedMovements, dateRange.from, dateRange.to]);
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
    let zeroCostStocked = 0;

    const categoryTotals = new Map<
      string,
      { costValue: number; retailValue: number }
    >();

    for (const row of scopedRows) {
      totalUnits += row.quantity;
      const costVal = row.quantity * row.costPrice;
      const retailVal = row.quantity * row.sellingPrice;
      totalCostValue += costVal;
      totalRetailValue += retailVal;

      if (row.quantity > 0 && row.costPrice <= 0) {
        zeroCostStocked += 1;
      }

      if (row.healthStatus === "in_stock") inStockCount++;
      else if (row.healthStatus === "low_stock") lowStockCount++;
      else outOfStockCount++;

      if (row.quantity > 0) {
        const cat = row.categoryName ?? "Uncategorized";
        const cur = categoryTotals.get(cat) ?? {
          costValue: 0,
          retailValue: 0,
        };
        cur.costValue += costVal;
        cur.retailValue += retailVal;
        categoryTotals.set(cat, cur);
      }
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

    const categoryChartData = Array.from(categoryTotals.entries())
      .map(([category, vals]) => ({
        category:
          category.length > 14 ? `${category.slice(0, 13)}…` : category,
        costValue: Number(vals.costValue.toFixed(2)),
        retailValue: Number(vals.retailValue.toFixed(2)),
      }))
      .sort((a, b) => b.retailValue - a.retailValue)
      .slice(0, 6);

    const restockAlerts = scopedRows
      .filter((r) => r.healthStatus !== "in_stock")
      .sort((a, b) => a.available - b.available)
      .slice(0, 10);

    const topValueItems = scopedRows
      .filter((r) => r.quantity > 0)
      .map((r) => ({
        ...r,
        costValue: Number((r.quantity * r.costPrice).toFixed(2)),
        retailValue: Number((r.quantity * r.sellingPrice).toFixed(2)),
      }))
      .sort((a, b) => b.costValue - a.costValue || b.retailValue - a.retailValue)
      .slice(0, 10);

    const estProfit = Math.max(0, totalRetailValue - totalCostValue);
    const marginPct =
      totalRetailValue > 0
        ? Math.round((estProfit / totalRetailValue) * 100)
        : 0;

    return {
      totalUnits,
      totalCostValue,
      totalRetailValue,
      estProfit,
      marginPct,
      zeroCostStocked,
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
      categoryChartData,
      restockAlerts,
      topValueItems,
    };
  }, [scopedRows, transferBundle.transfers, selectedBranchId]);

  const totalOutInRange = Number(
    (
      movementStats.salesQty +
      movementStats.transferOutQty +
      movementStats.damagedQty
    ).toFixed(3),
  );
  const totalInInRange = Number(
    (
      movementStats.newStockQty +
      movementStats.returnQty +
      movementStats.transferInQty
    ).toFixed(3),
  );
  const netFlow = Number((totalInInRange - totalOutInRange).toFixed(3));
  const hasAnyLosses = movementStats.lossBreakdown.some((l) => l.qty > 0);

  const sparklines = useMemo(
    () =>
      buildKpiSparklines({
        movementsSinceStart: fetchedMovements,
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
        currentTotalCostValue: stockStats.totalCostValue,
        variantMap,
      }),
    [
      fetchedMovements,
      dateRange.from,
      dateRange.to,
      stockStats.totalCostValue,
      variantMap,
    ],
  );

  const closingStockValue = sparklines.closingStockValueAtEnd;
  const netValueDeltaInRange =
    movementStats.stockInValue -
    movementStats.stockOutValue +
    movementStats.adjustmentValue -
    movementStats.damageLoss;
  const openingStockValue = Number(
    Math.max(0, closingStockValue - netValueDeltaInRange).toFixed(2),
  );

  const activeVariantIdSet = useMemo(
    () => new Set(movementStats.activeVariantIds),
    [movementStats.activeVariantIds],
  );
  const idleStockItems = useMemo(
    () =>
      scopedRows
        .filter((r) => r.quantity > 0 && !activeVariantIdSet.has(r.variantId))
        .map((r) => ({
          ...r,
          costValue: Number((r.quantity * r.costPrice).toFixed(2)),
        }))
        .sort((a, b) => b.costValue - a.costValue)
        .slice(0, 12),
    [scopedRows, activeVariantIdSet],
  );

  const stockoutRiskCount = useMemo(() => {
    const fastSet = new Set(movementStats.fastMovingVariantIds);
    return scopedRows.filter(
      (r) =>
        r.healthStatus === "out_of_stock" ||
        (r.healthStatus === "low_stock" && fastSet.has(r.variantId)),
    ).length;
  }, [scopedRows, movementStats.fastMovingVariantIds]);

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
    activityTab === "alerts" ||
    activityTab === "top_value" ||
    activityTab === "idle"
      ? `${baseHref}/stock`
      : activityTab === "transfers"
        ? `${baseHref}/transfers`
        : `${baseHref}/movements`;

  const tabMoreLabel =
    activityTab === "alerts" ||
    activityTab === "top_value" ||
    activityTab === "idle"
      ? "View Stock Levels"
      : activityTab === "transfers"
        ? "All Transfers"
        : "Full Movement Log";

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Filters + Quick Actions */}
      <SectionPageHeader
        title="Inventory Overview"
        description={
          <>
            {scopeLabel} · {rangeLabel}
          </>
        }
        actions={
          canAdjust ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="outline"
                responsiveIcon
                aria-label="Report Damage"
                title="Report Damage"
                onClick={() => {
                  Drawer.open(
                    "inventory:adjust",
                    {
                      defaultBranchId: selectedBranchId ?? activeBranchId,
                      initialVariantId: null,
                      initialMode: "subtract",
                      initialMovementType: "damage",
                    },
                    { onSuccess: reloadAll },
                  );
                }}
              >
                <ShieldAlert data-icon="inline-start" />
                <span className="hidden sm:inline">Report Damage</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                responsiveIcon
                aria-label="Bulk Receive"
                title="Bulk Receive"
                onClick={() =>
                  Drawer.open(
                    "inventory:receive",
                    { defaultBranchId: selectedBranchId ?? activeBranchId },
                    { onSuccess: reloadAll },
                  )
                }
              >
                <PackagePlus data-icon="inline-start" />
                <span className="hidden sm:inline">Bulk Receive</span>
              </Button>
              <Button
                type="button"
                size="sm"
                responsiveIcon
                aria-label="Stock In"
                title="Stock In"
                onClick={() => {
                  Drawer.open(
                    "inventory:adjust",
                    {
                      defaultBranchId: selectedBranchId ?? activeBranchId,
                      initialVariantId: null,
                      initialMode: "add",
                      initialMovementType: "stock_in",
                    },
                    { onSuccess: reloadAll },
                  );
                }}
              >
                <Plus data-icon="inline-start" />
                <span className="hidden sm:inline">Stock In</span>
              </Button>
            </>
          ) : undefined
        }
      >
        <Select
          value={branchFilter}
          onValueChange={(v) => setBranchFilter(v ?? "all")}
        >
          <SelectTrigger size="sm" className="w-[140px] bg-card sm:w-40">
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
      </SectionPageHeader>

      {!isLoading && stocks.length === 0 && meta.variants.length > 0 && (
        <Alert>
          <Boxes />
          <AlertDescription>
            You have {meta.variants.length} tracked SKU
            {meta.variants.length === 1 ? "" : "s"}, but no opening stock has
            been added yet. Click <strong>Stock In</strong> to add quantities.
          </AlertDescription>
        </Alert>
      )}

      {/* Section 1A: 6 Financial Flow Cards (Opening + In - Out +- Adj - Loss = Closing) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-3 2xl:grid-cols-6">
        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Opening Stock Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-300 sm:size-8">
              <Package className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(openingStockValue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              At start of selected range
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.inventoryValue}
              color="var(--chart-1)"
            />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stock In Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <ArrowDown className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(movementStats.stockInValue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {movementStats.stockInCount} in-movement
              {movementStats.stockInCount === 1 ? "" : "s"} (+
              {formatQty(movementStats.stockInQty, true)})
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.stockIn}
              color="var(--chart-2)"
            />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stock Out Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <ArrowUp className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(movementStats.stockOutValue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {movementStats.stockOutCount} out-movement
              {movementStats.stockOutCount === 1 ? "" : "s"} (−
              {formatQty(movementStats.stockOutQty, true)})
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.stockOut}
              color="var(--chart-5)"
            />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Closing Stock Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-500/12 text-violet-600 dark:text-violet-400 sm:size-8">
              <Warehouse className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {formatMoney(closingStockValue, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Retail {formatMoney(stockStats.totalRetailValue, currency)} ·{" "}
              {stockStats.marginPct}% margin
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.inventoryValue}
              color="var(--chart-4)"
            />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Adjustment Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <SlidersHorizontal className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div className="font-mono text-base font-semibold tracking-tight sm:text-xl">
                {movementStats.adjustmentValue < 0 ? "−" : ""}
                {formatMoney(Math.abs(movementStats.adjustmentValue), currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {movementStats.adjustmentCount} manual adjustment
              {movementStats.adjustmentCount === 1 ? "" : "s"}
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.adjustment}
              color="var(--chart-3)"
            />
          )}
        </Card>

        <Card className="relative gap-1.5 pb-6 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:pb-7 sm:[--card-spacing:--spacing(5)]">
          <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Damage / Lost Value
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-500/12 text-orange-600 dark:text-orange-400 sm:size-8">
              <Flame className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent className="relative z-10">
            {isLoading ? (
              <Skeleton className="h-6 w-20 sm:h-7 sm:w-24" />
            ) : (
              <div
                className={
                  movementStats.damageLoss > 0
                    ? "font-mono text-base font-semibold tracking-tight text-destructive sm:text-xl"
                    : "font-mono text-base font-semibold tracking-tight sm:text-xl"
                }
              >
                {formatMoney(movementStats.damageLoss, currency)}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              {movementStats.damageCount} write-off entr
              {movementStats.damageCount === 1 ? "y" : "ies"} (−
              {formatQty(movementStats.damagedQty, true)})
            </p>
          </CardContent>
          {!isLoading && (
            <CardSparkline
              values={sparklines.loss}
              color="var(--chart-5)"
            />
          )}
        </Card>
      </div>

      {/* Section 1B: 4 Operational & Risk Alert Cards (Click to Inspect) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-3.5 lg:grid-cols-4">
        <Card
          role="button"
          tabIndex={0}
          onClick={() => jumpToTab("alerts")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              jumpToTab("alerts");
            }
          }}
          className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Low Stock Products
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/12 text-amber-600 dark:text-amber-400 sm:size-8">
              <AlertTriangle className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stockStats.lowStockCount}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              At or below alert quantity
            </p>
          </CardContent>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() => jumpToTab("alerts")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              jumpToTab("alerts");
            }
          }}
          className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stockout Risk
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 sm:size-8">
              <ShieldAlert className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {stockoutRiskCount}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              Out of stock ({stockStats.outOfStockCount}) or selling fast
            </p>
          </CardContent>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() =>
            jumpToTab(
              stockStats.activeTransfers.length > 0 ? "transfers" : "top_value",
            )
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              jumpToTab(
                stockStats.activeTransfers.length > 0
                  ? "transfers"
                  : "top_value",
              );
            }
          }}
          className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Fast Moving SKUs
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 sm:size-8">
              <TrendingUp className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {movementStats.fastMovingVariantIds.length}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              10+ units out in range · {stockStats.inTransitCount} transfers
              active
            </p>
          </CardContent>
        </Card>

        <Card
          role="button"
          tabIndex={0}
          onClick={() =>
            jumpToTab(
              movementStats.damagedProducts.length > 0 ? "damage" : "recent",
            )
          }
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              jumpToTab(
                movementStats.damagedProducts.length > 0 ? "damage" : "recent",
              );
            }
          }}
          className="cursor-pointer gap-1.5 [--card-spacing:--spacing(3.5)] transition-colors hover:ring-foreground/15 sm:gap-2 sm:[--card-spacing:--spacing(5)]"
        >
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              High Adjustment Alerts
            </CardTitle>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-purple-500/12 text-purple-600 dark:text-purple-400 sm:size-8">
              <Zap className="size-3.5 sm:size-4" />
            </span>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
            ) : (
              <div className="font-mono text-xl font-semibold sm:text-2xl">
                {movementStats.highAdjustmentVariantIds.length}
              </div>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              3+ manual adjustments or write-offs in range
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Section 2: 2x2 Grid of 4 Informative Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Chart 1: Stock Flow Trend */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium">
                Stock Flow Trend
              </CardTitle>
              <CardDescription>
                Daily Stock In, Returns, and Out / Loss ({rangeLabel})
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={() => navigate(`${baseHref}/movements`)}
            >
              Movements
              <ArrowRight className="size-3" />
            </Button>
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
                    dataKey="outAndLoss"
                    fill="var(--color-outAndLoss)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Chart 2: Valuation by Category */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium">
                Capital by Category ({scopeLabel})
              </CardTitle>
              <CardDescription>
                Cost invested vs potential retail value across stocked
                categories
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
            ) : stockStats.categoryChartData.length === 0 ? (
              <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
                Add stock via Stock In to see valuation by category.
              </div>
            ) : (
              <ChartContainer
                config={CATEGORY_VALUATION_CONFIG}
                className="h-[220px] w-full"
              >
                <BarChart data={stockStats.categoryChartData}>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="category"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="costValue"
                    fill="var(--color-costValue)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="retailValue"
                    fill="var(--color-retailValue)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Chart 3: Stock Health Donut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Stock Health ({scopeLabel})
            </CardTitle>
            <CardDescription>
              Share of ready, low-stock, and out-of-stock SKUs (
              {scopedRows.length} total)
            </CardDescription>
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

        {/* Chart 4: Loss Breakdown (Damaged vs Lost vs Expired) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">
              Loss Breakdown ({rangeLabel})
            </CardTitle>
            <CardDescription>
              Units and cost lost across Damaged, Lost / Missing, and Expired
              write-offs
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[220px] w-full rounded-lg" />
            ) : !hasAnyLosses ? (
              <div className="flex h-[220px] flex-col items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                <CheckCircle2 className="size-6 text-emerald-500/70" />
                <span>Zero damaged, lost, or expired items in {rangeLabel}.</span>
              </div>
            ) : (
              <ChartContainer
                config={LOSS_CHART_CONFIG}
                className="h-[220px] w-full"
              >
                <BarChart data={movementStats.lossBreakdown}>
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
                    dataKey="qty"
                    fill="var(--color-qty)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 3: Clean Single Tabbed Action Table */}
      <Card ref={tableSectionRef} className="gap-0 pb-0">
        <CardHeader className="flex flex-col items-stretch justify-between gap-2.5 border-b pb-3 sm:flex-row sm:items-center">
          <Tabs
            value={activityTab}
            onValueChange={(v) => setActivityTab(v as ActivityTab)}
            className="min-w-0 flex-1"
          >
            <TabsList variant="line">
              <TabsTrigger value="recent" className="px-3">
                Recent Activity ({rangeMovements.length})
              </TabsTrigger>
              <TabsTrigger value="alerts" className="px-3">
                Restock Alerts ({stockStats.attentionCount})
              </TabsTrigger>
              <TabsTrigger value="damage" className="px-3">
                Loss Details ({movementStats.damagedProducts.length})
              </TabsTrigger>
              <TabsTrigger value="top_value" className="px-3">
                Top Stock Value ({stockStats.topValueItems.length})
              </TabsTrigger>
              <TabsTrigger value="idle" className="px-3">
                Idle Stock ({idleStockItems.length})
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
            className="h-7 shrink-0 self-end gap-1 px-2 text-xs text-muted-foreground sm:self-auto"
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
                              Drawer.open(
                                "inventory:adjust",
                                {
                                  defaultBranchId:
                                    selectedBranchId ?? activeBranchId,
                                  initialVariantId: item.variantId,
                                  initialMode: "add",
                                  initialMovementType: "stock_in",
                                },
                                { onSuccess: reloadAll },
                              );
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
                  <EmptyTitle>No losses recorded in {rangeLabel}</EmptyTitle>
                  <EmptyDescription>
                    Use Report Damage to record damaged, lost, or expired items.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Reason Type</TableHead>
                    <TableHead>Incidents</TableHead>
                    <TableHead>Latest Note</TableHead>
                    <TableHead>Est. Loss</TableHead>
                    <TableHead className="text-right">Qty Lost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movementStats.damagedProducts.slice(0, 10).map((item) => {
                    const typeInfo = MOVEMENT_TYPE_META[item.lastType];
                    return (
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
                        <TableCell>
                          <Badge variant={typeInfo.variant}>
                            {typeInfo.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {item.incidents} time
                          {item.incidents === 1 ? "" : "s"}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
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
                    );
                  })}
                </TableBody>
              </Table>
            )
          ) : activityTab === "top_value" ? (
            stockStats.topValueItems.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <TrendingUp />
                  </EmptyMedia>
                  <EmptyTitle>No stocked items yet</EmptyTitle>
                  <EmptyDescription>
                    Add stock via Stock In to see where capital is allocated.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>On Hand</TableHead>
                    <TableHead>Cost Value</TableHead>
                    <TableHead className="text-right">Retail Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stockStats.topValueItems.map((item) => (
                    <TableRow key={item.key}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {item.productName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.hasVariants
                              ? item.variantTitle
                              : "Single product"}
                            {item.sku ? ` · ${item.sku}` : ""}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {item.categoryName ?? "Uncategorized"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatQty(item.quantity, item.allowDecimal)}{" "}
                        {item.unitShortName}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {formatMoney(item.costValue, currency)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        {formatMoney(item.retailValue, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          ) : activityTab === "idle" ? (
            idleStockItems.length === 0 ? (
              <Empty className="py-10">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Clock />
                  </EmptyMedia>
                  <EmptyTitle>No idle stock in {rangeLabel}</EmptyTitle>
                  <EmptyDescription>
                    Every stocked item had movement during this range.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table className="[&_th:first-child]:pl-5 [&_td:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td:last-child]:pr-5">
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>On Hand</TableHead>
                    <TableHead>Capital Tied</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {idleStockItems.map((item) => (
                    <TableRow key={item.key}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {item.productName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {item.hasVariants
                              ? item.variantTitle
                              : "Single product"}
                            {item.sku ? ` · ${item.sku}` : ""}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {item.categoryName ?? "Uncategorized"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {formatQty(item.quantity, item.allowDecimal)}{" "}
                        {item.unitShortName}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium">
                        {formatMoney(item.costValue, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary">No movement</Badge>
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
                            Drawer.open(
                              "inventory:transfer",
                              {
                                defaultFromBranchId:
                                  selectedBranchId ?? activeBranchId,
                                transfer: trf,
                                transferItems:
                                  itemsByTransfer.get(trf.id) ?? [],
                              },
                              {
                                title: trf.transferNumber,
                                description:
                                  "Review transferred quantities or update dispatch and receiving status.",
                                onSuccess: reloadAll,
                              },
                            );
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
    </div>
  );
}
